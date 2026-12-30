import { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FileText,
  GitCompare,
  Loader2,
  MessageSquareReply,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { verifyQuoteSpan } from '../../lib/briefEngine';
import {
  CORE_CHECKLIST_CATEGORIES,
  findSampleReplyForRequest,
  runBackendAudit,
  updateAuditRecordFromReply,
} from '../../services/auditService';
import {
  AppRoute,
  AuditRecord,
  AuditRequirement,
  BackendCategory,
  ClarificationQuestionItem,
  RequirementCategoryLabel,
} from '../../types/app';
import { AuditItem, AuditStatus, ItemCategory } from '../../types/brief';
import { SourceHighlightPane } from '../SourceHighlightPane';
import { SourceProvenanceLabel, StatusLabel } from '../StatusText';
import { ConfirmDialog } from '../ui/ConfirmDialog';

const MAX_REPLY_CHARS = 4000;

const CATEGORY_TO_BACKEND: Record<RequirementCategoryLabel, BackendCategory> = {
  Pages: 'pages',
  Features: 'features',
  Content: 'content',
  Deadline: 'deadline',
  'Definition of Done': 'definition_of_done',
  Responsibilities: 'responsibilities',
  Budget: 'budget',
  Constraints: 'constraints',
};

interface AuditResultsPageProps {
  audit: AuditRecord;
  onUpdateAudit: (updated: AuditRecord, activityAction?: string) => void;
  onNavigate: (route: AppRoute) => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

export function AuditResultsPage({
  audit,
  onUpdateAudit,
  onNavigate,
  onNotify,
}: AuditResultsPageProps) {
  const [filterStatus, setFilterStatus] = useState<'ALL' | AuditStatus>('ALL');
  const [filterCategory, setFilterCategory] = useState<'ALL' | BackendCategory>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(audit.requirements[0]?.id ?? null);
  const [activeSourceTab, setActiveSourceTab] = useState<'request' | 'reply'>('request');

  // Client reply re-audit loop
  const replySectionRef = useRef<HTMLElement | null>(null);
  const [replyDraft, setReplyDraft] = useState(audit.clientReply ?? '');
  const [isReauditing, setIsReauditing] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);

  // Manual override confirmation dialog (preserves original extracted status & quote)
  const [overrideTarget, setOverrideTarget] = useState<{
    req: AuditRequirement;
    nextStatus: AuditStatus;
  } | null>(null);
  const [overrideReason, setOverrideReason] = useState('');

  // Add manual requirement form
  const [showAddReq, setShowAddReq] = useState(false);
  const [newReqTitle, setNewReqTitle] = useState('');
  const [newReqCat, setNewReqCat] = useState<RequirementCategoryLabel>('Features');
  const [newReqStatus, setNewReqStatus] = useState<AuditStatus>(AuditStatus.Unclear);
  const [newReqQuote, setNewReqQuote] = useState('');
  const [newReqExplanation, setNewReqExplanation] = useState('');

  // Question copy state
  const [copiedQuestionId, setCopiedQuestionId] = useState<string | null>(null);
  const [copiedAllQ, setCopiedAllQ] = useState(false);

  const confirmedCount = audit.requirements.filter((r) => r.status === AuditStatus.Confirmed).length;
  const unclearCount = audit.requirements.filter((r) => r.status === AuditStatus.Unclear).length;
  const missingCount = audit.requirements.filter((r) => r.status === AuditStatus.Missing).length;

  const filteredReqs = audit.requirements.filter((req) => {
    const matchesStatus = filterStatus === 'ALL' || req.status === filterStatus;
    const matchesCategory = filterCategory === 'ALL' || req.rawCategory === filterCategory;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      req.title.toLowerCase().includes(q) ||
      req.explanation.toLowerCase().includes(q) ||
      req.category.toLowerCase().includes(q) ||
      (req.sourceQuote?.toLowerCase().includes(q) ?? false);
    return matchesStatus && matchesCategory && matchesSearch;
  });

  // Build SourceHighlightPane items matching the active source tab (request vs client reply)
  const sourcePaneItems: AuditItem[] = useMemo(() => {
    const toItemCategory = (cat: BackendCategory): ItemCategory => {
      if (cat === 'pages' || cat === 'definition_of_done') return ItemCategory.Deliverables;
      if (cat === 'features') return ItemCategory.Features;
      if (cat === 'deadline') return ItemCategory.Dates;
      if (cat === 'responsibilities' || cat === 'content') return ItemCategory.Responsibilities;
      return ItemCategory.Constraints;
    };

    return audit.requirements
      .filter((r) => Boolean(r.sourceQuote))
      .map((r) => ({
        id: r.id,
        category: toItemCategory(r.rawCategory),
        label: r.title,
        detail: r.explanation,
        status: r.status,
        quote: r.sourceQuote,
        spanSource: r.sourceTag === 'client_reply' ? 'reply' : 'request',
      }));
  }, [audit.requirements]);

  const handleSelectRequirement = (id: string) => {
    setExpandedId(id);
    const req = audit.requirements.find((r) => r.id === id);
    if (req?.sourceTag === 'client_reply' && audit.clientReply) {
      setActiveSourceTab('reply');
    } else if (req?.sourceTag === 'client_request') {
      setActiveSourceTab('request');
    }
  };

  const handleReauditWithReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isReauditing) return;

    const trimmed = replyDraft.trim();
    if (!trimmed) {
      setReplyError('Paste the client’s reply before re-running the audit.');
      return;
    }
    if (trimmed.length > MAX_REPLY_CHARS) {
      setReplyError(`Reply is too long (maximum ${MAX_REPLY_CHARS.toLocaleString()} characters).`);
      return;
    }

    setReplyError(null);
    setIsReauditing(true);
    try {
      const response = await runBackendAudit({
        request: audit.rawRequest,
        reply: trimmed,
        previousItems: audit.backendItems,
      });
      const updated = updateAuditRecordFromReply(audit, trimmed, response);
      onUpdateAudit(updated, `Re-audited with client reply (${response.changes.length} updates)`);
      setActiveSourceTab('reply');
      setExpandedId(updated.requirements[0]?.id ?? null);
      onNotify(
        'success',
        'Audit updated from client reply',
        response.changes.length > 0
          ? `${response.changes.length} item change${response.changes.length === 1 ? '' : 's'} detected and tagged.`
          : 'Re-verified all requirements against the request and reply.'
      );
    } catch (err) {
      setReplyError(
        err instanceof Error ? err.message : 'Unable to re-audit right now. Please try again.'
      );
    } finally {
      setIsReauditing(false);
    }
  };

  const handleConfirmOverride = () => {
    if (!overrideTarget) return;
    const { req, nextStatus } = overrideTarget;
    const updatedReqs = audit.requirements.map((item) =>
      item.id === req.id
        ? {
            ...item,
            status: nextStatus,
            manuallyOverridden: true,
            overrideNote:
              overrideReason.trim() ||
              `Manually reclassified from ${req.originalStatus} to ${nextStatus}.`,
          }
        : item
    );
    onUpdateAudit(
      { ...audit, requirements: updatedReqs, updatedAt: new Date().toISOString() },
      `Changed "${req.title}" to ${nextStatus}`
    );
    onNotify(
      'info',
      `Classification updated to ${nextStatus}`,
      'Original extracted evidence and status remain preserved.'
    );
    setOverrideTarget(null);
    setOverrideReason('');
  };

  const handleAddRequirement = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newReqTitle.trim();
    if (!title) return;
    const quote = newReqQuote.trim() || undefined;
    const inReq = quote ? verifyQuoteSpan(audit.rawRequest, quote).verified : false;
    const inRep = quote && audit.clientReply ? verifyQuoteSpan(audit.clientReply, quote).verified : false;

    const item: AuditRequirement = {
      id: `req_manual_${Date.now()}`,
      category: newReqCat,
      rawCategory: CATEGORY_TO_BACKEND[newReqCat],
      title,
      status: newReqStatus,
      originalStatus: newReqStatus,
      sourceTag: inRep ? 'client_reply' : inReq ? 'client_request' : 'to_be_confirmed',
      sourceQuote: quote,
      quoteVerified: inReq || inRep,
      explanation:
        newReqExplanation.trim() || 'Requirement added manually during human review.',
      manuallyAdded: true,
    };

    onUpdateAudit(
      {
        ...audit,
        requirements: [item, ...audit.requirements],
        updatedAt: new Date().toISOString(),
      },
      `Added manual requirement "${title}"`
    );
    setNewReqTitle('');
    setNewReqQuote('');
    setNewReqExplanation('');
    setShowAddReq(false);
    setExpandedId(item.id);
    onNotify('success', 'Requirement added');
  };

  const handleUpdateQuestion = (id: string, patch: Partial<ClarificationQuestionItem>) => {
    onUpdateAudit({
      ...audit,
      questions: audit.questions.map((q) => (q.id === id ? { ...q, ...patch } : q)),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleDeleteQuestion = (id: string) => {
    onUpdateAudit({
      ...audit,
      questions: audit.questions.filter((q) => q.id !== id),
      updatedAt: new Date().toISOString(),
    });
    onNotify('info', 'Question removed');
  };

  const handleCopyOneQuestion = async (q: ClarificationQuestionItem) => {
    try {
      await navigator.clipboard.writeText(q.question);
      setCopiedQuestionId(q.id);
      onNotify('success', 'Question copied');
      setTimeout(() => setCopiedQuestionId(null), 1500);
    } catch {
      onNotify('error', 'Clipboard copy failed');
    }
  };

  const handleCopyAllQuestions = async () => {
    const text = [
      `Hi,\n\nBefore finalizing the scope for "${audit.projectName}", could you clarify these points?\n`,
      ...audit.questions.map((q, idx) => `${idx + 1}. ${q.question}`),
      `\nThanks!`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedAllQ(true);
      onNotify('success', 'All questions copied to clipboard');
      setTimeout(() => setCopiedAllQ(false), 1800);
    } catch {
      onNotify('error', 'Clipboard copy failed');
    }
  };

  const checklistStatusMap = useMemo(() => {
    const map = new Map<BackendCategory, AuditStatus>();
    CORE_CHECKLIST_CATEGORIES.forEach(({ key }) => {
      const items = audit.requirements.filter((r) => r.rawCategory === key);
      if (items.some((r) => r.status === AuditStatus.Confirmed)) {
        map.set(key, AuditStatus.Confirmed);
      } else if (items.some((r) => r.status === AuditStatus.Unclear)) {
        map.set(key, AuditStatus.Unclear);
      } else {
        map.set(key, AuditStatus.Missing);
      }
    });
    return map;
  }, [audit.requirements]);

  return (
    <div className="space-y-8">
      {/* Sample badge notice when viewing pre-seeded project */}
      {audit.auditedVia === 'sample' && (
        <div className="ppt-glass-card rounded-2xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 border border-[#5CEEFF]/30">
          <p className="text-xs text-[#DCE3FF]">
            Viewing a pre-loaded sample audit. Scroll down to paste a client reply and run the live server verifier, or start a fresh audit.
          </p>
          <button
            type="button"
            onClick={() => replySectionRef.current?.scrollIntoView({ behavior: 'smooth' })}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5CEEFF] hover:underline cursor-pointer"
          >
            <span>Test reply loop</span>
            <ArrowDown className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Changes after client reply banner */}
      {audit.changes && audit.changes.length > 0 && (
        <div className="ppt-glass-card-strong rounded-2xl p-5 border border-[#5EEAD4]/40">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#5EEAD4]">
            <GitCompare className="h-4 w-4" aria-hidden="true" />
            <span>What changed after the client reply ({audit.changes.length})</span>
          </div>
          <ul className="mt-3 space-y-1.5 text-xs text-[#E9EEFF]">
            {audit.changes.slice(0, 8).map((change, idx) => (
              <li key={`${change}-${idx}`} className="font-mono leading-relaxed">
                • {change}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Status overview strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="ppt-glass-card rounded-2xl p-5 flex items-center justify-between">
          <div>
            <p className="text-xs text-[#9AA6D3]">Confirmed requirements</p>
            <p className="mt-1 font-display text-3xl font-bold tabular-nums text-[#5EEAD4]">
              {confirmedCount}
            </p>
          </div>
          <span className="text-xs text-[#C2CBEA]">Verified quote</span>
        </div>
        <div className="ppt-glass-card rounded-2xl p-5 flex items-center justify-between">
          <div>
            <p className="text-xs text-[#9AA6D3]">Unclear requirements</p>
            <p className="mt-1 font-display text-3xl font-bold tabular-nums text-[#FCD34D]">
              {unclearCount}
            </p>
          </div>
          <span className="text-xs text-[#C2CBEA]">Needs detail</span>
        </div>
        <div className="ppt-glass-card rounded-2xl p-5 flex items-center justify-between">
          <div>
            <p className="text-xs text-[#9AA6D3]">Missing information</p>
            <p className="mt-1 font-display text-3xl font-bold tabular-nums text-[#FCA5A5]">
              {missingCount}
            </p>
          </div>
          <span className="text-xs text-[#C2CBEA]">To be confirmed</span>
        </div>
      </div>

      {/* Fixed 7-category checklist coverage strip */}
      <div className="ppt-glass-card rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/12">
          <p className="text-xs font-semibold text-white">7-category checklist coverage</p>
          {filterCategory !== 'ALL' && (
            <button
              type="button"
              onClick={() => setFilterCategory('ALL')}
              className="text-xs text-[#5CEEFF] hover:underline cursor-pointer"
            >
              Show all categories
            </button>
          )}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
          {CORE_CHECKLIST_CATEGORIES.map((cat) => {
            const st = checklistStatusMap.get(cat.key) ?? AuditStatus.Missing;
            const selected = filterCategory === cat.key;
            const tone =
              st === AuditStatus.Confirmed
                ? 'border-[#34D399]/50 text-[#5EEAD4]'
                : st === AuditStatus.Unclear
                  ? 'border-[#FBBF24]/50 text-[#FCD34D]'
                  : 'border-[#F87171]/40 text-[#FCA5A5]';
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => setFilterCategory(selected ? 'ALL' : cat.key)}
                className={`rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer ${
                  selected ? 'bg-white/18 border-[#5CEEFF]' : `bg-white/[0.04] hover:bg-white/[0.09] ${tone}`
                }`}
              >
                <p className="text-[11px] font-medium text-white truncate">{cat.shortLabel}</p>
                <p className="mt-0.5 text-[11px] font-semibold">{st}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Analysis Toolbar */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['ALL', AuditStatus.Confirmed, AuditStatus.Unclear, AuditStatus.Missing] as const).map(
            (st) => (
              <button
                key={st}
                type="button"
                onClick={() => setFilterStatus(st)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  filterStatus === st
                    ? 'bg-white/18 text-white border border-white/35'
                    : 'text-[#C2CBEA] border border-white/12 hover:text-white'
                }`}
              >
                {st === 'ALL' ? `All (${audit.requirements.length})` : st}
              </button>
            )
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8B96C4]" />
            <input
              type="search"
              aria-label="Search requirements"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search requirements..."
              className="w-full rounded-full border border-white/20 bg-[#070426]/80 py-1.5 pl-9 pr-4 text-xs text-white placeholder-[#8B96C4] focus:border-[#5CEEFF]"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowAddReq((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/[0.06] px-4 py-1.5 text-xs font-medium text-white hover:bg-white/[0.14] whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 text-[#5CEEFF]" />
            <span>Add item</span>
          </button>
        </div>
      </div>

      {/* Add Manual Requirement Form */}
      {showAddReq && (
        <form onSubmit={handleAddRequirement} className="ppt-glass-card-strong rounded-2xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-white">Add manual requirement</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              type="text"
              required
              value={newReqTitle}
              onChange={(e) => setNewReqTitle(e.target.value)}
              placeholder="Requirement title"
              className="rounded-xl border border-white/25 bg-[#070426]/80 px-3.5 py-2 text-sm text-white placeholder-[#8B96C4]"
            />
            <select
              value={newReqCat}
              onChange={(e) => setNewReqCat(e.target.value as RequirementCategoryLabel)}
              className="rounded-xl border border-white/25 bg-[#070426]/80 px-3.5 py-2 text-sm text-white"
            >
              <option>Pages</option>
              <option>Features</option>
              <option>Content</option>
              <option>Deadline</option>
              <option>Definition of Done</option>
              <option>Responsibilities</option>
              <option>Budget</option>
              <option>Constraints</option>
            </select>
            <select
              value={newReqStatus}
              onChange={(e) => setNewReqStatus(e.target.value as AuditStatus)}
              className="rounded-xl border border-white/25 bg-[#070426]/80 px-3.5 py-2 text-sm text-white"
            >
              <option value={AuditStatus.Confirmed}>Confirmed</option>
              <option value={AuditStatus.Unclear}>Unclear</option>
              <option value={AuditStatus.Missing}>Missing</option>
            </select>
          </div>
          <input
            type="text"
            value={newReqQuote}
            onChange={(e) => setNewReqQuote(e.target.value)}
            placeholder="Optional verbatim quote from client request or reply"
            className="w-full rounded-xl border border-white/25 bg-[#070426]/80 px-3.5 py-2 text-sm text-white placeholder-[#8B96C4]"
          />
          <textarea
            rows={2}
            value={newReqExplanation}
            onChange={(e) => setNewReqExplanation(e.target.value)}
            placeholder="Explanation for this classification..."
            className="w-full rounded-xl border border-white/25 bg-[#070426]/80 px-3.5 py-2 text-sm text-white placeholder-[#8B96C4]"
          />
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              onClick={() => setShowAddReq(false)}
              className="rounded-full border border-white/25 px-4 py-2 text-xs text-white cursor-pointer"
            >
              Cancel
            </button>
            <button type="submit" className="glossy-cta rounded-full px-5 py-2 text-xs font-semibold cursor-pointer">
              Save item
            </button>
          </div>
        </form>
      )}

      {/* Side-by-side Interactive Source Highlight Pane & Requirement Cards */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-2.5">
          {audit.clientReply && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActiveSourceTab('request')}
                className={`rounded-full px-3.5 py-1 text-xs font-medium cursor-pointer ${
                  activeSourceTab === 'request'
                    ? 'bg-white/18 text-white border border-white/35'
                    : 'text-[#C2CBEA] border border-white/12 hover:text-white'
                }`}
              >
                Original request
              </button>
              <button
                type="button"
                onClick={() => setActiveSourceTab('reply')}
                className={`rounded-full px-3.5 py-1 text-xs font-medium cursor-pointer ${
                  activeSourceTab === 'reply'
                    ? 'bg-[#34D399]/20 text-[#5EEAD4] border border-[#34D399]/45'
                    : 'text-[#C2CBEA] border border-white/12 hover:text-white'
                }`}
              >
                Client reply
              </button>
            </div>
          )}

          <SourceHighlightPane
            sourceLabel={
              activeSourceTab === 'reply' && audit.clientReply
                ? 'Latest client reply — click any phrase to inspect'
                : 'Read-only original request — click any phrase to inspect'
            }
            rawText={activeSourceTab === 'reply' && audit.clientReply ? audit.clientReply : audit.rawRequest}
            items={sourcePaneItems}
            selectedItemId={expandedId}
            onSelectItem={(id) => setExpandedId(id)}
          />
        </div>

        <div className="lg:col-span-7 space-y-3">
          {filteredReqs.length === 0 ? (
            <div className="ppt-glass-card rounded-2xl p-10 text-center">
              <p className="text-sm text-[#C2CBEA]">No requirements match your current filter.</p>
            </div>
          ) : (
            filteredReqs.map((req) => {
              const isOpen = expandedId === req.id;
              return (
                <div
                  key={req.id}
                  className={`ppt-glass-card rounded-2xl overflow-hidden transition-colors ${
                    isOpen ? 'border-[#5CEEFF]/45' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectRequirement(isOpen ? '' : req.id)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-white/[0.04] transition-colors cursor-pointer"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#9AA6D3]">
                        <span className="font-medium text-[#DCE3FF]">{req.category}</span>
                        <span aria-hidden="true" className="text-white/25">·</span>
                        <SourceProvenanceLabel source={req.sourceTag} />
                        {req.manuallyOverridden && (
                          <span className="text-[#A5B4FC]">· Overridden (was {req.originalStatus})</span>
                        )}
                        {req.manuallyAdded && <span className="text-[#5CEEFF]">· Manual</span>}
                      </div>
                      <p className="mt-1.5 text-sm font-semibold text-white">{req.title}</p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <StatusLabel status={req.status} />
                      {isOpen ? (
                        <ChevronUp className="h-4 w-4 text-[#9AA6D3]" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-[#9AA6D3]" />
                      )}
                    </div>
                  </button>

                  {isOpen && (
                    <div className="border-t border-white/12 px-5 py-4 space-y-3.5 text-sm">
                      <div>
                        <p className="text-xs font-medium text-[#9AA6D3]">Explanation</p>
                        <p className="mt-1 text-sm leading-relaxed text-[#E9EEFF]">{req.explanation}</p>
                      </div>

                      <div>
                        <p className="text-xs font-medium text-[#9AA6D3]">
                          Source quote{' '}
                          {req.sourceQuote && (
                            <span className={req.quoteVerified ? 'text-[#5EEAD4]' : 'text-[#FCD34D]'}>
                              ({req.quoteVerified ? 'Verified verbatim' : 'Not matched verbatim'})
                            </span>
                          )}
                        </p>
                        <p className="mt-1 font-mono text-xs text-[#DCE3FF]">
                          {req.sourceQuote ? `“${req.sourceQuote}”` : 'No quote present in source text.'}
                        </p>
                      </div>

                      {req.overrideNote && (
                        <p className="text-xs text-[#A5B4FC]">Override note: {req.overrideNote}</p>
                      )}

                      <div className="border-t border-white/10 pt-3 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs text-[#9AA6D3]">Change classification:</span>
                        <div className="flex flex-wrap gap-1.5">
                          {[AuditStatus.Confirmed, AuditStatus.Unclear, AuditStatus.Missing]
                            .filter((s) => s !== req.status)
                            .map((nextStatus) => (
                              <button
                                key={nextStatus}
                                type="button"
                                onClick={() => {
                                  setOverrideTarget({ req, nextStatus });
                                  setOverrideReason('');
                                }}
                                className="rounded-full border border-white/25 bg-white/[0.06] px-3 py-1 text-xs font-medium text-white hover:border-[#5CEEFF] cursor-pointer"
                              >
                                Mark {nextStatus}
                              </button>
                            ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Top 5 Prioritised Clarification Questions */}
      <section className="border-t border-white/15 pt-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-white">Top clarification questions</h2>
            <p className="text-xs text-[#9AA6D3] mt-0.5">
              At most 5 highest-impact questions ranked by the audit. Edit and send them to your client.
            </p>
          </div>
          {audit.questions.length > 0 && (
            <button
              type="button"
              onClick={handleCopyAllQuestions}
              className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/[0.08] px-4 py-2 text-xs font-semibold text-white hover:bg-white/[0.16] cursor-pointer"
            >
              {copiedAllQ ? <Check className="h-3.5 w-3.5 text-[#5EEAD4]" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedAllQ ? 'Copied all' : 'Copy all questions'}</span>
            </button>
          )}
        </div>

        {audit.questions.length === 0 ? (
          <div className="ppt-glass-card rounded-2xl p-8 text-center">
            <p className="text-sm text-[#C2CBEA]">No open clarification questions remaining.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {audit.questions.map((q, idx) => (
              <div key={q.id} className="ppt-glass-card rounded-2xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-[#C2CBEA]">
                    <span className="font-mono tabular-nums text-[#5CEEFF] mr-1.5">0{idx + 1}</span>
                    {q.category} ·{' '}
                    <span className={q.impact === 'High' ? 'text-[#FCD34D]' : 'text-[#C2CBEA]'}>
                      {q.impact}
                    </span>
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyOneQuestion(q)}
                      className="inline-flex items-center gap-1 text-xs text-[#5CEEFF] hover:underline cursor-pointer"
                    >
                      {copiedQuestionId === q.id ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      <span>Copy</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteQuestion(q.id)}
                      aria-label="Delete question"
                      className="text-[#9AA6D3] hover:text-[#FCA5A5] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <textarea
                  rows={2}
                  aria-label={`Edit question ${idx + 1}`}
                  value={q.question}
                  onChange={(e) => handleUpdateQuestion(q.id, { question: e.target.value })}
                  className="w-full rounded-xl border border-white/15 bg-[#070426]/80 px-3 py-2 text-sm text-white focus:border-[#5CEEFF]"
                />
                <p className="text-xs text-[#9AA6D3]">{q.rationale}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Delta-Aware Client Reply & Re-audit Loop */}
      <section ref={replySectionRef} className="border-t border-white/15 pt-8">
        <form
          onSubmit={handleReauditWithReply}
          className="ppt-glass-card rounded-2xl p-6 sm:p-7 space-y-5 border border-[#5CEEFF]/25"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <MessageSquareReply className="h-4 w-4 text-[#5CEEFF]" aria-hidden="true" />
                <h2>Paste client reply &amp; re-audit</h2>
              </div>
              <p className="mt-1 text-xs text-[#C2CBEA]">
                When the client answers your questions, paste their reply here. The server re-verifies every quote, overrides the original request where the reply differs, and shows exactly what changed.
              </p>
            </div>
            <button
              type="button"
              disabled={isReauditing}
              onClick={() => {
                setReplyDraft(findSampleReplyForRequest(audit.rawRequest));
                setReplyError(null);
              }}
              className="rounded-full border border-white/25 bg-white/[0.06] px-3.5 py-1.5 text-xs font-medium text-[#5CEEFF] hover:border-[#5CEEFF] cursor-pointer disabled:opacity-50"
            >
              Load sample reply
            </button>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="client-reply-input" className="text-xs font-medium text-[#E2E8FF]">
                Client’s follow-up reply
              </label>
              <span
                className={`font-mono text-xs tabular-nums ${
                  replyDraft.length > MAX_REPLY_CHARS ? 'text-[#FCA5A5]' : 'text-[#9AA6D3]'
                }`}
              >
                {replyDraft.length.toLocaleString()} / {MAX_REPLY_CHARS.toLocaleString()} chars
              </span>
            </div>
            <textarea
              id="client-reply-input"
              rows={5}
              disabled={isReauditing}
              value={replyDraft}
              onChange={(e) => {
                setReplyDraft(e.target.value);
                if (replyError) setReplyError(null);
              }}
              placeholder="Paste the client's email or chat response answering your clarification questions..."
              className="mt-2 w-full rounded-xl border border-white/20 bg-[#070426]/80 p-4 text-sm leading-relaxed text-white placeholder-[#8B96C4] focus:border-[#5CEEFF] disabled:opacity-60"
            />
          </div>

          {replyError && (
            <div
              role="alert"
              className="rounded-xl border border-[#F87171]/40 bg-[#EF4444]/15 px-4 py-3 text-xs text-[#FECACA]"
            >
              {replyError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-xs text-[#9AA6D3]">
              Re-auditing preserves your original client request and tracks changes. Avoid pasting sensitive client data.
            </span>
            <button
              type="submit"
              disabled={isReauditing || replyDraft.length > MAX_REPLY_CHARS}
              className="glossy-cta inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold disabled:opacity-60 cursor-pointer"
            >
              {isReauditing ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>Re-auditing...</span>
                </>
              ) : (
                <>
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Re-audit with Client Reply</span>
                </>
              )}
            </button>
          </div>
        </form>
        <p className="mt-3 text-xs leading-relaxed text-[#B8C4EE]">
          Limitation: A verbatim quote confirms the client wrote those words, not that every nuance was interpreted correctly. Always review requirements and questions before sending them.
        </p>
      </section>

      {/* Bottom workflow step bar to dedicated Project Brief & Deliverables pages */}
      <div className="ppt-glass-card-strong rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-white">Ready to shape the final document?</p>
          <p className="text-xs text-[#DCE3FF] mt-0.5">
            Move to the dedicated Project Brief editor or track completion in the 7-category Deliverables checklist.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onNavigate(`/brief/${audit.id}`)}
            className="glossy-cta inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>View / Edit Project Brief</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate(`/deliverables/${audit.id}`)}
            className="rounded-full border border-white/35 bg-white/[0.08] px-4 py-2.5 text-xs font-medium text-white hover:bg-white/[0.16] cursor-pointer"
          >
            Open Deliverables
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(overrideTarget)}
        title={`Change classification to ${overrideTarget?.nextStatus ?? ''}?`}
        description="The original extracted classification and verbatim source quote remain preserved for audit transparency."
        confirmLabel="Confirm change"
        onConfirm={handleConfirmOverride}
        onCancel={() => {
          setOverrideTarget(null);
          setOverrideReason('');
        }}
      >
        <div>
          <label htmlFor="override-reason" className="block text-xs font-medium text-[#E2E8FF]">
            Note explaining this change (optional)
          </label>
          <input
            id="override-reason"
            type="text"
            value={overrideReason}
            onChange={(e) => setOverrideReason(e.target.value)}
            placeholder="e.g. Confirmed verbally on client call"
            className="mt-1.5 w-full rounded-xl border border-white/25 bg-[#070426]/80 px-3.5 py-2 text-sm text-white placeholder-[#8B96C4]"
          />
        </div>
      </ConfirmDialog>
    </div>
  );
}
