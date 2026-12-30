import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  CheckSquare,
  Clock,
  FilePlus2,
  FileText,
  HelpCircle,
  MessageSquareReply,
  Play,
  ShieldCheck,
} from 'lucide-react';
import { CORE_CHECKLIST_CATEGORIES, SAMPLE_REQUESTS } from '../../services/auditService';
import { ActivityEntry, AppRoute, AuditRecord, BackendCategory } from '../../types/app';
import { AuditStatus } from '../../types/brief';

interface DashboardPageProps {
  builderName: string;
  audits: AuditRecord[];
  activity: ActivityEntry[];
  onNavigate: (route: AppRoute) => void;
  onTryExample: () => void;
  onQuickAudit: (projectName: string, rawRequest: string) => void;
  onOpenSample: (sample: { name: string; text: string }) => void;
}

function formatShortDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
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

function getProjectStats(audit: AuditRecord) {
  const confirmed = audit.requirements.filter((r) => r.status === AuditStatus.Confirmed).length;
  const unclear = audit.requirements.filter((r) => r.status === AuditStatus.Unclear).length;
  const missing = audit.requirements.filter((r) => r.status === AuditStatus.Missing).length;
  const total = Math.max(1, confirmed + unclear + missing);

  const coreConfirmed = CORE_CHECKLIST_CATEGORIES.filter(
    (c) => getCategoryStatus(audit, c.key) === AuditStatus.Confirmed
  ).length;
  const readinessPct = Math.round((coreConfirmed / CORE_CHECKLIST_CATEGORIES.length) * 100);

  return { confirmed, unclear, missing, total, coreConfirmed, readinessPct };
}

export function DashboardPage({
  builderName,
  audits,
  activity,
  onNavigate,
  onTryExample,
  onQuickAudit,
  onOpenSample,
}: DashboardPageProps) {
  const [quickText, setQuickText] = useState('');
  const [quickError, setQuickError] = useState<string | null>(null);

  const sortedAudits = useMemo(
    () => [...audits].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [audits]
  );

  const totals = useMemo(() => {
    let confirmed = 0;
    let unclear = 0;
    let missing = 0;
    let openQuestions = 0;
    let liveCount = 0;
    let readinessSum = 0;

    sortedAudits.forEach((a) => {
      const s = getProjectStats(a);
      confirmed += s.confirmed;
      unclear += s.unclear;
      missing += s.missing;
      readinessSum += s.readinessPct;
      openQuestions += a.questions.filter((q) => q.status !== 'Answered').length;
      if (a.auditedVia === 'api') liveCount += 1;
    });

    const totalItems = Math.max(1, confirmed + unclear + missing);
    const avgReadiness = sortedAudits.length > 0 ? Math.round(readinessSum / sortedAudits.length) : 0;

    return {
      confirmed,
      unclear,
      missing,
      totalItems,
      openQuestions,
      liveCount,
      sampleCount: sortedAudits.length - liveCount,
      avgReadiness,
      confirmedPct: Math.round((confirmed / totalItems) * 100),
      unclearPct: Math.round((unclear / totalItems) * 100),
      missingPct: Math.round((missing / totalItems) * 100),
    };
  }, [sortedAudits]);

  const topQuestionAudit = useMemo(() => {
    if (sortedAudits.length === 0) return null;
    return [...sortedAudits].sort((a, b) => b.questions.length - a.questions.length)[0];
  }, [sortedAudits]);

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickText.trim();
    if (!trimmed) {
      setQuickError('Paste a short client message or click a sample below.');
      return;
    }
    if (trimmed.length > 8000) {
      setQuickError('Message exceeds 8,000 characters. Open New Audit for longer briefs.');
      return;
    }
    setQuickError(null);
    onQuickAudit('', trimmed);
  };

  return (
    <div className="space-y-6">
      {/* Row 1: Hero Showcase + Inline Quick Audit Composer */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-stretch">
        <div className="ppt-glass-card-strong lg:col-span-7 rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-6 relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-16 -top-16 h-48 w-48 rounded-full bg-[#E8985C]/20 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-20 -right-12 h-56 w-56 rounded-full bg-[#38E4F5]/20 blur-3xl"
          />

          <div className="relative z-10">
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7CF5FF]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {builderName && builderName !== 'Builder'
                  ? `Welcome back, ${builderName}`
                  : 'Grounded Intake Auditor'}
              </span>
            </p>
            <h2 className="mt-2.5 font-display text-glossy-hero text-2xl sm:text-3xl font-bold leading-tight tracking-[0.015em]">
              From messy messages to verified briefs
            </h2>
            <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-[#E4EBFF]">
              Every extracted requirement is checked verbatim against your client’s message. Unquoted claims become <strong className="text-[#FCD34D] font-medium">To be confirmed</strong>, never hidden assumptions.
            </p>
          </div>

          <div className="relative z-10 space-y-5">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('/new-audit')}
                className="glossy-cta inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold whitespace-nowrap cursor-pointer"
              >
                <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                <span>Start New Audit</span>
              </button>
              <button
                type="button"
                onClick={onTryExample}
                className="inline-flex items-center gap-2 rounded-full border border-white/35 bg-white/[0.08] px-5 py-2.5 text-sm font-medium text-white hover:bg-white/[0.16] whitespace-nowrap cursor-pointer"
              >
                <Play className="h-3.5 w-3.5 text-[#7CF5FF]" aria-hidden="true" />
                <span>Try Pitch Example</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 border-t border-white/15 pt-4 text-[11px] sm:text-xs text-[#DCE3FF]">
              <div className="flex items-start gap-2">
                <span className="font-mono text-[#FCD34D] font-semibold">01</span>
                <span>Paste client email or DM</span>
              </div>
              <div className="flex items-start gap-2">
                <span className="font-mono text-[#A5B4FC] font-semibold">02</span>
                <span>Verify quotes &amp; 7 categories</span>
              </div>
              <div className="flex items-start gap-2">
                <span className="font-mono text-[#5EEAD4] font-semibold">03</span>
                <span>Reply diff &amp; export brief</span>
              </div>
            </div>
          </div>
        </div>

        {/* Inline Quick Audit Launcher */}
        <form
          onSubmit={handleQuickSubmit}
          className="ppt-glass-card lg:col-span-5 rounded-2xl p-6 flex flex-col justify-between gap-4"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white">Quick Audit</h3>
              <span className="font-mono text-[11px] tabular-nums text-[#9AA6D3]">
                {quickText.length} / 8,000
              </span>
            </div>
            <p className="mt-1 text-xs text-[#C2CBEA]">
              Test any client request right here without leaving the dashboard.
            </p>

            <textarea
              rows={4}
              aria-label="Quick audit client request"
              value={quickText}
              onChange={(e) => {
                setQuickText(e.target.value);
                if (quickError) setQuickError(null);
              }}
              placeholder="e.g. Build a modern website quickly with a contact form..."
              className="mt-3 w-full rounded-xl border border-white/20 bg-[#070422]/75 p-3.5 text-sm leading-relaxed text-white placeholder-[#8B96C4] focus:border-[#5CEEFF]"
            />

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {SAMPLE_REQUESTS.slice(0, 2).map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => {
                    setQuickText(s.text);
                    setQuickError(null);
                  }}
                  className="rounded-full border border-white/18 bg-white/[0.05] px-2.5 py-1 text-[11px] text-[#DCE3FF] hover:border-[#7CF5FF] hover:text-white cursor-pointer"
                >
                  {s.label}
                </button>
              ))}
            </div>

            {quickError && (
              <p role="alert" className="mt-2 text-xs text-[#FCA5A5]">
                {quickError}
              </p>
            )}
          </div>

          <button
            type="submit"
            className="glossy-cta w-full inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold cursor-pointer"
          >
            <span>Run Grounded Audit</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </form>
      </div>

      {/* Row 2: 4 High-Signal KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="ppt-glass-card rounded-2xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-xs text-[#C2CBEA]">
            <span>Projects audited</span>
            <FileText className="h-4 w-4 text-[#7CF5FF]" aria-hidden="true" />
          </div>
          <div>
            <p className="font-display text-glossy text-3xl font-bold tabular-nums">
              {sortedAudits.length}
            </p>
            <p className="mt-1 text-xs text-[#9AA6D3]">
              {totals.liveCount} live verified · {totals.sampleCount} sample
            </p>
          </div>
        </div>

        <div className="ppt-glass-card rounded-2xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-xs text-[#C2CBEA]">
            <span>Evidence breakdown</span>
            <ShieldCheck className="h-4 w-4 text-[#5EEAD4]" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-baseline gap-3 font-display text-2xl font-bold tabular-nums">
              <span className="text-[#5EEAD4]">{totals.confirmed}</span>
              <span className="text-[#FCD34D]">{totals.unclear}</span>
              <span className="text-[#FCA5A5]">{totals.missing}</span>
            </div>
            <div className="mt-2.5 flex h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-[#34D399]"
                style={{ width: `${totals.confirmedPct}%` }}
                title={`${totals.confirmed} Confirmed`}
              />
              <div
                className="h-full bg-[#FBBF24]"
                style={{ width: `${totals.unclearPct}%` }}
                title={`${totals.unclear} Unclear`}
              />
              <div
                className="h-full bg-[#F87171]"
                style={{ width: `${totals.missingPct}%` }}
                title={`${totals.missing} Missing`}
              />
            </div>
            <p className="mt-1.5 text-[11px] text-[#9AA6D3]">Confirmed · Unclear · Missing</p>
          </div>
        </div>

        <div className="ppt-glass-card rounded-2xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-xs text-[#C2CBEA]">
            <span>Avg checklist readiness</span>
            <CheckCircle2 className="h-4 w-4 text-[#A5B4FC]" aria-hidden="true" />
          </div>
          <div>
            <p className="font-display text-glossy-cyan text-3xl font-bold tabular-nums">
              {totals.avgReadiness}%
            </p>
            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-gradient-to-r from-[#E8985C] via-[#A5B4FC] to-[#38E4F5] transition-all duration-500"
                style={{ width: `${totals.avgReadiness}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11px] text-[#9AA6D3]">Across 7 core categories</p>
          </div>
        </div>

        <div className="ppt-glass-card rounded-2xl p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between text-xs text-[#C2CBEA]">
            <span>Open client questions</span>
            <MessageSquareReply className="h-4 w-4 text-[#FCD34D]" aria-hidden="true" />
          </div>
          <div>
            <p className="font-display text-3xl font-bold tabular-nums text-[#FCD34D]">
              {totals.openQuestions}
            </p>
            {topQuestionAudit ? (
              <button
                type="button"
                onClick={() => onNavigate(`/results/${topQuestionAudit.id}`)}
                className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-[#7CF5FF] hover:underline cursor-pointer"
              >
                <span>Reply loop: {topQuestionAudit.projectName.slice(0, 18)}</span>
                <ArrowRight className="h-3 w-3 shrink-0" />
              </button>
            ) : (
              <p className="mt-1 text-xs text-[#9AA6D3]">No open questions yet</p>
            )}
          </div>
        </div>
      </div>

      {/* Row 3: 7-Category Checklist Coverage Matrix */}
      {sortedAudits.length > 0 && (
        <div className="ppt-glass-card rounded-2xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/15">
            <div>
              <h2 className="text-sm font-semibold text-white">7-category readiness matrix</h2>
              <p className="text-xs text-[#9AA6D3] mt-0.5">
                Click any project row to inspect evidence, answer open questions, or paste a client reply.
              </p>
            </div>
            <div className="flex items-center gap-4 text-[11px] text-[#C2CBEA]">
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#34D399]" aria-hidden="true" />
                Confirmed
              </span>
              <span className="inline-flex items-center gap-1">
                <HelpCircle className="h-3.5 w-3.5 text-[#FBBF24]" aria-hidden="true" />
                Unclear
              </span>
              <span className="inline-flex items-center gap-1">
                <AlertCircle className="h-3.5 w-3.5 text-[#F87171]" aria-hidden="true" />
                Missing
              </span>
            </div>
          </div>

          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead>
                <tr className="text-[#9AA6D3]">
                  <th className="py-2.5 pr-4 font-medium">Project</th>
                  {CORE_CHECKLIST_CATEGORIES.map((c) => (
                    <th key={c.key} className="px-2 py-2.5 text-center font-medium whitespace-nowrap">
                      {c.shortLabel}
                    </th>
                  ))}
                  <th className="py-2.5 pl-4 text-right font-medium">Ready</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {sortedAudits.slice(0, 6).map((audit) => {
                  const stats = getProjectStats(audit);
                  return (
                    <tr
                      key={audit.id}
                      onClick={() => onNavigate(`/results/${audit.id}`)}
                      className="hover:bg-white/[0.06] transition-colors cursor-pointer"
                    >
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-white truncate max-w-[210px]">
                          {audit.projectName}
                        </p>
                      </td>
                      {CORE_CHECKLIST_CATEGORIES.map((c) => {
                        const st = getCategoryStatus(audit, c.key);
                        const boxClass =
                          st === AuditStatus.Confirmed
                            ? 'bg-[#34D399]/18 border-[#34D399]/40 text-[#5EEAD4]'
                            : st === AuditStatus.Unclear
                              ? 'bg-[#FBBF24]/18 border-[#FBBF24]/40 text-[#FCD34D]'
                              : 'bg-[#F87171]/16 border-[#F87171]/35 text-[#FCA5A5]';
                        return (
                          <td key={c.key} className="px-1.5 py-3 text-center">
                            <span
                              title={`${c.label}: ${st}`}
                              className={`inline-flex items-center justify-center rounded-lg border px-2 py-1 text-[11px] font-medium ${boxClass}`}
                            >
                              {st === AuditStatus.Confirmed
                                ? '✓'
                                : st === AuditStatus.Unclear
                                  ? '?'
                                  : '—'}
                            </span>
                          </td>
                        );
                      })}
                      <td className="py-3 pl-4 text-right font-mono tabular-nums font-semibold text-[#7CF5FF]">
                        {stats.readinessPct}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Row 4: Recent Projects Cards & Activity Feed */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-8 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-white">Recent projects</h2>
            <button
              type="button"
              onClick={() => onNavigate('/history')}
              className="text-xs font-medium text-[#7CF5FF] hover:underline cursor-pointer"
            >
              View all ({sortedAudits.length}) →
            </button>
          </div>

          {sortedAudits.length === 0 ? (
            <div className="ppt-glass-card rounded-2xl p-12 text-center">
              <p className="text-sm font-medium text-white">No projects yet</p>
              <p className="mt-1 text-xs text-[#9AA6D3]">
                Start your first audit above or pick a Round 2 sample scenario below.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {sortedAudits.slice(0, 4).map((audit) => {
                const stats = getProjectStats(audit);
                const cPct = Math.round((stats.confirmed / stats.total) * 100);
                const uPct = Math.round((stats.unclear / stats.total) * 100);
                const mPct = Math.round((stats.missing / stats.total) * 100);

                return (
                  <div
                    key={audit.id}
                    className="ppt-glass-card ppt-glass-hover rounded-2xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className={audit.auditedVia === 'api' ? 'text-[#5EEAD4]' : 'text-[#A5B4FC]'}>
                          {audit.auditedVia === 'api' ? 'Live verified' : 'Sample audit'}
                        </span>
                        <span className="font-mono tabular-nums text-[#9AA6D3]">
                          {formatShortDate(audit.updatedAt)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigate(`/results/${audit.id}`)}
                        className="mt-1.5 text-left text-base font-semibold text-white hover:text-[#7CF5FF] transition-colors cursor-pointer line-clamp-1"
                      >
                        {audit.projectName}
                      </button>

                      <div className="mt-3 flex h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                        <div className="h-full bg-[#34D399]" style={{ width: `${cPct}%` }} />
                        <div className="h-full bg-[#FBBF24]" style={{ width: `${uPct}%` }} />
                        <div className="h-full bg-[#F87171]" style={{ width: `${mPct}%` }} />
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs tabular-nums">
                        <span className="text-[#5EEAD4]">{stats.confirmed}C</span>
                        <span className="text-[#FCD34D]">{stats.unclear}U</span>
                        <span className="text-[#FCA5A5]">{stats.missing}M</span>
                        <span aria-hidden="true" className="text-white/25">·</span>
                        <span className="text-[#C2CBEA]">{audit.questions.length} Qs</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 border-t border-white/12 pt-3.5">
                      <button
                        type="button"
                        onClick={() => onNavigate(`/results/${audit.id}`)}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-full border border-white/25 bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-white hover:border-[#7CF5FF] cursor-pointer"
                      >
                        <span>Results</span>
                        <ArrowRight className="h-3 w-3 text-[#7CF5FF]" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate(`/brief/${audit.id}`)}
                        className="inline-flex items-center gap-1 rounded-full border border-white/18 px-3 py-1.5 text-xs text-[#C2CBEA] hover:text-white cursor-pointer"
                      >
                        <FileText className="h-3 w-3 text-[#A5B4FC]" />
                        <span>Brief</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate(`/deliverables/${audit.id}`)}
                        aria-label={`Open deliverables for ${audit.projectName}`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/18 text-[#C2CBEA] hover:text-white cursor-pointer"
                      >
                        <CheckSquare className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Rail: Recent Activity */}
        <div className="ppt-glass-card lg:col-span-4 rounded-2xl p-6">
          <div className="flex items-center gap-2 pb-4 border-b border-white/15">
            <Clock className="h-4 w-4 text-[#7CF5FF]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-white">Recent activity</h2>
          </div>

          {activity.length === 0 ? (
            <p className="py-8 text-xs text-[#9AA6D3]">No activity recorded yet.</p>
          ) : (
            <ul className="mt-3 space-y-3.5">
              {activity.slice(0, 6).map((entry) => (
                <li key={entry.id} className="relative pl-4 border-l border-white/18">
                  <span
                    aria-hidden="true"
                    className="absolute -left-[4.5px] top-1.5 h-2 w-2 rounded-full bg-gradient-to-br from-[#7CF5FF] to-[#A5B4FC]"
                  />
                  <p className="text-xs font-medium text-white">{entry.action}</p>
                  <div className="mt-0.5 flex items-center justify-between gap-2 text-[11px] text-[#9AA6D3]">
                    {entry.auditId && audits.some((a) => a.id === entry.auditId) ? (
                      <button
                        type="button"
                        onClick={() => onNavigate(`/results/${entry.auditId!}`)}
                        className="truncate text-[#7CF5FF] hover:underline cursor-pointer text-left"
                      >
                        {entry.projectTitle}
                      </button>
                    ) : (
                      <span className="truncate">{entry.projectTitle}</span>
                    )}
                    <span className="tabular-nums shrink-0">{formatShortDate(entry.timestamp)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Row 5: One-Click Round 2 Demo Scenarios */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-white">Try a sample client request</h2>
          <span className="text-xs text-[#9AA6D3]">Each includes a matching follow-up client reply</span>
        </div>
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {SAMPLE_REQUESTS.map((sample) => (
            <button
              key={sample.label}
              type="button"
              onClick={() => onOpenSample({ name: sample.name, text: sample.text })}
              className="ppt-glass-card ppt-glass-hover rounded-2xl p-4 text-left flex flex-col justify-between gap-3 cursor-pointer"
            >
              <div>
                <p className="text-xs font-semibold text-[#7CF5FF]">{sample.label}</p>
                <p className="mt-1.5 text-xs leading-relaxed text-[#DCE3FF] line-clamp-3">
                  “{sample.text}”
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-white">
                <span>Load &amp; audit</span>
                <ArrowRight className="h-3 w-3 text-[#7CF5FF]" />
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
