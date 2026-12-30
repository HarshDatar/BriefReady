import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileDown,
  FilePlus2,
  LayoutDashboard,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  buildBriefPlainText,
  downloadBriefAsPDF,
  downloadChecklistFile,
} from '../../services/exportService';
import { AppRoute, AuditRecord, DeliverableItem } from '../../types/app';
import { ConfirmDialog } from '../ui/ConfirmDialog';

/* -------------------------------------------------------------------------- */
/* DELIVERABLES CHECKLIST TAB                                                 */
/* -------------------------------------------------------------------------- */
interface ChecklistTabProps {
  audit: AuditRecord;
  onUpdateDeliverables: (items: DeliverableItem[]) => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

export function DeliverablesChecklistTab({
  audit,
  onUpdateDeliverables,
  onNotify,
}: ChecklistTabProps) {
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('Deliverable');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<DeliverableItem | null>(null);

  const items = audit.deliverables;
  const doneCount = items.filter((i) => i.checked).length;
  const completionPct = items.length > 0 ? Math.round((doneCount / items.length) * 100) : 0;

  const handleToggle = (id: string) => {
    onUpdateDeliverables(
      items.map((item) => (item.id === id ? { ...item, checked: !item.checked } : item))
    );
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newTitle.trim();
    if (!clean) return;
    const next: DeliverableItem = {
      id: `del_${Date.now()}`,
      title: clean,
      category: newCategory.trim() || 'Custom',
      checked: false,
      sourceNote: 'Added manually',
    };
    onUpdateDeliverables([...items, next]);
    setNewTitle('');
    onNotify('success', 'Deliverable added');
  };

  const handleSaveEdit = (id: string) => {
    const clean = editDraft.trim();
    if (!clean) return;
    onUpdateDeliverables(items.map((i) => (i.id === id ? { ...i, title: clean } : i)));
    setEditingId(null);
    onNotify('success', 'Deliverable updated');
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    onUpdateDeliverables(items.filter((i) => i.id !== deleteTarget.id));
    onNotify('info', `Removed "${deleteTarget.title}"`);
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-6">
      {/* Progress card */}
      <div className="ppt-glass-card-strong rounded-2xl p-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs text-[#DCE3FF]">Deliverables progress</p>
            <p className="mt-1 font-display text-glossy-hero text-3xl font-bold tabular-nums">
              {completionPct}% complete
            </p>
          </div>
          <p className="text-xs tabular-nums text-[#E2E8FF]">
            {doneCount} of {items.length} completed
          </p>
        </div>
        <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-white/15">
          <div
            className="h-full bg-gradient-to-r from-[#5CEEFF] to-[#34D399] transition-all duration-300"
            style={{ width: `${completionPct}%` }}
          />
        </div>
      </div>

      {/* Add deliverable form */}
      <form onSubmit={handleAdd} className="ppt-glass-card rounded-2xl p-5 grid grid-cols-1 gap-3 sm:grid-cols-12 items-end">
        <div className="sm:col-span-6">
          <label htmlFor="new-deliverable-title" className="block text-xs font-medium text-[#E2E8FF]">
            Add custom deliverable
          </label>
          <input
            id="new-deliverable-title"
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="e.g. Configure custom domain & SSL"
            className="mt-1.5 w-full rounded-xl border border-white/20 bg-[#070426]/80 px-4 py-2 text-sm text-white placeholder-[#8B96C4] focus:border-[#5CEEFF]"
          />
        </div>
        <div className="sm:col-span-3">
          <label htmlFor="new-deliverable-cat" className="block text-xs font-medium text-[#E2E8FF]">
            Category
          </label>
          <input
            id="new-deliverable-cat"
            type="text"
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-white/20 bg-[#070426]/80 px-3.5 py-2 text-sm text-white focus:border-[#5CEEFF]"
          />
        </div>
        <div className="sm:col-span-3">
          <button
            type="submit"
            className="glossy-cta w-full inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-semibold cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add deliverable</span>
          </button>
        </div>
      </form>

      {/* Checklist items */}
      <div className="ppt-glass-card rounded-2xl divide-y divide-white/12">
        {items.length === 0 ? (
          <p className="py-12 text-center text-sm text-[#9AA6D3]">
            No deliverables yet. Add your first deliverable above.
          </p>
        ) : (
          items.map((item) => {
            const isEditing = editingId === item.id;
            return (
              <div key={item.id} className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3.5 flex-1 min-w-0">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={item.checked}
                    aria-label={`Mark ${item.title} ${item.checked ? 'incomplete' : 'complete'}`}
                    onClick={() => handleToggle(item.id)}
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors cursor-pointer ${
                      item.checked
                        ? 'border-[#34D399] bg-[#34D399] text-[#052E16]'
                        : 'border-white/35 bg-transparent hover:border-[#5CEEFF]'
                    }`}
                  >
                    {item.checked && <Check className="h-3.5 w-3.5 stroke-[2.8]" />}
                  </button>

                  {isEditing ? (
                    <div className="flex flex-1 flex-wrap gap-2">
                      <input
                        type="text"
                        value={editDraft}
                        onChange={(e) => setEditDraft(e.target.value)}
                        className="flex-1 min-w-[200px] rounded-lg border border-[#5CEEFF]/70 bg-[#070426] px-3 py-1.5 text-sm text-white"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(item.id)}
                        className="glossy-cta rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-full border border-white/25 px-3 py-1.5 text-xs text-[#C2CBEA] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-medium ${
                          item.checked ? 'line-through text-[#9AA6D3]' : 'text-white'
                        }`}
                      >
                        {item.title}
                      </p>
                      <p className="text-xs text-[#9AA6D3] mt-0.5">
                        {item.category}
                        {item.sourceNote ? ` · ${item.sourceNote}` : ''}
                      </p>
                    </div>
                  )}
                </div>

                {!isEditing && (
                  <div className="flex items-center gap-3 shrink-0 pl-8 sm:pl-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(item.id);
                        setEditDraft(item.title);
                      }}
                      aria-label={`Edit ${item.title}`}
                      className="text-[#9AA6D3] hover:text-[#5CEEFF] cursor-pointer"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      aria-label={`Delete ${item.title}`}
                      className="text-[#9AA6D3] hover:text-[#FCA5A5] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete deliverable?"
        description={`Remove "${deleteTarget?.title ?? ''}" from this project's checklist? This cannot be undone.`}
        confirmLabel="Delete"
        destructive
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* FINAL OUTPUT / EXPORT TAB                                                  */
/* -------------------------------------------------------------------------- */
interface FinalOutputTabProps {
  audit: AuditRecord;
  onNavigate: (route: AppRoute) => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

export function FinalOutputTab({ audit, onNavigate, onNotify }: FinalOutputTabProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyBrief = async () => {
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
      onNotify('error', 'Failed to generate PDF');
    }
  };

  const handleExportChecklist = (format: 'md' | 'csv') => {
    try {
      downloadChecklistFile(audit.projectName, audit.deliverables, format);
      onNotify('success', `Checklist exported as ${format.toUpperCase()}`);
    } catch {
      onNotify('error', 'Failed to export checklist');
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <div className="ppt-glass-card-strong rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <FileDown className="h-6 w-6 text-[#5CEEFF]" aria-hidden="true" />
            <h3 className="mt-4 text-base font-semibold text-white">Download Brief as PDF</h3>
            <p className="mt-2 text-xs leading-relaxed text-[#DCE3FF]">
              Generates a formatted A4 PDF containing all brief sections, unconfirmed warnings, deliverables, and the source evidence log.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="glossy-cta mt-6 w-full rounded-full px-4 py-2.5 text-xs font-semibold cursor-pointer"
          >
            Download PDF
          </button>
        </div>

        <div className="ppt-glass-card rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <Copy className="h-6 w-6 text-[#5CEEFF]" aria-hidden="true" />
            <h3 className="mt-4 text-base font-semibold text-white">Copy Brief to Clipboard</h3>
            <p className="mt-2 text-xs leading-relaxed text-[#C2CBEA]">
              Copies clean Markdown text ready to paste into Notion, Linear, Slack, or your client proposal email.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyBrief}
            className="mt-6 w-full inline-flex items-center justify-center gap-2 rounded-full border border-white/30 bg-white/[0.08] px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/[0.16] cursor-pointer"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-[#5EEAD4]" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copied!' : 'Copy Brief'}</span>
          </button>
        </div>

        <div className="ppt-glass-card rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <Download className="h-6 w-6 text-[#5CEEFF]" aria-hidden="true" />
            <h3 className="mt-4 text-base font-semibold text-white">Export Deliverables Checklist</h3>
            <p className="mt-2 text-xs leading-relaxed text-[#C2CBEA]">
              Download your interactive checklist progress as Markdown or spreadsheet-ready CSV.
            </p>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => handleExportChecklist('md')}
              className="rounded-full border border-white/30 bg-white/[0.08] px-3 py-2.5 text-xs font-medium text-white hover:bg-white/[0.16] cursor-pointer"
            >
              Markdown
            </button>
            <button
              type="button"
              onClick={() => handleExportChecklist('csv')}
              className="rounded-full border border-white/30 bg-white/[0.08] px-3 py-2.5 text-xs font-medium text-white hover:bg-white/[0.16] cursor-pointer"
            >
              CSV
            </button>
          </div>
        </div>
      </div>

      {/* Next actions */}
      <div className="ppt-glass-card rounded-2xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-white">Next steps</h3>
          <p className="text-xs text-[#9AA6D3] mt-0.5">
            This audit is saved automatically in your local history.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/new-audit')}
            className="glossy-cta inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-semibold cursor-pointer"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            <span>Start New Project</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/dashboard')}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/[0.06] px-4 py-2.5 text-xs font-medium text-white hover:bg-white/[0.14] cursor-pointer"
          >
            <LayoutDashboard className="h-3.5 w-3.5 text-[#5CEEFF]" />
            <span>Return to Dashboard</span>
          </button>
        </div>
      </div>
    </div>
  );
}
