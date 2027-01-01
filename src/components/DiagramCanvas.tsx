import {zoomOrigin} from '../lib/access.ts';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { UiStrings } from '../i18n/uiStrings.ts';
import {
  computeContainedImageViewport,
  type RenderedImageViewport,
  scaleBoundingBox,
  scaleImagePoint,
  sortBoxesLargestToSmallest,
} from '../lib/coordinateScaling.ts';
import type { FocusDimLevel, LoadedLessonPackage } from '../types/lesson.ts';

interface DiagramCanvasProps {
  lesson: LoadedLessonPackage;
  activeItemId: string | null;
  highlightedLinkId?: string | null;
  onSelectItem: (itemId: string) => void;
  focusDim: FocusDimLevel;
  onFocusDimChange: (level: FocusDimLevel) => void;
  ui: UiStrings;
}

const AVAILABLE_LOCAL_DIAGRAMS = import.meta.glob(
  '/public/diagrams/*.{jpg,jpeg,png,webp,svg}',
  { eager: true, query: '?url', import: 'default' }
) as Record<string, string>;

function resolveLocalDiagramUrl(filename: string): string | null {
  const key = `/public/diagrams/${filename}`;
  return AVAILABLE_LOCAL_DIAGRAMS[key] ?? null;
}

const DIM_OPACITY: Record<FocusDimLevel, number> = {
  off: 0,
  low: 0.28,
  medium: 0.52,
  high: 0.74,
};

export function DiagramCanvas({
  lesson,
  activeItemId,
  highlightedLinkId = null,
  onSelectItem,
  focusDim,
  onFocusDimChange,
  ui,
}: DiagramCanvasProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const maskId = useId();
  const arrowDefaultId = useId();
  const arrowActiveId = useId();

  const localDiagramUrl = resolveLocalDiagramUrl(lesson.graph.image.filename);

  const [stageSize, setStageSize] = useState({ width: 520, height: 390 });
  const [hasRealImage, setHasRealImage] = useState(Boolean(localDiagramUrl));
  const [imgLoadTick, setImgLoadTick] = useState(0);
  const [measuredImgRect, setMeasuredImgRect] = useState<RenderedImageViewport | null>(
    null
  );

  const srcWidth = lesson.graph.image.width ?? 800;
  const srcHeight = lesson.graph.image.height ?? 600;
  const coordMode = lesson.graph.image.coordinate_mode;
  const aspectRatio = srcWidth > 0 && srcHeight > 0 ? srcWidth / srcHeight : 4 / 3;

  useEffect(() => {
    setHasRealImage(Boolean(localDiagramUrl));
    setMeasuredImgRect(null);
  }, [lesson.diagramId, localDiagramUrl]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const updateSizes = () => {
      const rect = el.getBoundingClientRect();
      // CSS magnification must never alter the source coordinate system.
      const transform = getComputedStyle(el).transform;
      const matrixMatch = /^matrix\(([^,]+),/.exec(transform);
      const parsedScale = matrixMatch ? Number(matrixMatch[1]) : 1;
      const scale = Number.isFinite(parsedScale) && parsedScale > 0 ? parsedScale : 1;
      if (rect.width > 0 && rect.height > 0) {
        setStageSize({ width: rect.width / scale, height: rect.height / scale });
      }
      if (imgRef.current && hasRealImage) {
        const imgRect = imgRef.current.getBoundingClientRect();
        if (imgRect.width > 0 && imgRect.height > 0) {
          setMeasuredImgRect({
            offsetX: (imgRect.left - rect.left) / scale,
            offsetY: (imgRect.top - rect.top) / scale,
            renderedWidth: imgRect.width / scale,
            renderedHeight: imgRect.height / scale,
          });
        }
      }
    };

    updateSizes();
    const observer = new ResizeObserver(updateSizes);
    observer.observe(el);
    window.addEventListener('resize', updateSizes);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateSizes);
    };
  }, [hasRealImage, imgLoadTick, lesson.diagramId]);

  const viewport = useMemo<RenderedImageViewport>(() => {
    if (hasRealImage && measuredImgRect) {
      return measuredImgRect;
    }
    return computeContainedImageViewport(
      stageSize.width,
      stageSize.height,
      srcWidth,
      srcHeight
    );
  }, [hasRealImage, measuredImgRect, stageSize.width, stageSize.height, srcWidth, srcHeight]);

  // Determine connected IDs for visual secondary highlighting (including targeted revision link endpoints)
  const connectedIds = useMemo(() => {
    const ids = new Set<string>();
    if (lesson.contentKind === 'science_diagram') {
      for (const link of lesson.graph.links) {
        if (activeItemId && link.from_part_id === activeItemId) ids.add(link.to_part_id);
        if (activeItemId && link.to_part_id === activeItemId) ids.add(link.from_part_id);
        if (highlightedLinkId && link.id === highlightedLinkId) {
          ids.add(link.from_part_id);
          ids.add(link.to_part_id);
        }
      }
    } else if (lesson.graph.math_spec) {
      for (const seg of lesson.graph.math_spec.segments) {
        if (activeItemId && seg.from_point_id === activeItemId) ids.add(seg.to_point_id);
        if (activeItemId && seg.to_point_id === activeItemId) ids.add(seg.from_point_id);
        if (highlightedLinkId && seg.id === highlightedLinkId) {
          ids.add(seg.from_point_id);
          ids.add(seg.to_point_id);
        }
      }
    }
    return ids;
  }, [activeItemId, highlightedLinkId, lesson]);

  // Scale science boxes or math point boxes and sort largest -> smallest (NEW-09 nested box z-order)
  const sortedBoxes = useMemo(() => {
    if (lesson.contentKind === 'science_diagram') {
      const boxes = lesson.graph.parts
        .map((part) => {
          const scaled = scaleBoundingBox(
            part.id,
            part.bbox,
            coordMode,
            srcWidth,
            srcHeight,
            viewport
          );
          if (scaled) return scaled;
          const pt = scaleImagePoint(
            part.x,
            part.y,
            coordMode,
            srcWidth,
            srcHeight,
            viewport
          );
          if (!pt) return null;
          return {
            id: part.id,
            left: pt.renderedX - 20,
            top: pt.renderedY - 20,
            width: 40,
            height: 40,
            areaNormalized: 0.01,
          };
        })
        .filter((b): b is NonNullable<typeof b> => b !== null);
      return sortBoxesLargestToSmallest(boxes);
    }

    const spec = lesson.graph.math_spec;
    if (!spec) return [];
    const pointBoxes = spec.points
      .map((pt) => {
        const scaled = scaleBoundingBox(
          pt.id,
          pt.bbox,
          coordMode,
          srcWidth,
          srcHeight,
          viewport
        );
        if (scaled) return scaled;
        const center = scaleImagePoint(
          pt.image_x,
          pt.image_y,
          coordMode,
          srcWidth,
          srcHeight,
          viewport
        );
        if (!center) return null;
        return {
          id: pt.id,
          left: center.renderedX - 16,
          top: center.renderedY - 16,
          width: 32,
          height: 32,
          areaNormalized: 0.005,
        };
      })
      .filter((b): b is NonNullable<typeof b> => b !== null);
    return sortBoxesLargestToSmallest(pointBoxes);
  }, [coordMode, lesson, srcHeight, srcWidth, viewport]);

  // Stable display numbers for science schematic nodes (guided-route order first, then part order).
  const scienceNodeNumbers = useMemo(() => {
    const map = new Map<string, number>();
    if (lesson.contentKind !== 'science_diagram') return map;
    const ordered: string[] = [];
    for (const id of lesson.graph.guided_route.part_ids) {
      if (!ordered.includes(id) && lesson.graph.parts.some((p) => p.id === id)) {
        ordered.push(id);
      }
    }
    for (const p of lesson.graph.parts) {
      if (!ordered.includes(p.id)) ordered.push(p.id);
    }
    ordered.forEach((id, i) => map.set(id, i + 1));
    return map;
  }, [lesson]);

  const scienceLegendEntries = useMemo(() => {
    if (lesson.contentKind !== 'science_diagram') return [];
    return lesson.graph.parts
      .map((part) => ({
        id: part.id,
        num: scienceNodeNumbers.get(part.id) ?? 0,
        label:
          lesson.pack.parts[part.id]?.label ??
          lesson.pack.parts[part.id]?.english_term ??
          part.id,
      }))
      .sort((a, b) => a.num - b.num);
  }, [lesson, scienceNodeNumbers]);

  const activeSpotlights = useMemo(() => {
    if (!activeItemId) return [];
    if (lesson.contentKind === 'math_graph' && lesson.graph.math_spec) {
      const spec = lesson.graph.math_spec;
      if (activeItemId === 'x_axis') {
        const a1 = scaleImagePoint(
          spec.calibration.x.anchor_1.image_x,
          spec.calibration.x.anchor_1.image_y,
          coordMode,
          srcWidth,
          srcHeight,
          viewport
        );
        const a2 = scaleImagePoint(
          spec.calibration.x.anchor_2.image_x,
          spec.calibration.x.anchor_2.image_y,
          coordMode,
          srcWidth,
          srcHeight,
          viewport
        );
        if (a1 && a2) {
          return [
            {
              left: Math.min(a1.renderedX, a2.renderedX) - 18,
              top: a1.renderedY - 22,
              width: Math.abs(a2.renderedX - a1.renderedX) + 46,
              height: 52,
            },
          ];
        }
      }
      if (activeItemId === 'y_axis') {
        const a1 = scaleImagePoint(
          spec.calibration.y.anchor_1.image_x,
          spec.calibration.y.anchor_1.image_y,
          coordMode,
          srcWidth,
          srcHeight,
          viewport
        );
        const a2 = scaleImagePoint(
          spec.calibration.y.anchor_2.image_x,
          spec.calibration.y.anchor_2.image_y,
          coordMode,
          srcWidth,
          srcHeight,
          viewport
        );
        if (a1 && a2) {
          return [
            {
              left: a1.renderedX - 44,
              top: Math.min(a1.renderedY, a2.renderedY) - 18,
              width: 66,
              height: Math.abs(a1.renderedY - a2.renderedY) + 36,
            },
          ];
        }
      }
    }

    const match = sortedBoxes.find((b) => b.id === activeItemId);
    if (!match) return [];
    return [
      {
        left: match.left - 6,
        top: match.top - 6,
        width: match.width + 12,
        height: match.height + 12,
      },
    ];
  }, [activeItemId, coordMode, lesson, sortedBoxes, srcHeight, srcWidth, viewport]);

  const [zoom,setZoom]=useState(false);
  const region=activeSpotlights[0];
  useEffect(()=>setZoom(false),[lesson.diagramId,activeItemId]);
  const dimAlpha = activeItemId ? DIM_OPACITY[focusDim] : 0;

  return (
    <aside className="panel-card canvas-panel" aria-label={ui.visualStageHeading}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.5rem',
          marginBottom: '0.7rem',
        }}
      >
        <h2 className="section-heading" style={{ margin: 0 }}>
          {ui.visualStageHeading}
        </h2>
      </div>

      {/* Focus Mode Dimming Selector & Region Zoom */}
      <div className="canvas-toolbar">
        <div
          className="control-group"
          role="group"
          aria-label={ui.focusDimLabel}
        >
          <span className="control-group-label">{ui.focusDimLabel}</span>
          {(['off', 'low', 'medium', 'high'] as const).map((lvl) => (
            <button
              key={lvl}
              id={`btn-dim-${lvl}`}
              type="button"
              className="btn-chip"
              aria-pressed={focusDim === lvl}
              onClick={() => onFocusDimChange(lvl)}
            >
              {ui.dimLabels[lvl]}
            </button>
          ))}
        </div>

        {region && (
          <button
            className="btn btn-compact"
            type="button"
            aria-pressed={zoom}
            onClick={() => setZoom((v) => !v)}
          >
            {lesson.language === 'ta'
              ? 'தேர்ந்த பகுதியைப் பெரிதாக்கு'
              : 'Zoom selected region'}{' '}
            2×
          </button>
        )}
      </div>
      <div style={{ overflow: 'hidden', borderRadius: 'var(--radius-md)' }}>
      {/* Aspect-ratio-locked responsive coordinate stage */}
      <div
        ref={stageRef}
        className="canvas-stage-wrapper"
        style={{ transform:zoom && region?'scale(2)':undefined, transformOrigin:region?zoomOrigin(region):undefined, aspectRatio: `${aspectRatio}` }}
      >
        {/* Optional local NCERT crop if placed in public/diagrams/<filename> */}
        {localDiagramUrl && (
          <img
            ref={imgRef}
            src={localDiagramUrl}
            alt=""
            aria-hidden="true"
            onLoad={() => {
              setHasRealImage(true);
              setImgLoadTick((t) => t + 1);
            }}
            onError={() => setHasRealImage(false)}
            style={{
              display: hasRealImage ? 'block' : 'none',
              width: '100%',
              height: '100%',
              objectFit: 'contain',
            }}
          />
        )}

        {/* Decorative / Low-Vision SVG Schematic + Focus Mode Dimming + Readable Math Axes */}
        <svg
          aria-hidden="true"
          width={stageSize.width}
          height={stageSize.height}
          viewBox={`0 0 ${stageSize.width} ${stageSize.height}`}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
          }}
        >
          <defs>
            <marker
              id={arrowDefaultId}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="currentColor" />
            </marker>
            <marker
              id={arrowActiveId}
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#E07A00" />
            </marker>
            <mask id={maskId}>
              <rect
                x="0"
                y="0"
                width={stageSize.width}
                height={stageSize.height}
                fill="white"
              />
              {activeSpotlights.map((spot, idx) => (
                <rect
                  key={idx}
                  x={spot.left}
                  y={spot.top}
                  width={spot.width}
                  height={spot.height}
                  rx="8"
                  fill="black"
                />
              ))}
            </mask>
          </defs>

          {/* Science schematic connectors when raw textbook scan is gitignored */}
          {!hasRealImage && lesson.contentKind === 'science_diagram' && (
            <g style={{ color: 'var(--border-strong)' }}>
              {lesson.graph.links.map((link) => {
                const fromPart = lesson.graph.parts.find((p) => p.id === link.from_part_id);
                const toPart = lesson.graph.parts.find((p) => p.id === link.to_part_id);
                const p1 = fromPart
                  ? scaleImagePoint(
                      fromPart.x,
                      fromPart.y,
                      coordMode,
                      srcWidth,
                      srcHeight,
                      viewport
                    )
                  : null;
                const p2 = toPart
                  ? scaleImagePoint(
                      toPart.x,
                      toPart.y,
                      coordMode,
                      srcWidth,
                      srcHeight,
                      viewport
                    )
                  : null;
                if (!p1 || !p2) return null;
                const isRevisionLink = highlightedLinkId === link.id;
                const isRelated =
                  isRevisionLink ||
                  activeItemId === link.from_part_id ||
                  activeItemId === link.to_part_id;
                return (
                  <line
                    key={link.id}
                    x1={p1.renderedX}
                    y1={p1.renderedY}
                    x2={p2.renderedX}
                    y2={p2.renderedY}
                    stroke={isRelated ? '#E07A00' : 'currentColor'}
                    strokeWidth={isRevisionLink ? 4.8 : isRelated ? 3.5 : 2.1}
                    strokeDasharray={isRevisionLink ? '7 4' : undefined}
                    markerEnd={isRelated ? `url(#${arrowActiveId})` : `url(#${arrowDefaultId})`}
                  />
                );
              })}
            </g>
          )}

          {/* Math Cartesian Grid & Plotted Line when raw scan is gitignored */}
          {!hasRealImage &&
            lesson.contentKind === 'math_graph' &&
            lesson.graph.math_spec &&
            (() => {
              const spec = lesson.graph.math_spec;
              const originPt = scaleImagePoint(
                spec.calibration.x.anchor_1.image_x,
                spec.calibration.x.anchor_1.image_y,
                coordMode,
                srcWidth,
                srcHeight,
                viewport
              );
              const xMaxAnchor = scaleImagePoint(
                spec.calibration.x.anchor_2.image_x,
                spec.calibration.x.anchor_2.image_y,
                coordMode,
                srcWidth,
                srcHeight,
                viewport
              );
              const yMaxAnchor = scaleImagePoint(
                spec.calibration.y.anchor_2.image_x,
                spec.calibration.y.anchor_2.image_y,
                coordMode,
                srcWidth,
                srcHeight,
                viewport
              );
              if (!originPt || !xMaxAnchor || !yMaxAnchor) return null;

              const xSpanPx = xMaxAnchor.renderedX - originPt.renderedX;
              const xSpanVal =
                spec.calibration.x.anchor_2.math_value -
                spec.calibration.x.anchor_1.math_value;
              const ySpanPx = originPt.renderedY - yMaxAnchor.renderedY;
              const ySpanVal =
                spec.calibration.y.anchor_2.math_value -
                spec.calibration.y.anchor_1.math_value;
              if (
                xSpanVal === 0 ||
                ySpanVal === 0 ||
                !Number.isFinite(xSpanPx) ||
                !Number.isFinite(ySpanPx) ||
                spec.axes.x.tick_values.length === 0 ||
                spec.axes.y.tick_values.length === 0
              ) {
                return null;
              }

              const mapMathX = (val: number) =>
                originPt.renderedX + ((val - spec.calibration.x.anchor_1.math_value) / xSpanVal) * xSpanPx;
              const mapMathY = (val: number) =>
                originPt.renderedY - ((val - spec.calibration.y.anchor_1.math_value) / ySpanVal) * ySpanPx;

              return (
                <g>
                  {/* Grid lines */}
                  {spec.axes.x.tick_values.map((tv) => (
                    <line
                      key={`gx-${tv}`}
                      x1={mapMathX(tv)}
                      y1={mapMathY(spec.axes.y.min)}
                      x2={mapMathX(tv)}
                      y2={mapMathY(spec.axes.y.tick_values[spec.axes.y.tick_values.length - 1])}
                      stroke="rgba(42, 157, 143, 0.25)"
                      strokeWidth="1"
                    />
                  ))}
                  {spec.axes.y.tick_values.map((tv) => (
                    <line
                      key={`gy-${tv}`}
                      x1={mapMathX(spec.axes.x.min)}
                      y1={mapMathY(tv)}
                      x2={mapMathX(spec.axes.x.tick_values[spec.axes.x.tick_values.length - 1])}
                      y2={mapMathY(tv)}
                      stroke="rgba(42, 157, 143, 0.25)"
                      strokeWidth="1"
                    />
                  ))}

                  {/* Segments */}
                  {spec.segments.map((seg) => {
                    const fromPt = spec.points.find((p) => p.id === seg.from_point_id);
                    const toPt = spec.points.find((p) => p.id === seg.to_point_id);
                    const s1 = fromPt
                      ? scaleImagePoint(
                          fromPt.image_x,
                          fromPt.image_y,
                          coordMode,
                          srcWidth,
                          srcHeight,
                          viewport
                        )
                      : null;
                    const s2 = toPt
                      ? scaleImagePoint(
                          toPt.image_x,
                          toPt.image_y,
                          coordMode,
                          srcWidth,
                          srcHeight,
                          viewport
                        )
                      : null;
                    if (!s1 || !s2) return null;
                    const isRevisionSeg = highlightedLinkId === seg.id;
                    const isSegActive =
                      isRevisionSeg ||
                      activeItemId === seg.from_point_id ||
                      activeItemId === seg.to_point_id;
                    return (
                      <line
                        key={seg.id}
                        x1={s1.renderedX}
                        y1={s1.renderedY}
                        x2={s2.renderedX}
                        y2={s2.renderedY}
                        stroke={isSegActive ? '#E07A00' : 'var(--brand-primary)'}
                        strokeWidth={isRevisionSeg ? 5.2 : isSegActive ? 4.5 : 2.8}
                        strokeDasharray={isRevisionSeg ? '8 4' : undefined}
                      />
                    );
                  })}
                </g>
              );
            })()}

          {/* Focus Mode Dimming Layer */}
          {dimAlpha > 0 && (
            <rect
              x="0"
              y="0"
              width={stageSize.width}
              height={stageSize.height}
              fill={`rgba(10, 16, 26, ${dimAlpha})`}
              mask={`url(#${maskId})`}
            />
          )}

          {/* Math Axes & Tick Numbers rendered ABOVE Focus Mode dimming so numbers always stay readable! */}
          {lesson.contentKind === 'math_graph' &&
            lesson.graph.math_spec &&
            (() => {
              const spec = lesson.graph.math_spec;
              const originPt = scaleImagePoint(
                spec.calibration.x.anchor_1.image_x,
                spec.calibration.x.anchor_1.image_y,
                coordMode,
                srcWidth,
                srcHeight,
                viewport
              );
              const xMaxAnchor = scaleImagePoint(
                spec.calibration.x.anchor_2.image_x,
                spec.calibration.x.anchor_2.image_y,
                coordMode,
                srcWidth,
                srcHeight,
                viewport
              );
              const yMaxAnchor = scaleImagePoint(
                spec.calibration.y.anchor_2.image_x,
                spec.calibration.y.anchor_2.image_y,
                coordMode,
                srcWidth,
                srcHeight,
                viewport
              );
              if (!originPt || !xMaxAnchor || !yMaxAnchor) return null;

              const xSpanPx = xMaxAnchor.renderedX - originPt.renderedX;
              const xSpanVal =
                spec.calibration.x.anchor_2.math_value -
                spec.calibration.x.anchor_1.math_value;
              const ySpanPx = originPt.renderedY - yMaxAnchor.renderedY;
              const ySpanVal =
                spec.calibration.y.anchor_2.math_value -
                spec.calibration.y.anchor_1.math_value;
              if (
                xSpanVal === 0 ||
                ySpanVal === 0 ||
                !Number.isFinite(xSpanPx) ||
                !Number.isFinite(ySpanPx) ||
                spec.axes.x.tick_values.length === 0 ||
                spec.axes.y.tick_values.length === 0
              ) {
                return null;
              }

              const mapMathX = (val: number) =>
                originPt.renderedX + ((val - spec.calibration.x.anchor_1.math_value) / xSpanVal) * xSpanPx;
              const mapMathY = (val: number) =>
                originPt.renderedY - ((val - spec.calibration.y.anchor_1.math_value) / ySpanVal) * ySpanPx;

              return (
                <g>
                  {/* X and Y Axes */}
                  <line
                    x1={originPt.renderedX}
                    y1={originPt.renderedY}
                    x2={xMaxAnchor.renderedX + 18}
                    y2={originPt.renderedY}
                    stroke={activeItemId === 'x_axis' ? '#E07A00' : 'var(--text-primary)'}
                    strokeWidth={activeItemId === 'x_axis' ? 3.5 : 2.2}
                  />
                  <line
                    x1={originPt.renderedX}
                    y1={originPt.renderedY}
                    x2={originPt.renderedX}
                    y2={Math.max(12, yMaxAnchor.renderedY - 16)}
                    stroke={activeItemId === 'y_axis' ? '#E07A00' : 'var(--text-primary)'}
                    strokeWidth={activeItemId === 'y_axis' ? 3.5 : 2.2}
                  />

                  {/* X tick numbers */}
                  {spec.axes.x.tick_values.map((tv) => (
                    <g key={`xt-${tv}`}>
                      <line
                        x1={mapMathX(tv)}
                        y1={originPt.renderedY - 4}
                        x2={mapMathX(tv)}
                        y2={originPt.renderedY + 4}
                        stroke="var(--text-primary)"
                        strokeWidth="1.8"
                      />
                      <text
                        x={mapMathX(tv)}
                        y={originPt.renderedY + 18}
                        textAnchor="middle"
                        fontSize="12"
                        fontWeight="700"
                        fill="var(--text-primary)"
                      >
                        {tv}
                      </text>
                    </g>
                  ))}

                  {/* Y tick numbers */}
                  {spec.axes.y.tick_values.map((tv) => (
                    <g key={`yt-${tv}`}>
                      <line
                        x1={originPt.renderedX - 4}
                        y1={mapMathY(tv)}
                        x2={originPt.renderedX + 4}
                        y2={mapMathY(tv)}
                        stroke="var(--text-primary)"
                        strokeWidth="1.8"
                      />
                      <text
                        x={originPt.renderedX - 10}
                        y={mapMathY(tv) + 4}
                        textAnchor="end"
                        fontSize="12"
                        fontWeight="700"
                        fill="var(--text-primary)"
                      >
                        {tv}
                      </text>
                    </g>
                  ))}

                  {/* Axis Titles */}
                  <text
                    x={(originPt.renderedX + xMaxAnchor.renderedX) / 2}
                    y={Math.min(stageSize.height - 6, originPt.renderedY + 38)}
                    textAnchor="middle"
                    fontSize="12.5"
                    fontWeight="700"
                    fill="var(--text-primary)"
                  >
                    {lesson.pack.parts.x_axis?.label ?? 'X'}
                  </text>
                  <text
                    x={Math.max(14, originPt.renderedX - 44)}
                    y={(originPt.renderedY + yMaxAnchor.renderedY) / 2}
                    textAnchor="middle"
                    fontSize="12.5"
                    fontWeight="700"
                    fill="var(--text-primary)"
                    transform={`rotate(-90 ${Math.max(14, originPt.renderedX - 44)} ${(originPt.renderedY + yMaxAnchor.renderedY) / 2})`}
                  >
                    {lesson.pack.parts.y_axis?.label ?? 'Y'}
                  </text>

                  {/* Plotted dots */}
                  {spec.points.map((pt) => {
                    const sp = scaleImagePoint(
                      pt.image_x,
                      pt.image_y,
                      coordMode,
                      srcWidth,
                      srcHeight,
                      viewport
                    );
                    if (!sp) return null;
                    return (
                      <circle
                        key={`dot-${pt.id}`}
                        cx={sp.renderedX}
                        cy={sp.renderedY}
                        r={activeItemId === pt.id ? 7 : 4.8}
                        fill={
                          activeItemId === pt.id
                            ? 'var(--canvas-highlight)'
                            : 'var(--brand-primary)'
                        }
                        stroke="var(--bg-surface)"
                        strokeWidth="1.5"
                      />
                    );
                  })}
                </g>
              );
            })()}
        </svg>

        {/* Interactive Low-Vision Bounding-Box Overlays (non-focusable visual hitboxes inside aria-hidden so TalkBack uses clean semantic list buttons without aria-hidden-focus violations) */}
        <div aria-hidden="true">
          {sortedBoxes.map((box, index) => {
            const label = lesson.pack.parts[box.id]?.label ?? box.id;
            const isSelected = activeItemId === box.id;
            const isConnected = connectedIds.has(box.id);

            return (
              <div
                key={box.id}
                title={label}
                className="canvas-overlay-box"
                data-selected={isSelected ? 'true' : 'false'}
                data-connected={isConnected ? 'true' : 'false'}
                onClick={() => onSelectItem(box.id)}
                style={{
                  left: `${box.left}px`,
                  top: `${box.top}px`,
                  width: `${box.width}px`,
                  height: `${box.height}px`,
                  zIndex: isSelected ? sortedBoxes.length + 3 : index + 2,
                }}
              />
            );
          })}
        </div>
        {/* Numbered node badges rendered ABOVE hitbox overlays so labels are never occluded */}
        {!hasRealImage && lesson.contentKind === 'science_diagram' && (
          <svg
            aria-hidden="true"
            width={stageSize.width}
            height={stageSize.height}
            viewBox={`0 0 ${stageSize.width} ${stageSize.height}`}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              pointerEvents: 'none',
              zIndex: 45,
            }}
          >
            {lesson.graph.parts.map((part) => {
              const pt = scaleImagePoint(
                part.x,
                part.y,
                coordMode,
                srcWidth,
                srcHeight,
                viewport
              );
              if (!pt) return null;
              const num = scienceNodeNumbers.get(part.id) ?? 0;
              const isSelected = activeItemId === part.id;
              const isConnected = connectedIds.has(part.id);
              const cx = Math.min(stageSize.width - 14, Math.max(14, pt.renderedX));
              const cy = Math.min(stageSize.height - 14, Math.max(14, pt.renderedY));
              return (
                <g key={part.id}>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isSelected ? 13 : isConnected ? 11.5 : 10.5}
                    fill={
                      isSelected
                        ? 'var(--canvas-highlight)'
                        : 'var(--brand-primary)'
                    }
                    stroke="var(--canvas-bg)"
                    strokeWidth={isSelected ? 2.5 : 1.8}
                  />
                  <text
                    x={cx}
                    y={cy + 4}
                    textAnchor="middle"
                    fontSize={isSelected ? '12' : '11'}
                    fontWeight="700"
                    fill={isSelected ? '#111827' : 'var(--brand-primary-fg)'}
                  >
                    {num}
                  </text>
                </g>
              );
            })}
          </svg>
        )}
      </div>

      </div>
      {!hasRealImage && lesson.contentKind === 'science_diagram' && scienceLegendEntries.length > 0 && (
        <ul className="diagram-legend" aria-hidden="true" lang={lesson.language}>
          {scienceLegendEntries.map((entry) => (
            <li
              key={entry.id}
              className="diagram-legend-item"
              data-selected={activeItemId === entry.id ? 'true' : 'false'}
              data-connected={connectedIds.has(entry.id) ? 'true' : 'false'}
            >
              <span className="diagram-legend-num">{entry.num}</span>
              <span>{entry.label}</span>
            </li>
          ))}
        </ul>
      )}
      {!hasRealImage && (
        <p className="module-meta" style={{ marginTop: '0.65rem' }}>
          {ui.schematicNotice}
        </p>
      )}
    </aside>
  );
}
