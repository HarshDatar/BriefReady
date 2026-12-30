import {
  ActivityEntry,
  AuditApiResponse,
  AuditRecord,
  AuditRequirement,
  BackendCategory,
  BackendItem,
  BackendSource,
  BriefSection,
  ClarificationQuestionItem,
  DeliverableItem,
  RequirementCategoryLabel,
} from '../types/app';
import { AuditStatus } from '../types/brief';
import { verifyQuoteSpan } from '../lib/briefEngine';

const AUDITS_KEY = 'briefready_audits_v2';
const ACTIVITY_KEY = 'briefready_activity_v2';

export const CORE_CHECKLIST_CATEGORIES: {
  key: BackendCategory;
  label: RequirementCategoryLabel;
  shortLabel: string;
}[] = [
  { key: 'pages', label: 'Pages', shortLabel: 'Pages' },
  { key: 'features', label: 'Features', shortLabel: 'Features' },
  { key: 'content', label: 'Content', shortLabel: 'Content' },
  { key: 'deadline', label: 'Deadline', shortLabel: 'Deadline' },
  { key: 'definition_of_done', label: 'Definition of Done', shortLabel: 'Done Criteria' },
  { key: 'responsibilities', label: 'Responsibilities', shortLabel: 'Ownership' },
  { key: 'budget', label: 'Budget', shortLabel: 'Budget' },
];

export function mapCategoryLabel(category: BackendCategory): RequirementCategoryLabel {
  switch (category) {
    case 'pages':
      return 'Pages';
    case 'features':
      return 'Features';
    case 'content':
      return 'Content';
    case 'deadline':
      return 'Deadline';
    case 'definition_of_done':
      return 'Definition of Done';
    case 'responsibilities':
      return 'Responsibilities';
    case 'budget':
      return 'Budget';
    case 'constraints':
      return 'Constraints';
  }
}

export function mapBackendStatus(status: BackendItem['status']): AuditStatus {
  if (status === 'confirmed') return AuditStatus.Confirmed;
  if (status === 'unclear') return AuditStatus.Unclear;
  return AuditStatus.Missing;
}

export function mapStatusToBackend(status: AuditStatus): BackendItem['status'] {
  if (status === AuditStatus.Confirmed) return 'confirmed';
  if (status === AuditStatus.Unclear) return 'unclear';
  return 'missing';
}

export function mapSourceLabel(source: BackendSource): string {
  if (source === 'client_reply') return 'Client reply';
  if (source === 'client_request') return 'Client request';
  return 'To be confirmed';
}

function buildExplanation(item: BackendItem): string {
  if (item.source === 'to_be_confirmed' || item.status === 'missing') {
    return `Not stated verbatim in the client request or reply. Marked "To be confirmed" so no assumption is treated as confirmed scope.`;
  }
  if (item.status === 'unclear') {
    const src = item.source === 'client_reply' ? 'client reply' : 'original client request';
    return `Quoted from the ${src}, but wording is vague, ambiguous, or missing specific verifiable detail (or an invented figure/date was automatically downgraded).`;
  }
  const src = item.source === 'client_reply' ? 'client reply' : 'original client request';
  return `Explicitly stated and verified verbatim against the ${src}.`;
}

function convertBackendItemsToRequirements(
  items: BackendItem[],
  rawRequest: string,
  clientReply = ''
): AuditRequirement[] {
  return items.map((item, idx) => {
    const status = mapBackendStatus(item.status);
    const quote = item.quote ?? undefined;
    const verified = quote
      ? verifyQuoteSpan(item.source === 'client_reply' ? clientReply : rawRequest, quote).verified ||
        verifyQuoteSpan(rawRequest, quote).verified ||
        (clientReply ? verifyQuoteSpan(clientReply, quote).verified : false)
      : false;

    return {
      id: `req_${item.category}_${idx}_${Date.now()}`,
      category: mapCategoryLabel(item.category),
      rawCategory: item.category,
      title: item.text,
      status,
      originalStatus: status,
      sourceTag: item.source,
      sourceQuote: quote,
      quoteVerified: verified,
      explanation: buildExplanation(item),
    };
  });
}

function convertQuestions(questions: string[]): ClarificationQuestionItem[] {
  return questions.slice(0, 5).map((q, idx) => ({
    id: `q_${idx}_${Date.now()}`,
    category: idx < 2 ? 'High impact' : 'Scope detail',
    question: q,
    rationale:
      idx === 0
        ? 'Highest-impact open decision returned by the grounded audit.'
        : 'Resolving this prevents rework or misaligned expectations before build begins.',
    impact: idx < 2 ? 'High' : 'Medium',
    status: 'Open',
  }));
}

function buildDeliverablesFromRequirements(
  requirements: AuditRequirement[],
  existing?: DeliverableItem[]
): DeliverableItem[] {
  const previousChecked = new Map<string, boolean>();
  (existing ?? []).forEach((d) => previousChecked.set(d.category.toLowerCase(), d.checked));

  const deliverables: DeliverableItem[] = CORE_CHECKLIST_CATEGORIES.map(({ key, label }) => {
    const matching = requirements.filter((r) => r.rawCategory === key);
    const best =
      matching.find((r) => r.status === AuditStatus.Confirmed) ??
      matching.find((r) => r.status === AuditStatus.Unclear) ??
      matching[0];

    const title =
      best && best.status === AuditStatus.Confirmed
        ? `Deliver ${label}: ${best.title}`
        : best && best.status === AuditStatus.Unclear
          ? `Clarify ${label}: ${best.title}`
          : `Confirm ${label} with client (To be confirmed)`;

    return {
      id: `del_${key}`,
      title: title.length > 96 ? `${title.slice(0, 93)}...` : title,
      category: label,
      checked: previousChecked.get(label.toLowerCase()) ?? false,
      sourceNote: best ? mapSourceLabel(best.sourceTag) : 'To be confirmed',
    };
  });

  // Preserve custom user-added deliverables across re-audits
  const coreSet = new Set(CORE_CHECKLIST_CATEGORIES.map((c) => c.label.toLowerCase()));
  (existing ?? []).forEach((d) => {
    if (!coreSet.has(d.category.toLowerCase())) {
      deliverables.push(d);
    }
  });

  return deliverables;
}

export function buildBriefSectionsFromAudit(
  projectName: string,
  rawRequest: string,
  requirements: AuditRequirement[],
  questions: ClarificationQuestionItem[],
  deliverables: DeliverableItem[],
  clientReply?: string,
  changes?: string[]
): BriefSection[] {
  const confirmed = requirements.filter((r) => r.status === AuditStatus.Confirmed);
  const unclear = requirements.filter((r) => r.status === AuditStatus.Unclear);
  const missing = requirements.filter((r) => r.status === AuditStatus.Missing);

  const overviewSnippet =
    rawRequest.trim().length > 260 ? `${rawRequest.trim().slice(0, 257)}...` : rawRequest.trim();

  const sections: BriefSection[] = [
    {
      id: 'sec_overview',
      title: 'Project Overview',
      provenance: 'Client-quoted',
      content: `${projectName}\n\nClient request: "${overviewSnippet}"${
        clientReply?.trim()
          ? `\n\nLatest client reply received:\n"${clientReply.trim().slice(0, 320)}${
              clientReply.trim().length > 320 ? '...' : ''
            }"`
          : ''
      }`,
    },
    ...(changes && changes.length > 0
      ? [
          {
            id: 'sec_changes',
            title: 'Changes After Client Reply',
            provenance: 'Client-quoted' as const,
            content: changes.map((c) => `• ${c}`).join('\n'),
          },
        ]
      : []),
    {
      id: 'sec_confirmed',
      title: 'Confirmed Requirements',
      provenance: confirmed.length > 0 ? 'Client-quoted' : 'To be confirmed',
      content:
        confirmed.length > 0
          ? confirmed
              .map(
                (r) =>
                  `• [${r.category} · ${mapSourceLabel(r.sourceTag)}] ${r.title}${
                    r.sourceQuote ? ` — Quote: "${r.sourceQuote}"` : ''
                  }`
              )
              .join('\n')
          : 'No requirements are currently confirmed with verbatim evidence.',
    },
    {
      id: 'sec_unclear',
      title: 'Unclear Requirements',
      provenance: unclear.length > 0 ? 'Client-quoted' : 'To be confirmed',
      unconfirmedLabel: true,
      content:
        unclear.length > 0
          ? unclear
              .map(
                (r) =>
                  `• [${r.category} · ${mapSourceLabel(r.sourceTag)}] ${r.title}${
                    r.sourceQuote ? ` — Quote: "${r.sourceQuote}"` : ''
                  }`
              )
              .join('\n')
          : 'No vague or ambiguous items flagged.',
    },
    {
      id: 'sec_missing',
      title: 'Missing Information (To be confirmed)',
      provenance: 'To be confirmed',
      unconfirmedLabel: true,
      content:
        missing.length > 0
          ? missing.map((r) => `• [${r.category} · To be confirmed] ${r.title}`).join('\n')
          : 'All 7 core checklist categories have client-provided details.',
    },
    {
      id: 'sec_deliverables',
      title: '7-Category Deliverables Checklist',
      provenance: confirmed.length > 0 ? 'Client-quoted' : 'To be confirmed',
      content: deliverables
        .map((d) => `• [${d.checked ? 'Done' : 'Open'}] ${d.category}: ${d.title} (${d.sourceNote ?? 'To be confirmed'})`)
        .join('\n'),
    },
    {
      id: 'sec_assumptions',
      title: 'Assumptions (Unconfirmed)',
      provenance: 'To be confirmed',
      unconfirmedLabel: true,
      content:
        'Items not explicitly quoted from the client request or reply are NEVER presented as confirmed. Copy ownership, hosting, QA sign-off, and post-launch maintenance remain To be confirmed until written confirmation is received.',
    },
    {
      id: 'sec_questions',
      title: 'Top Prioritised Client Questions',
      provenance: 'To be confirmed',
      unconfirmedLabel: true,
      content:
        questions.length > 0
          ? questions.map((q, idx) => `${idx + 1}. ${q.question}`).join('\n')
          : 'No open clarification questions remaining.',
    },
  ];

  return sections;
}

export function buildAuditRecordFromResponse(
  projectName: string,
  rawRequest: string,
  response: AuditApiResponse,
  auditedVia: 'api' | 'sample' = 'api'
): AuditRecord {
  const cleanRequest = rawRequest.trim();
  const cleanName =
    projectName.trim() ||
    cleanRequest.split(/[.!?\n]/)[0]?.trim().slice(0, 48) ||
    'Untitled Client Request';

  const requirements = convertBackendItemsToRequirements(response.items, cleanRequest);
  const questions = convertQuestions(response.questions);
  const deliverables = buildDeliverablesFromRequirements(requirements);
  const now = new Date().toISOString();

  return {
    id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    projectName: cleanName,
    rawRequest: cleanRequest,
    backendItems: response.items,
    changes: response.changes ?? [],
    auditedVia,
    createdAt: now,
    updatedAt: now,
    status: questions.length > 0 ? 'In Review' : 'Ready',
    requirements,
    questions,
    briefSections: buildBriefSectionsFromAudit(
      cleanName,
      cleanRequest,
      requirements,
      questions,
      deliverables
    ),
    deliverables,
  };
}

export function updateAuditRecordFromReply(
  existing: AuditRecord,
  clientReply: string,
  response: AuditApiResponse
): AuditRecord {
  const cleanReply = clientReply.trim();
  const requirements = convertBackendItemsToRequirements(
    response.items,
    existing.rawRequest,
    cleanReply
  );
  const questions = convertQuestions(response.questions);
  const deliverables = buildDeliverablesFromRequirements(requirements, existing.deliverables);
  const now = new Date().toISOString();

  const missingCount = requirements.filter((r) => r.status === AuditStatus.Missing).length;
  const unclearCount = requirements.filter((r) => r.status === AuditStatus.Unclear).length;

  return {
    ...existing,
    clientReply: cleanReply,
    changes: response.changes,
    backendItems: response.items,
    auditedVia: 'api',
    updatedAt: now,
    status: missingCount === 0 && unclearCount === 0 ? 'Ready' : 'In Review',
    requirements,
    questions,
    deliverables,
    briefSections: buildBriefSectionsFromAudit(
      existing.projectName,
      existing.rawRequest,
      requirements,
      questions,
      deliverables,
      cleanReply,
      response.changes
    ),
  };
}

export async function runBackendAudit(params: {
  request: string;
  reply?: string;
  previousItems?: BackendItem[];
}): Promise<AuditApiResponse> {
  const payload: {
    request: string;
    reply?: string;
    previousItems?: Array<{
      category: BackendCategory;
      text: string;
      status: 'confirmed' | 'unclear' | 'missing';
      quote: string | null;
    }>;
  } = {
    request: params.request.trim(),
  };

  if (params.reply && params.reply.trim().length > 0) {
    payload.reply = params.reply.trim();
  }

  if (params.previousItems && params.previousItems.length > 0) {
    payload.previousItems = params.previousItems.map((item) => ({
      category: item.category,
      text: item.text,
      status: item.status,
      quote: item.quote,
    }));
  }

  let res: Response;
  try {
    res = await fetch('/api/audit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error('Could not reach the audit API. Check your connection and try again.');
  }

  const rawText = await res.text().catch(() => '');
  let data: (AuditApiResponse & { error?: string }) | { error?: string } | null = null;
  if (rawText) {
    try {
      data = JSON.parse(rawText) as (AuditApiResponse & { error?: string }) | { error?: string };
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    if (data && 'error' in data && data.error) {
      throw new Error(data.error);
    }
    if (res.status === 404 || res.status === 405) {
      throw new Error(
        `Audit API returned HTTP ${res.status}. The /api/audit route is not deployed on this host yet—sync your latest repo changes and redeploy.`
      );
    }
    if (res.status === 504) {
      throw new Error('Audit API timed out (HTTP 504). Please try again in a moment.');
    }
    if (res.status >= 500) {
      throw new Error(
        `Audit API returned HTTP ${res.status}. Check your GEMINI_API_KEY environment variable and server logs, then try again.`
      );
    }
    throw new Error(`Audit API returned HTTP ${res.status}. Please try again.`);
  }

  if (!data || !('items' in data) || !Array.isArray(data.items)) {
    throw new Error('Received an unexpected response from the audit server.');
  }

  return {
    items: data.items,
    questions: Array.isArray(data.questions) ? data.questions.slice(0, 5) : [],
    changes: Array.isArray(data.changes) ? data.changes : [],
  };
}

export async function fetchApiHealth(): Promise<{ ok: boolean; aiConfigured: boolean }> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) return { ok: false, aiConfigured: false };
    return (await res.json()) as { ok: boolean; aiConfigured: boolean };
  } catch {
    return { ok: false, aiConfigured: false };
  }
}

export const SAMPLE_REQUESTS = [
  {
    label: 'Pitch example',
    name: 'Modern Website Quickly',
    text: 'Build a modern website quickly',
    sampleReply:
      'We need 5 pages: Home, Services, About, Portfolio, and Contact. The contact form should email leads to our sales team. We will supply all written copy and photos by April 10. Target launch is April 24. Budget is $3,000 fixed. Done means all 5 pages live on our domain and approved by our founder.',
  },
  {
    label: 'Vague consulting site',
    name: 'Northpeak Advisory Site',
    text: 'Hi! We need to build a modern website quickly for our small consulting firm. It should look super clean, work nicely on mobile, and have a nice contact form so leads can reach us. Maybe add some smooth animations and a spot for client testimonials later. Let me know if you can start right away!',
    sampleReply:
      'Good questions! Launch with 4 pages: Home, Services, Case Studies, and Contact. Keep animations subtle and save testimonials for phase 2. Our team will write the copy and provide headshots. Deadline is June 15, budget ceiling is $4,500, and our marketing lead owns final sign-off once the mobile contact form is tested live.',
  },
  {
    label: 'Studio redesign email',
    name: 'Harborline Architecture',
    text: 'We want to redesign our Harborline Architecture site with 6 pages: Home, Projects, Studio, Team, Journal, and Contact. Target budget is around $6,500. Mobile responsive design is required. We love a minimal editorial feel and need a CMS for project photos. We will provide all high-res photography and copy. Hoping to wrap by September 18. Done means all 6 pages live on our domain and signed off by our partner.',
    sampleReply:
      'We want Sanity CMS for project photos and Journal entries. Reference sites are minimalist architectural portfolios with generous whitespace. Copy and photography are ready in Google Drive now. Launch date September 18 is firm for our press release.',
  },
  {
    label: 'Scope contradiction DM',
    name: 'Solace Portal & Landing',
    text: 'Looking for a super simple one-page landing site live by Friday. Budget is fixed at $800 max. Just a headline, pricing table, and Stripe checkout. Also clients need a separate login portal where they can track orders and download invoices. No copy is ready yet—can you write it from our old Instagram?',
    sampleReply:
      'To keep within the $800 budget and Friday deadline, let us drop the login portal for v1 and just ship the one-page landing site with Stripe Payment Links. I will send final headline and pricing copy tonight. Done means checkout works end-to-end on our domain.',
  },
];

export const DEFAULT_SAMPLE_REPLY =
  'We need 5 pages: Home, About, Services, Work, and Contact with a working contact form. Our team will provide the final copy and brand assets. Target launch is May 15 with a $4,000 fixed budget. Done means all 5 pages are live on our domain and signed off by our founder.';

export function findSampleReplyForRequest(rawRequest: string): string {
  const norm = rawRequest.trim().toLowerCase();
  const match = SAMPLE_REQUESTS.find((s) => s.text.trim().toLowerCase() === norm);
  return match?.sampleReply ?? DEFAULT_SAMPLE_REPLY;
}

function seedDefaultAudits(): AuditRecord[] {
  const first = buildAuditRecordFromResponse(
    'Northpeak Consulting Website',
    SAMPLE_REQUESTS[1].text,
    {
      items: [
        { category: 'pages', text: 'pages: To be confirmed', status: 'missing', quote: null, source: 'to_be_confirmed' },
        { category: 'features', text: 'Contact form for leads; optional animations & testimonials', status: 'unclear', quote: 'have a nice contact form so leads can reach us', source: 'client_request' },
        { category: 'content', text: 'content: To be confirmed', status: 'missing', quote: null, source: 'to_be_confirmed' },
        { category: 'deadline', text: 'Vague timeline ("quickly", "right away")', status: 'unclear', quote: 'start right away', source: 'client_request' },
        { category: 'definition_of_done', text: 'definition of done: To be confirmed', status: 'missing', quote: null, source: 'to_be_confirmed' },
        { category: 'responsibilities', text: 'responsibilities: To be confirmed', status: 'missing', quote: null, source: 'to_be_confirmed' },
        { category: 'budget', text: 'budget: To be confirmed', status: 'missing', quote: null, source: 'to_be_confirmed' },
        { category: 'constraints', text: 'Mobile responsive layout required', status: 'confirmed', quote: 'work nicely on mobile', source: 'client_request' },
        { category: 'constraints', text: 'Subjective visual style ("modern", "super clean")', status: 'unclear', quote: 'modern website quickly', source: 'client_request' },
      ],
      questions: [
        'Which exact pages do you need at launch (for example Home, Services, About, Contact)?',
        'What is your target calendar launch date and budget ceiling?',
        'Will your team provide written copy, logo files, and imagery?',
        'Are smooth animations and client testimonials required for v1 or deferred?',
        'What criteria must be met before you consider the project complete and approved?',
      ],
      changes: [],
    },
    'sample'
  );
  first.id = 'aud_seed_northpeak';
  first.createdAt = '2026-12-18T11:20:00.000Z';
  first.updatedAt = '2026-12-20T15:40:00.000Z';
  first.status = 'In Review';

  const second = buildAuditRecordFromResponse(
    'Harborline Architecture Redesign',
    SAMPLE_REQUESTS[2].text,
    {
      items: [
        { category: 'pages', text: '6 pages: Home, Projects, Studio, Team, Journal, Contact', status: 'confirmed', quote: '6 pages: Home, Projects, Studio, Team, Journal, and Contact', source: 'client_request' },
        { category: 'features', text: 'CMS for project photos', status: 'unclear', quote: 'need a CMS for project photos', source: 'client_request' },
        { category: 'content', text: 'Client supplies photography and copy', status: 'confirmed', quote: 'We will provide all high-res photography and copy', source: 'client_request' },
        { category: 'deadline', text: 'Target launch by September 18', status: 'confirmed', quote: 'wrap by September 18', source: 'client_request' },
        { category: 'definition_of_done', text: 'All 6 pages live on domain and signed off by partner', status: 'confirmed', quote: 'all 6 pages live on our domain and signed off by our partner', source: 'client_request' },
        { category: 'responsibilities', text: 'Client delivers photos and copy; partner signs off', status: 'confirmed', quote: 'signed off by our partner', source: 'client_request' },
        { category: 'budget', text: 'Target budget around $6,500', status: 'confirmed', quote: 'Target budget is around $6,500', source: 'client_request' },
        { category: 'constraints', text: 'Mobile responsive design required', status: 'confirmed', quote: 'Mobile responsive design is required', source: 'client_request' },
      ],
      questions: [
        'Which CMS platform do you prefer for managing project photos (e.g. Sanity, Contentful, or Strapi)?',
        'Can you share 2–3 reference sites that reflect your minimal editorial feel?',
      ],
      changes: [],
    },
    'sample'
  );
  second.id = 'aud_seed_harborline';
  second.createdAt = '2026-12-10T09:15:00.000Z';
  second.updatedAt = '2026-12-14T18:05:00.000Z';
  second.status = 'Ready';
  if (second.deliverables[0]) second.deliverables[0].checked = true;
  if (second.deliverables[2]) second.deliverables[2].checked = true;

  return [first, second];
}

function seedActivity(): ActivityEntry[] {
  return [
    {
      id: 'act_1',
      auditId: 'aud_seed_northpeak',
      action: 'Sample audit ready to test reply loop',
      projectTitle: 'Northpeak Consulting Website',
      timestamp: '2026-12-20T15:40:00.000Z',
    },
    {
      id: 'act_2',
      auditId: 'aud_seed_harborline',
      action: 'Marked 2 checklist items complete',
      projectTitle: 'Harborline Architecture Redesign',
      timestamp: '2026-12-14T18:05:00.000Z',
    },
  ];
}

export function loadAudits(): AuditRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(AUDITS_KEY);
    if (!raw) {
      const seeded = seedDefaultAudits();
      window.localStorage.setItem(AUDITS_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw) as AuditRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return seedDefaultAudits();
  }
}

export function saveAudits(audits: AuditRecord[]): void {
  try {
    window.localStorage.setItem(AUDITS_KEY, JSON.stringify(audits));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadActivity(): ActivityEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(ACTIVITY_KEY);
    if (!raw) {
      const seeded = seedActivity();
      window.localStorage.setItem(ACTIVITY_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw) as ActivityEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return seedActivity();
  }
}

export function saveActivity(entries: ActivityEntry[]): void {
  try {
    window.localStorage.setItem(ACTIVITY_KEY, JSON.stringify(entries.slice(0, 20)));
  } catch {
    // Ignore quota errors
  }
}

export function clearAllDemoData(): { audits: AuditRecord[]; activity: ActivityEntry[] } {
  const freshAudits: AuditRecord[] = [];
  const freshActivity: ActivityEntry[] = [];
  saveAudits(freshAudits);
  saveActivity(freshActivity);
  return { audits: freshAudits, activity: freshActivity };
}
