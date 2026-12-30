export type RoutePath =
  | '/'
  | '/features/intake-auditor'
  | '/features/brief-editor'
  | '/features/checklist'
  | '/features/questions'
  | '/features/clarification-loop'
  | '/features/responsible-design'
  | '/workspace';

export enum AuditStatus {
  Confirmed = 'Confirmed',
  Unclear = 'Unclear',
  Missing = 'Missing',
}

export enum ItemCategory {
  Deliverables = 'Deliverables',
  Features = 'Features',
  Constraints = 'Constraints',
  Dates = 'Dates',
  Responsibilities = 'Responsibilities',
}

export enum ProvenanceTag {
  ClientQuoted = 'Client-quoted',
  ManualEdit = 'Manual edit',
  ToBeConfirmed = 'To be confirmed',
}

export enum ChecklistKey {
  Pages = 'pages',
  Features = 'features',
  Content = 'content',
  Deadline = 'deadline',
  DefinitionOfDone = 'definitionOfDone',
  Responsibilities = 'responsibilities',
  Budget = 'budget',
}

export interface SpanVerification {
  verified: boolean;
  start: number;
  end: number;
  exactMatch: string | null;
  note: string;
}

export interface AuditItem {
  id: string;
  category: ItemCategory;
  label: string;
  detail: string;
  status: AuditStatus;
  quote?: string;
  note?: string;
  spanSource?: 'request' | 'reply';
}

export interface BriefLine {
  id: string;
  section: 'Goal' | 'Deliverables' | 'Features' | 'Timeline' | 'Content & Ownership' | 'Budget' | 'Definition of Done';
  content: string;
  provenance: ProvenanceTag;
  sourceQuote?: string;
  linkedItemId?: string;
}

export interface ChecklistEntry {
  key: ChecklistKey;
  label: string;
  description: string;
  status: AuditStatus;
  summary: string;
  quote?: string;
}

export interface ClientQuestion {
  id: string;
  rank: number;
  impact: 'High' | 'Medium';
  linkedCategory: string;
  question: string;
  whyItMatters: string;
  status: 'Open' | 'Sent' | 'Answered';
}

export interface DeltaChange {
  id: string;
  type: 'Resolved' | 'Updated' | 'Still Open' | 'Contradiction';
  field: string;
  before: string;
  after: string;
  replyQuote?: string;
}

export interface ClarificationRound {
  replyText: string;
  appliedAt: string;
  changes: DeltaChange[];
}

export interface ProjectPreset {
  id: 'vague' | 'studio' | 'contradictory';
  title: string;
  shortLabel: string;
  sourceLabel: string;
  description: string;
  rawRequest: string;
  sampleReply: string;
  items: AuditItem[];
  brief: BriefLine[];
  checklist: ChecklistEntry[];
  questions: ClientQuestion[];
}

export interface WorkspaceState {
  activePresetId: 'vague' | 'studio' | 'contradictory' | 'custom';
  projectTitle: string;
  rawRequest: string;
  items: AuditItem[];
  brief: BriefLine[];
  checklist: ChecklistEntry[];
  questions: ClientQuestion[];
  clarification: ClarificationRound | null;
  lastUpdated: string;
}

export interface FeaturePageMeta {
  path: RoutePath;
  index: string;
  title: string;
  shortTitle: string;
  tagline: string;
  summary: string;
  pitchFeatures: string[];
}
