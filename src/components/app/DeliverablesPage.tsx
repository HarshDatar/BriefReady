import { ArrowLeft, Download, FileText } from 'lucide-react';
import { downloadChecklistFile } from '../../services/exportService';
import { AppRoute, AuditRecord, DeliverableItem } from '../../types/app';
import { DeliverablesChecklistTab } from './ChecklistExportTabs';

interface DeliverablesPageProps {
  audit: AuditRecord;
  onUpdateAudit: (updated: AuditRecord, activityAction?: string) => void;
  onNavigate: (route: AppRoute) => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

export function DeliverablesPage({
  audit,
  onUpdateAudit,
  onNavigate,
  onNotify,
}: DeliverablesPageProps) {
  const handleUpdateDeliverables = (deliverables: DeliverableItem[]) => {
    onUpdateAudit(
      { ...audit, deliverables, updatedAt: new Date().toISOString() },
      'Updated deliverables checklist'
    );
  };

  const handleExport = (format: 'md' | 'csv') => {
    try {
      downloadChecklistFile(audit.projectName, audit.deliverables, format);
      onNotify('success', `Checklist downloaded as ${format.toUpperCase()}`);
    } catch {
      onNotify('error', 'Failed to export checklist');
    }
  };

  return (
    <div className="space-y-6">
      <div className="ppt-glass-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate(`/brief/${audit.id}`)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#C2CBEA] hover:text-white cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Project Brief</span>
          </button>
          <span aria-hidden="true" className="text-white/25">|</span>
          <button
            type="button"
            onClick={() => onNavigate(`/results/${audit.id}`)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5CEEFF] hover:underline cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Audit Results</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleExport('md')}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/[0.06] px-4 py-1.5 text-xs font-medium text-white hover:bg-white/[0.14] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#5CEEFF]" />
            <span>Export MD</span>
          </button>
          <button
            type="button"
            onClick={() => handleExport('csv')}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/[0.06] px-4 py-1.5 text-xs font-medium text-white hover:bg-white/[0.14] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#5CEEFF]" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      <DeliverablesChecklistTab
        audit={audit}
        onUpdateDeliverables={handleUpdateDeliverables}
        onNotify={onNotify}
      />
    </div>
  );
}
