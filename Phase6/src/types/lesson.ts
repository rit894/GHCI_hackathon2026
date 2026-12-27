export type SchemaVersion = '1.0' | '1.1';
export type ContentKind = 'science_diagram' | 'math_graph';
export type DiagramType =
  | 'chain'
  | 'loop'
  | 'branching'
  | 'structure'
  | 'linear_cartesian';
export type CoordinateMode = 'normalized' | 'pixel';
export type LanguageCode = 'ta' | 'en';
export type FocusDimLevel = 'off' | 'low' | 'medium' | 'high';

export type RelationType =
  | 'triggers'
  | 'sends_signal_to'
  | 'activates'
  | 'flows_to'
  | 'pumps_to'
  | 'causes'
  | 'transforms_into'
  | 'contains'
  | 'inhibits'
  | 'connects_to'
  | 'returns_to';

export type StructureReviewStatus = 'draft' | 'needs_review' | 'approved';
export type LanguageReviewStatus = 'draft' | 'in_review' | 'approved';
export type AxisDirection =
  | 'left_to_right'
  | 'right_to_left'
  | 'bottom_to_top'
  | 'top_to_bottom';
export type SegmentTrend = 'increasing' | 'decreasing' | 'constant';
export type QuizQuestionType = 'direct' | 'two_step' | 'reverse' | 'ordering';

export interface SourceInfo {
  textbook: string;
  edition: string;
  chapter: string;
  figure_number: string;
  page_number: string;
  attribution: string;
}

export interface ImageMetadata {
  filename: string;
  width: number | null;
  height: number | null;
  coordinate_mode: CoordinateMode;
  sha256?: string | null;
}

export interface DiagramPart {
  id: string;
  x: number | null;
  y: number | null;
  bbox: [number, number, number, number] | null;
  role: string;
  confidence: number | null;
  needs_attention: boolean;
  uncertainty_note: string | null;
  spatial_description?: string | null;
}

export interface DiagramLink {
  id: string;
  from_part_id: string;
  to_part_id: string;
  relation_type: RelationType;
  sequence_hint: number;
  confidence: number | null;
  needs_attention: boolean;
  uncertainty_note: string | null;
}

export interface AxisSpec {
  label_key: 'x_axis' | 'y_axis';
  min: number;
  max: number;
  unit: string | null;
  direction: AxisDirection;
  origin_visible: boolean;
  tick_values: number[];
  scale_type: 'linear';
  tick_spacing: number | null;
  uncertainty_note: string | null;
}

export interface MathAxes {
  x: AxisSpec;
  y: AxisSpec;
}

export interface CalibrationAnchor {
  image_x: number;
  image_y: number;
  math_value: number;
}

export interface AxisCalibration {
  anchor_1: CalibrationAnchor;
  anchor_2: CalibrationAnchor;
  tolerance: number;
}

export interface MathCalibration {
  x: AxisCalibration;
  y: AxisCalibration;
}

export interface MathPoint {
  id: string;
  image_x: number | null;
  image_y: number | null;
  bbox: [number, number, number, number] | null;
  math_x: number;
  math_y: number;
  confidence: number | null;
  needs_attention: boolean;
  uncertainty_note: string | null;
}

export interface MathSegment {
  id: string;
  from_point_id: string;
  to_point_id: string;
  trend: SegmentTrend;
  intercept_note: string | null;
  confidence: number | null;
  needs_attention: boolean;
  uncertainty_note: string | null;
}

export interface VariableRelationship {
  description_key: string;
  needs_human_review: boolean;
}

export interface MathSpec {
  graph_type: 'linear_cartesian';
  graph_title: string;
  axes: MathAxes;
  calibration: MathCalibration;
  points: MathPoint[];
  segments: MathSegment[];
  variable_relationship: VariableRelationship;
}

export interface GuidedRoute {
  part_ids: string[];
  link_ids: string[];
  is_cycle: boolean;
}

export interface StructureReview {
  status: StructureReviewStatus;
  reviewer_name: string | null;
  reviewed_at: string | null;
  notes: string | null;
  content_hash: string;
}

export interface DiagramGraph {
  schema_version: SchemaVersion;
  content_kind?: ContentKind;
  diagram_id: string;
  diagram_type: DiagramType;
  source: SourceInfo;
  image: ImageMetadata;
  parts: DiagramPart[];
  links: DiagramLink[];
  math_spec?: MathSpec | null;
  guided_route: GuidedRoute;
  structure_review: StructureReview;
}

export interface LocalizedOverview {
  title: string;
  summary: string;
  part_count_text: string;
  audio_file: string | null;
}

export interface LocalizedPartText {
  label: string;
  english_term: string;
  explanation: string;
  audio_file: string | null;
  spatial_description?: string | null;
}

export interface LocalizedLinkText {
  label: string;
  explanation: string;
  audio_file: string | null;
}

export interface QuizOption {
  id: string;
  text: string;
}

export interface QuizQuestion {
  id: string;
  question_type: QuizQuestionType;
  prompt: string;
  options: QuizOption[];
  correct_option_id: string | null;
  expected_order: string[];
  feedback_correct: string;
  feedback_wrong: string;
  revisit_link_id: string | null;
  revisit_part_id: string | null;
  audio_file: string | null;
}

export interface LanguageProvenance {
  drafted_by: string;
  model_name: string | null;
  source_language: string | null;
  created_at: string | null;
}

export interface LanguageReview {
  status: LanguageReviewStatus;
  is_dev_draft_only: boolean;
  approved_by: string | null;
  approved_at: string | null;
  terminology_reference: string | null;
  notes: string | null;
  content_hash: string;
}

export interface LanguagePack {
  schema_version: SchemaVersion;
  diagram_id: string;
  language: string;
  linked_graph_hash: string;
  overview: LocalizedOverview;
  parts: Record<string, LocalizedPartText>;
  links: Record<string, LocalizedLinkText>;
  quiz: QuizQuestion[];
  provenance?: LanguageProvenance;
  review: LanguageReview;
}

export type LessonErrorCode =
  | 'INVALID_JSON_STRUCTURE'
  | 'UNSUPPORTED_SCHEMA_VERSION'
  | 'DIAGRAM_ID_MISMATCH'
  | 'UNSAFE_AUDIO_PATH'
  | 'MISSING_LOCALIZED_KEYS'
  | 'HASH_INTEGRITY_MISMATCH'
  | 'UNAPPROVED_FOR_STUDENTS';

export interface LessonIntegritySummary {
  computedGraphHash: string;
  computedPackHash: string;
  hashesValid: boolean;
  hasUnresolvedFlags: boolean;
  isApprovedForStudents: boolean;
  pendingReviewReasons: string[];
}

export interface LoadedLessonPackage {
  diagramId: string;
  contentKind: ContentKind;
  language: LanguageCode;
  graph: DiagramGraph;
  pack: LanguagePack;
  integrity: LessonIntegritySummary;
}

export interface LessonLoadError {
  code: LessonErrorCode;
  title: string;
  detail: string;
}

export type LessonLoadResult =
  | { ok: true; lesson: LoadedLessonPackage }
  | { ok: false; error: LessonLoadError };
