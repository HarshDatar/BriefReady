import { useState } from 'react';
import { ArrowRight, CheckSquare, FilePlus2, FileText, Search, Trash2 } from 'lucide-react';
import { AppRoute, AuditRecord, AuditRecordStatus } from '../../types/app';
import { AuditStatus } from '../../types/brief';
import { ConfirmDialog } from '../ui/ConfirmDialog';

interface HistoryPageProps {
  audits: AuditRecord[];
  onDeleteAudit: (id: string) => void;
  onNavigate: (route: AppRoute) => void;
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return iso;
  }
}

export function HistoryPage({ audits, onDeleteAudit, onNavigate }: HistoryPageProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | AuditRecordStatus>('ALL');
  const [deleteTarget, setDeleteTarget] = useState<AuditRecord | null>(null);

  const filtered = [...audits]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .filter((audit) => {
      const matchesStatus = statusFilter === 'ALL' || audit.status === statusFilter;
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        audit.projectName.toLowerCase().includes(q) ||
        audit.rawRequest.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['ALL', 'In Review', 'Ready', 'Draft'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                statusFilter === status
                  ? 'bg-white/18 text-white border border-white/35'
                  : 'text-[#C2CBEA] border border-white/12 hover:text-white'
              }`}
            >
              {status === 'ALL' ? 'All statuses' : status}
            </button>
          ))}
        </div>

        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8B96C4]" />
          <input
            type="search"
            aria-label="Search audit history"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects..."
            className="w-full rounded-full border border-white/20 bg-[#070426]/80 py-2 pl-9 pr-4 text-xs text-white placeholder-[#8B96C4] focus:border-[#5CEEFF]"
          />
        </div>
      </div>

      {/* Table / Empty state */}
      {filtered.length === 0 ? (
        <div className="ppt-glass-card rounded-2xl p-12 text-center">
          <p className="text-base font-semibold text-white">
            {audits.length === 0 ? 'No saved audits yet' : 'No matching projects found'}
          </p>
          <p className="mt-1.5 text-sm text-[#9AA6D3]">
            {audits.length === 0
              ? 'Run your first client request audit to populate history.'
              : 'Try adjusting your search or status filter.'}
          </p>
          {audits.length === 0 && (
            <button
              type="button"
              onClick={() => onNavigate('/new-audit')}
              className="glossy-cta mt-6 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold cursor-pointer"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              <span>Start New Audit</span>
            </button>
          )}
        </div>
      ) : (
        <div className="ppt-glass-card rounded-2xl overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/15 text-xs text-[#9AA6D3]">
                <th className="px-6 py-3.5 font-medium">Project</th>
                <th className="px-4 py-3.5 font-medium">Status</th>
                <th className="px-4 py-3.5 font-medium">Breakdown</th>
                <th className="px-4 py-3.5 font-medium">Modified</th>
                <th className="px-6 py-3.5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {filtered.map((audit) => {
                const confirmed = audit.requirements.filter((r) => r.status === AuditStatus.Confirmed).length;
                const unclear = audit.requirements.filter((r) => r.status === AuditStatus.Unclear).length;
                const missing = audit.requirements.filter((r) => r.status === AuditStatus.Missing).length;

                return (
                  <tr key={audit.id} className="hover:bg-white/[0.03] transition-colors">
                    <td className="px-6 py-4">
                      <button
                        type="button"
                        onClick={() => onNavigate(`/results/${audit.id}`)}
                        className="font-semibold text-white hover:text-[#5CEEFF] transition-colors cursor-pointer text-left"
                      >
                        {audit.projectName}
                      </button>
                      <p className="text-xs text-[#9AA6D3] mt-0.5 tabular-nums">
                        Created {formatDate(audit.createdAt)}
                      </p>
                    </td>
                    <td className="px-4 py-4 text-xs font-medium text-[#C2CBEA]">
                      {audit.status}
                    </td>
                    <td className="px-4 py-4 text-xs tabular-nums whitespace-nowrap">
                      <span className="text-[#5EEAD4]">{confirmed}C</span>
                      <span className="mx-1.5 text-white/25">/</span>
                      <span className="text-[#FCD34D]">{unclear}U</span>
                      <span className="mx-1.5 text-white/25">/</span>
                      <span className="text-[#FCA5A5]">{missing}M</span>
                    </td>
                    <td className="px-4 py-4 text-xs text-[#9AA6D3] tabular-nums whitespace-nowrap">
                      {formatDate(audit.updatedAt)}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => onNavigate(`/results/${audit.id}`)}
                          className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/[0.06] px-3 py-1 text-xs font-medium text-white hover:border-[#5CEEFF] cursor-pointer"
                        >
                          <span>Results</span>
                          <ArrowRight className="h-3 w-3 text-[#5CEEFF]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigate(`/brief/${audit.id}`)}
                          title="Open Project Brief"
                          aria-label={`Open brief for ${audit.projectName}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/20 text-[#C2CBEA] hover:text-white cursor-pointer"
                        >
                          <FileText className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigate(`/deliverables/${audit.id}`)}
                          title="Open Deliverables"
                          aria-label={`Open deliverables for ${audit.projectName}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/20 text-[#C2CBEA] hover:text-white cursor-pointer"
                        >
                          <CheckSquare className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(audit)}
                          title="Delete project"
                          aria-label={`Delete ${audit.projectName}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/15 text-[#9AA6D3] hover:border-[#F87171]/60 hover:text-[#FCA5A5] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this project?"
        description={`Permanently remove "${deleteTarget?.projectName ?? ''}" and its saved brief and deliverables from local storage?`}
        confirmLabel="Delete project"
        destructive
        onConfirm={() => {
          if (deleteTarget) onDeleteAudit(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
