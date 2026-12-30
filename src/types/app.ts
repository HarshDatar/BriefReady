import { AuditStatus } from './brief';

export type AppRoute =
  | '/dashboard'
  | '/new-audit'
  | '/projects'
  | `/results/${string}`
  | `/brief/${string}`
  | `/deliverables/${string}`
  | '/history'
  | '/settings'
  | '/help';

export interface WorkspacePreferences {
  builderName: string;
  studioName: string;
  defaultExportFormat: 'pdf' | 'markdown';
  strictQuoteVerification: boolean;
  showUnconfirmedWarning: boolean;
  reducedAmbientGlow: boolean;
}

export type AuditRecordStatus = 'Ready' | 'In Review' | 'Draft';

export type BackendCategory =
  | 'pages'
  | 'features'
  | 'content'
  | 'deadline'
  | 'definition_of_done'
  | 'responsibilities'
  | 'budget'
  | 'constraints';

export type BackendSource = 'client_request' | 'client_reply' | 'to_be_confirmed';

export interface BackendItem {
  category: BackendCategory;
  text: string;
  status: 'confirmed' | 'unclear' | 'missing';
  quote: string | null;
  source: BackendSource;
}

export interface AuditApiResponse {
  items: BackendItem[];
  questions: string[];
  changes: string[];
}

export type RequirementCategoryLabel =
  | 'Pages'
  | 'Features'
  | 'Content'
  | 'Deadline'
  | 'Definition of Done'
  | 'Responsibilities'
  | 'Budget'
  | 'Constraints';

export interface AuditRequirement {
  id: string;
  category: RequirementCategoryLabel;
  rawCategory: BackendCategory;
  title: string;
  status: AuditStatus;
  originalStatus: AuditStatus;
  sourceTag: BackendSource;
  manuallyOverridden?: boolean;
  overrideNote?: string;
  sourceQuote?: string;
  quoteVerified: boolean;
  explanation: string;
  clarificationQuestion?: string;
  manuallyAdded?: boolean;
}

export interface ClarificationQuestionItem {
  id: string;
  linkedRequirementId?: string;
  category: string;
  question: string;
  rationale: string;
  impact: 'High' | 'Medium';
  status: 'Open' | 'Sent' | 'Answered';
}

export interface BriefSection {
  id: string;
  title: string;
  content: string;
  unconfirmedLabel?: boolean;
  isCustom?: boolean;
  provenance?: 'Client-quoted' | 'Manual edit' | 'To be confirmed';
  sourceQuote?: string;
}

export interface DeliverableItem {
  id: string;
  title: string;
  category: string;
  checked: boolean;
  sourceNote?: string;
}

export interface ActivityEntry {
  id: string;
  auditId?: string;
  action: string;
  projectTitle: string;
  timestamp: string;
}

export interface AuditRecord {
  id: string;
  projectName: string;
  rawRequest: string;
  clientReply?: string;
  changes?: string[];
  backendItems?: BackendItem[];
  auditedVia?: 'api' | 'sample';
  createdAt: string;
  updatedAt: string;
  status: AuditRecordStatus;
  requirements: AuditRequirement[];
  questions: ClarificationQuestionItem[];
  briefSections: BriefSection[];
  deliverables: DeliverableItem[];
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}
