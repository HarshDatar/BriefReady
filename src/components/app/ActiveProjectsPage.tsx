import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckSquare,
  ClipboardCheck,
  FilePlus2,
  FileText,
  MessageSquareReply,
  Search,
} from 'lucide-react';
import { CORE_CHECKLIST_CATEGORIES } from '../../services/auditService';
import { AppRoute, AuditRecord, AuditRecordStatus, BackendCategory } from '../../types/app';
import { AuditStatus } from '../../types/brief';

interface ActiveProjectsPageProps {
  audits: AuditRecord[];
  activeAuditId?: string | null;
  onNavigate: (route: AppRoute) => void;
}

function formatShortDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

function getCategoryStatus(audit: AuditRecord, category: BackendCategory): AuditStatus {
  const matches = audit.requirements.filter((r) => r.rawCategory === category);
  if (matches.some((r) => r.status === AuditStatus.Confirmed)) return AuditStatus.Confirmed;
  if (matches.some((r) => r.status === AuditStatus.Unclear)) return AuditStatus.Unclear;
  return AuditStatus.Missing;
}

export function ActiveProjectsPage({
  audits,
  activeAuditId,
  onNavigate,
}: ActiveProjectsPageProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | AuditRecordStatus>('ALL');

  const projects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...audits]
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .filter((audit) => {
        const matchesStatus = statusFilter === 'ALL' || audit.status === statusFilter;
        const matchesSearch =
          !q ||
          audit.projectName.toLowerCase().includes(q) ||
          audit.rawRequest.toLowerCase().includes(q);
        return matchesStatus && matchesSearch;
      });
  }, [audits, search, statusFilter]);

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
              {status === 'ALL' ? `All (${audits.length})` : status}
            </button>
          ))}
        </div>

        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8B96C4]" />
          <input
            type="search"
            aria-label="Search active projects"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search active projects..."
            className="w-full rounded-full border border-white/20 bg-[#070426]/75 py-2 pl-9 pr-4 text-xs text-white placeholder-[#8B96C4] focus:border-[#5CEEFF]"
          />
        </div>
      </div>

      {/* Empty State */}
      {projects.length === 0 ? (
        <div className="ppt-glass-card rounded-2xl p-12 text-center">
          <h2 className="text-base font-semibold text-white">
            {audits.length === 0 ? 'No active projects yet' : 'No matching projects found'}
          </h2>
          <p className="mt-1.5 text-sm text-[#C2CBEA]">
            {audits.length === 0
              ? 'Start a new grounded audit to create your first active project.'
              : 'Try clearing your search or choosing another status filter.'}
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
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {projects.map((audit) => {
            const confirmed = audit.requirements.filter((r) => r.status === AuditStatus.Confirmed).length;
            const unclear = audit.requirements.filter((r) => r.status === AuditStatus.Unclear).length;
            const missing = audit.requirements.filter((r) => r.status === AuditStatus.Missing).length;
            const total = Math.max(1, confirmed + unclear + missing);

            const coreConfirmed = CORE_CHECKLIST_CATEGORIES.filter(
              (c) => getCategoryStatus(audit, c.key) === AuditStatus.Confirmed
            ).length;
            const readinessPct = Math.round((coreConfirmed / CORE_CHECKLIST_CATEGORIES.length) * 100);
            const doneDeliverables = audit.deliverables.filter((d) => d.checked).length;
            const isCurrent = activeAuditId === audit.id;

            return (
              <div
                key={audit.id}
                className={`ppt-glass-card ppt-glass-hover rounded-2xl p-6 flex flex-col justify-between gap-5 ${
                  isCurrent ? 'border-[#7CF5FF]/55' : ''
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span
                          className={
                            audit.status === 'Ready'
                              ? 'text-[#5EEAD4] font-medium'
                              : 'text-[#FCD34D] font-medium'
                          }
                        >
                          {audit.status}
                        </span>
                        <span aria-hidden="true" className="text-white/25">·</span>
                        <span className={audit.auditedVia === 'api' ? 'text-[#7CF5FF]' : 'text-[#A5B4FC]'}>
                          {audit.auditedVia === 'api' ? 'Live verified' : 'Sample audit'}
                        </span>
                        {audit.clientReply && (
                          <>
                            <span aria-hidden="true" className="text-white/25">·</span>
                            <span className="inline-flex items-center gap-1 text-[#5EEAD4]">
                              <MessageSquareReply className="h-3 w-3" aria-hidden="true" />
                              Reply added
                            </span>
                          </>
                        )}
                      </div>
                      <h2 className="mt-1.5 text-lg font-semibold text-white truncate">
                        {audit.projectName}
                      </h2>
                      <p className="mt-0.5 text-xs text-[#9AA6D3]">
                        Updated {formatShortDate(audit.updatedAt)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-display text-glossy-cyan text-xl font-bold tabular-nums">
                        {readinessPct}%
                      </p>
                      <p className="text-[11px] text-[#9AA6D3]">ready</p>
                    </div>
                  </div>

                  {/* Segmented evidence bar */}
                  <div>
                    <div className="flex h-2 w-full overflow-hidden rounded-full bg-white/12">
                      <div
                        className="h-full bg-[#34D399]"
                        style={{ width: `${Math.round((confirmed / total) * 100)}%` }}
                      />
                      <div
                        className="h-full bg-[#FBBF24]"
                        style={{ width: `${Math.round((unclear / total) * 100)}%` }}
                      />
                      <div
                        className="h-full bg-[#F87171]"
                        style={{ width: `${Math.round((missing / total) * 100)}%` }}
                      />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                      <div className="flex items-center gap-3">
                        <span className="text-[#5EEAD4]">{confirmed} Confirmed</span>
                        <span className="text-[#FCD34D]">{unclear} Unclear</span>
                        <span className="text-[#FCA5A5]">{missing} Missing</span>
                      </div>
                      <span className="text-[#C2CBEA]">
                        {audit.questions.length} Qs · {doneDeliverables}/{audit.deliverables.length} tasks
                      </span>
                    </div>
                  </div>

                  {/* Mini 7-category strip */}
                  <div className="grid grid-cols-7 gap-1.5">
                    {CORE_CHECKLIST_CATEGORIES.map((c) => {
                      const st = getCategoryStatus(audit, c.key);
                      const color =
                        st === AuditStatus.Confirmed
                          ? 'bg-[#34D399]/65'
                          : st === AuditStatus.Unclear
                            ? 'bg-[#FBBF24]/65'
                            : 'bg-[#F87171]/45';
                      return (
                        <div key={c.key} title={`${c.label}: ${st}`} className="space-y-1">
                          <div className={`h-1.5 rounded-full ${color}`} />
                          <p className="text-[10px] text-[#9AA6D3] truncate text-center">
                            {c.shortLabel.slice(0, 5)}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Direct links to all 3 dedicated workspace pages for this project */}
                <div className="flex flex-wrap items-center gap-2 border-t border-white/12 pt-4">
                  <button
                    type="button"
                    onClick={() => onNavigate(`/results/${audit.id}`)}
                    className="glossy-cta inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    <ClipboardCheck className="h-3.5 w-3.5" />
                    <span>Audit Results</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate(`/brief/${audit.id}`)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/[0.06] px-3.5 py-2 text-xs font-medium text-white hover:border-[#7CF5FF] cursor-pointer whitespace-nowrap"
                  >
                    <FileText className="h-3.5 w-3.5 text-[#7CF5FF]" />
                    <span>Brief</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate(`/deliverables/${audit.id}`)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/[0.06] px-3.5 py-2 text-xs font-medium text-white hover:border-[#7CF5FF] cursor-pointer whitespace-nowrap"
                  >
                    <CheckSquare className="h-3.5 w-3.5 text-[#5EEAD4]" />
                    <span>Tasks</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
