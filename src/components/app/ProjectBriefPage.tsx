import { useState } from 'react';
import { ArrowLeft, Check, CheckSquare, Copy, FileDown } from 'lucide-react';
import { buildBriefPlainText, downloadBriefAsPDF } from '../../services/exportService';
import { AppRoute, AuditRecord, BriefSection } from '../../types/app';
import { BriefEditorTab } from './BriefEditorTab';

interface ProjectBriefPageProps {
  audit: AuditRecord;
  onUpdateAudit: (updated: AuditRecord, activityAction?: string) => void;
  onNavigate: (route: AppRoute) => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

export function ProjectBriefPage({
  audit,
  onUpdateAudit,
  onNavigate,
  onNotify,
}: ProjectBriefPageProps) {
  const [copied, setCopied] = useState(false);

  const handleSaveSections = (briefSections: BriefSection[]) => {
    onUpdateAudit(
      { ...audit, briefSections, updatedAt: new Date().toISOString() },
      'Saved project brief'
    );
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildBriefPlainText(audit));
      setCopied(true);
      onNotify('success', 'Brief copied to clipboard');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify('error', 'Clipboard access blocked', 'Try downloading the PDF instead.');
    }
  };

  const handleDownloadPdf = () => {
    try {
      downloadBriefAsPDF(audit);
      onNotify('success', 'PDF downloaded', `${audit.projectName} brief exported.`);
    } catch {
      onNotify('error', 'Unable to generate PDF');
    }
  };

  return (
    <div className="space-y-6">
      {/* Compact document toolbar */}
      <div className="ppt-glass-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate(`/results/${audit.id}`)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#C2CBEA] hover:text-white cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Audit Results</span>
          </button>
          <span aria-hidden="true" className="text-white/25">|</span>
          <button
            type="button"
            onClick={() => onNavigate(`/deliverables/${audit.id}`)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5CEEFF] hover:underline cursor-pointer"
          >
            <CheckSquare className="h-3.5 w-3.5" />
            <span>Open Deliverables</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/[0.06] px-4 py-1.5 text-xs font-medium text-white hover:bg-white/[0.14] cursor-pointer"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-[#5EEAD4]" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copied' : 'Copy brief'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="glossy-cta inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold cursor-pointer"
          >
            <FileDown className="h-3.5 w-3.5" />
            <span>Download PDF</span>
          </button>
        </div>
      </div>

      <BriefEditorTab audit={audit} onSaveSections={handleSaveSections} onNotify={onNotify} />
    </div>
  );
}
