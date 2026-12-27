import {speak} from '../lib/access.ts';
import type { UiStrings } from '../i18n/uiStrings.ts';
import type { LoadedLessonPackage } from '../types/lesson.ts';

interface MathDataTableProps {
  lesson: LoadedLessonPackage;
  activeItemId: string | null;
  onSelectPoint: (pointId: string) => void;
  ui: UiStrings;
}

export function MathDataTable({
  lesson,
  activeItemId,
  onSelectPoint,
  ui,
}: MathDataTableProps) {
  const spec = lesson.graph.math_spec;
  if (!spec) return null;

  const xLabel = lesson.pack.parts.x_axis?.label ?? 'X';
  const yLabel = lesson.pack.parts.y_axis?.label ?? 'Y';
  const xUnit = spec.axes.x.unit ? ` (${spec.axes.x.unit})` : '';
  const yUnit = spec.axes.y.unit ? ` (${spec.axes.y.unit})` : '';

  return (
    <div className="table-scroll">
      <table className="accessible-table" id="math-verified-data-table">
        <caption>
          {lesson.pack.overview.title} — {ui.tableCaption}
        </caption>
        <thead>
          <tr>
            <th scope="col">{ui.tablePointCol}</th>
            <th scope="col">{xLabel}</th>
            <th scope="col">{yLabel}</th>
            <th scope="col">{ui.tableTrendCol}</th>
            <th scope="col">{ui.tableActionCol}</th>
          </tr>
        </thead>
        <tbody>
          {spec.points.map((pt) => {
            const incomingSeg = spec.segments.find((s) => s.to_point_id === pt.id);
            const localizedPoint = lesson.pack.parts[pt.id];
            const isSelected = activeItemId === pt.id;

            return (
              <tr
                key={pt.id}
                data-active={isSelected ? 'true' : 'false'}
                aria-current={isSelected ? 'true' : undefined}
              >
                <th scope="row">
                  <span>{localizedPoint?.label ?? pt.id.toUpperCase()}</span>
                  {isSelected && (
                    <>
                      {' '}
                      <span className="badge badge-warn">{ui.tableSelectedBadge}</span>
                    </>
                  )}
                </th>
                <td className="mono">
                  <span aria-hidden="true">{pt.math_x}
                  {xUnit}</span>
                  <span className="sr-only">{speak(String(pt.math_x)+' '+(spec.axes.x.unit ?? ''),lesson.language)}</span>
                </td>
                <td className="mono">
                  <span aria-hidden="true">{pt.math_y}
                  {yUnit}</span>
                  <span className="sr-only">{speak(String(pt.math_y)+' '+(spec.axes.y.unit ?? ''),lesson.language)}</span>
                </td>
                <td>
                  {incomingSeg
                    ? ui.trendLabels[incomingSeg.trend]
                    : lesson.language === 'ta'
                      ? 'தொடக்கப் புள்ளி (Origin)'
                      : 'Starting origin'}
                </td>
                <td>
                  <button
                    id={`btn-table-point-${pt.id}`}
                    type="button"
                    className="btn"
                    style={{ minHeight: '48px', padding: '0.45rem 0.75rem' }}
                    onClick={() => onSelectPoint(pt.id)}
                  >
                    {ui.inspectPointBtn}: {localizedPoint?.label ?? pt.id}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
