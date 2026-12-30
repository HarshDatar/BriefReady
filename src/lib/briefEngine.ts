import {
  AuditItem,
  AuditStatus,
  BriefLine,
  ChecklistEntry,
  ChecklistKey,
  ClientQuestion,
  DeltaChange,
  ItemCategory,
  ProjectPreset,
  ProvenanceTag,
  SpanVerification,
  WorkspaceState,
} from '../types/brief';

/**
 * Deterministic span-verifier (Slide 4 & Slide 6):
 * Checks whether every Confirmed or Unclear quote genuinely appears in the source text.
 */
export function verifyQuoteSpan(sourceText: string, quote?: string): SpanVerification {
  if (!quote || !quote.trim()) {
    return {
      verified: false,
      start: -1,
      end: -1,
      exactMatch: null,
      note: 'No quote attached to this item.',
    };
  }

  const trimmedQuote = quote.trim();
  const exactIdx = sourceText.indexOf(trimmedQuote);
  if (exactIdx !== -1) {
    return {
      verified: true,
      start: exactIdx,
      end: exactIdx + trimmedQuote.length,
      exactMatch: sourceText.slice(exactIdx, exactIdx + trimmedQuote.length),
      note: `Verified exact span [${exactIdx}–${exactIdx + trimmedQuote.length}]`,
    };
  }

  // Case-insensitive fallback check
  const lowerSource = sourceText.toLowerCase();
  const lowerQuote = trimmedQuote.toLowerCase();
  const ciIdx = lowerSource.indexOf(lowerQuote);
  if (ciIdx !== -1) {
    return {
      verified: true,
      start: ciIdx,
      end: ciIdx + trimmedQuote.length,
      exactMatch: sourceText.slice(ciIdx, ciIdx + trimmedQuote.length),
      note: `Verified case-insensitive span [${ciIdx}–${ciIdx + trimmedQuote.length}]`,
    };
  }

  return {
    verified: false,
    start: -1,
    end: -1,
    exactMatch: null,
    note: 'Quote could not be matched verbatim in the source text.',
  };
}

function findPhraseMatch(source: string, patterns: RegExp[]): string | undefined {
  for (const regex of patterns) {
    const match = source.match(regex);
    if (match && match[0]) {
      return match[0].trim();
    }
  }
  return undefined;
}

/**
 * Client-side deterministic analyzer so visitors can paste ANY English client request
 * in the frontend preview and receive a genuine span-verified audit, editable brief,
 * 7-point checklist, and top 5 prioritised questions.
 */
export function analyzeCustomRequest(rawText: string): WorkspaceState {
  const text = rawText.trim();
  const items: AuditItem[] = [];

  const pageQuote = findPhraseMatch(text, [
    /\b\d+\s*(?:-|\s)?pages?\b[^.,;\n]*/i,
    /\bone[- ]page\b[^.,;\n]*/i,
    /\blanding page\b[^.,;\n]*/i,
    /\bsite\s+with\b[^.,;\n]*/i,
  ]);

  const featureQuote = findPhraseMatch(text, [
    /\b(?:contact form|booking|checkout|login|portal|blog|cms|dashboard|store|e-commerce|shop|search)[^.,;\n]*/i,
  ]);

  const vagueQuote = findPhraseMatch(text, [
    /\b(?:modern|clean|minimal|sleek|nice|cool|professional|stunning|fresh)\b[^.,;\n]*/i,
  ]);

  const urgencyQuote = findPhraseMatch(text, [
    /\b(?:asap|quickly|soon|right away|urgent|this week|next week|by\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december|\w+\s+\d{1,2}))\b[^.,;\n]*/i,
  ]);

  const dateSpecificQuote = findPhraseMatch(text, [
    /\b(?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2}(?:st|nd|rd|th)?\b/i,
    /\b\d{4}-\d{2}-\d{2}\b/,
    /\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/,
  ]);

  const budgetQuote = findPhraseMatch(text, [
    /\$[\d,]+(?:\s*(?:max|fixed|budget|k))?/i,
    /€[\d,]+/i,
    /£[\d,]+/i,
    /\bbudget\s+(?:is|of|around)?\s*[\w$,\s]{1,22}/i,
  ]);

  const contentQuote = findPhraseMatch(text, [
    /\b(?:we will provide|i will provide|copy is ready|photos ready|no copy|brand assets|logo included|content ownership)\b[^.,;\n]*/i,
  ]);

  const doneQuote = findPhraseMatch(text, [
    /\b(?:done means|launch checklist|sign[- ]off|acceptance criteria|live on our domain|tested on)\b[^.,;\n]*/i,
  ]);

  const mobileQuote = findPhraseMatch(text, [/\b(?:mobile|responsive|iphone|tablet)\b[^.,;\n]*/i]);

  if (pageQuote) {
    items.push({
      id: 'cust-pages',
      category: ItemCategory.Deliverables,
      label: 'Requested page scope',
      detail: 'Extracted page count or landing-page deliverable from the request.',
      status: AuditStatus.Confirmed,
      quote: pageQuote,
    });
  } else {
    items.push({
      id: 'cust-pages',
      category: ItemCategory.Deliverables,
      label: 'Exact page count and sitemap',
      detail: 'No page count or named page list appeared in the pasted message.',
      status: AuditStatus.Missing,
    });
  }

  if (featureQuote) {
    items.push({
      id: 'cust-features',
      category: ItemCategory.Features,
      label: 'Core functional feature mentioned',
      detail: 'Requires confirming fields, edge cases, and whether third-party services are needed.',
      status: AuditStatus.Unclear,
      quote: featureQuote,
    });
  } else {
    items.push({
      id: 'cust-features',
      category: ItemCategory.Features,
      label: 'Required features and integrations',
      detail: 'No specific interactive functionality was stated.',
      status: AuditStatus.Missing,
    });
  }

  if (mobileQuote) {
    items.push({
      id: 'cust-mobile',
      category: ItemCategory.Constraints,
      label: 'Device / responsiveness expectation',
      detail: 'Client called out mobile or responsive support.',
      status: AuditStatus.Confirmed,
      quote: mobileQuote,
    });
  }

  if (vagueQuote) {
    items.push({
      id: 'cust-vague',
      category: ItemCategory.Constraints,
      label: 'Subjective visual term flagged',
      detail: 'Vague style adjective without reference sites or brand guide.',
      status: AuditStatus.Unclear,
      quote: vagueQuote,
      note: 'Ask for 2–3 reference URLs to avoid subjective mismatch.',
    });
  }

  if (dateSpecificQuote) {
    items.push({
      id: 'cust-deadline',
      category: ItemCategory.Dates,
      label: 'Calendar deadline',
      detail: 'A concrete calendar date was detected in the pasted text.',
      status: AuditStatus.Confirmed,
      quote: dateSpecificQuote,
    });
  } else if (urgencyQuote) {
    items.push({
      id: 'cust-deadline',
      category: ItemCategory.Dates,
      label: 'Vague timeline / urgency wording',
      detail: 'Urgency phrase detected without an exact calendar launch date.',
      status: AuditStatus.Unclear,
      quote: urgencyQuote,
      note: 'Convert informal urgency into an exact date and review window.',
    });
  } else {
    items.push({
      id: 'cust-deadline',
      category: ItemCategory.Dates,
      label: 'Target deadline',
      detail: 'No launch date, milestone, or urgency note found.',
      status: AuditStatus.Missing,
    });
  }

  if (contentQuote) {
    const isMissingCopy = /no copy/i.test(contentQuote);
    items.push({
      id: 'cust-content',
      category: ItemCategory.Responsibilities,
      label: isMissingCopy ? 'Content not yet ready' : 'Content ownership mentioned',
      detail: isMissingCopy
        ? 'Client notes copy is missing; clarify who drafts and approves it.'
        : 'Client mentions supplying content; confirm delivery date.',
      status: isMissingCopy ? AuditStatus.Unclear : AuditStatus.Confirmed,
      quote: contentQuote,
    });
  } else {
    items.push({
      id: 'cust-content',
      category: ItemCategory.Responsibilities,
      label: 'Content ownership (copy & media)',
      detail: 'Does not specify who provides final copy, logos, or imagery.',
      status: AuditStatus.Missing,
    });
  }

  if (budgetQuote) {
    items.push({
      id: 'cust-budget',
      category: ItemCategory.Constraints,
      label: 'Budget expectation',
      detail: 'Budget figure or range detected in the request.',
      status: AuditStatus.Confirmed,
      quote: budgetQuote,
    });
  } else {
    items.push({
      id: 'cust-budget',
      category: ItemCategory.Constraints,
      label: 'Budget range',
      detail: 'No budget ceiling or fee expectation stated.',
      status: AuditStatus.Missing,
    });
  }

  if (doneQuote) {
    items.push({
      id: 'cust-done',
      category: ItemCategory.Constraints,
      label: 'Definition of done',
      detail: 'Completion criteria referenced in the message.',
      status: AuditStatus.Confirmed,
      quote: doneQuote,
    });
  } else {
    items.push({
      id: 'cust-done',
      category: ItemCategory.Constraints,
      label: 'Definition of done',
      detail: 'No acceptance checklist, QA target, or sign-off owner specified.',
      status: AuditStatus.Missing,
    });
  }

  const checklist: ChecklistEntry[] = [
    {
      key: ChecklistKey.Pages,
      label: 'Pages',
      description: 'Exact page count and sitemap agreed before design begins.',
      status: pageQuote ? AuditStatus.Confirmed : AuditStatus.Missing,
      summary: pageQuote ? `Detected: "${pageQuote}".` : 'No page count or sitemap found.',
      quote: pageQuote,
    },
    {
      key: ChecklistKey.Features,
      label: 'Features',
      description: 'Required interactive functionality separated from phase 2 wishes.',
      status: featureQuote ? AuditStatus.Unclear : AuditStatus.Missing,
      summary: featureQuote ? `Needs detail on: "${featureQuote}".` : 'No core feature list stated.',
      quote: featureQuote,
    },
    {
      key: ChecklistKey.Content,
      label: 'Content',
      description: 'Who supplies final copy, logos, photography, and testimonials.',
      status: contentQuote ? (/no copy/i.test(contentQuote) ? AuditStatus.Unclear : AuditStatus.Confirmed) : AuditStatus.Missing,
      summary: contentQuote ? `Mentioned: "${contentQuote}".` : 'No content owner specified.',
      quote: contentQuote,
    },
    {
      key: ChecklistKey.Deadline,
      label: 'Deadline',
      description: 'Target launch date and feedback turnaround windows.',
      status: dateSpecificQuote ? AuditStatus.Confirmed : urgencyQuote ? AuditStatus.Unclear : AuditStatus.Missing,
      summary: dateSpecificQuote
        ? `Calendar date found: "${dateSpecificQuote}".`
        : urgencyQuote
          ? `Vague urgency: "${urgencyQuote}".`
          : 'No launch deadline stated.',
      quote: dateSpecificQuote ?? urgencyQuote,
    },
    {
      key: ChecklistKey.DefinitionOfDone,
      label: 'Definition of done',
      description: 'Explicit acceptance criteria for launching and closing the project.',
      status: doneQuote ? AuditStatus.Confirmed : AuditStatus.Missing,
      summary: doneQuote ? `Criteria noted: "${doneQuote}".` : 'No completion or sign-off criteria stated.',
      quote: doneQuote,
    },
    {
      key: ChecklistKey.Responsibilities,
      label: 'Responsibilities',
      description: 'Who handles domain, DNS, hosting, copy edits, and post-launch updates.',
      status: contentQuote && !/no copy/i.test(contentQuote) ? AuditStatus.Unclear : AuditStatus.Missing,
      summary: 'Hosting, domain, and maintenance ownership still need confirmation.',
    },
    {
      key: ChecklistKey.Budget,
      label: 'Budget',
      description: 'Agreed fee range or fixed-price ceiling before scoping begins.',
      status: budgetQuote ? AuditStatus.Confirmed : AuditStatus.Missing,
      summary: budgetQuote ? `Detected: "${budgetQuote}".` : 'No budget figure or range stated.',
      quote: budgetQuote,
    },
  ];

  const brief: BriefLine[] = [
    {
      id: 'cb-goal',
      section: 'Goal',
      content: text.length > 120 ? `${text.slice(0, 117).trim()}...` : text,
      provenance: ProvenanceTag.ClientQuoted,
      sourceQuote: text.slice(0, Math.min(text.length, 64)).trim(),
    },
    {
      id: 'cb-deliv',
      section: 'Deliverables',
      content: pageQuote ? `${pageQuote}.` : 'Exact page count and sitemap — To be confirmed.',
      provenance: pageQuote ? ProvenanceTag.ClientQuoted : ProvenanceTag.ToBeConfirmed,
      sourceQuote: pageQuote,
    },
    {
      id: 'cb-feat',
      section: 'Features',
      content: featureQuote ? `${featureQuote} — technical detail To be confirmed.` : 'Required features and integrations — To be confirmed.',
      provenance: ProvenanceTag.ToBeConfirmed,
      sourceQuote: featureQuote,
    },
    {
      id: 'cb-time',
      section: 'Timeline',
      content: dateSpecificQuote
        ? `Target date: ${dateSpecificQuote}.`
        : urgencyQuote
          ? `Client wrote "${urgencyQuote}"; exact calendar date — To be confirmed.`
          : 'Target launch date — To be confirmed.',
      provenance: dateSpecificQuote ? ProvenanceTag.ClientQuoted : ProvenanceTag.ToBeConfirmed,
      sourceQuote: dateSpecificQuote ?? urgencyQuote,
    },
    {
      id: 'cb-content',
      section: 'Content & Ownership',
      content: contentQuote ? `${contentQuote}.` : 'Owner of written copy, images, and hosting — To be confirmed.',
      provenance: contentQuote && !/no copy/i.test(contentQuote) ? ProvenanceTag.ClientQuoted : ProvenanceTag.ToBeConfirmed,
      sourceQuote: contentQuote,
    },
    {
      id: 'cb-budget',
      section: 'Budget',
      content: budgetQuote ? `${budgetQuote}.` : 'Project budget or fee range — To be confirmed.',
      provenance: budgetQuote ? ProvenanceTag.ClientQuoted : ProvenanceTag.ToBeConfirmed,
      sourceQuote: budgetQuote,
    },
    {
      id: 'cb-done',
      section: 'Definition of Done',
      content: doneQuote ? `${doneQuote}.` : 'QA devices, launch checklist, and final sign-off owner — To be confirmed.',
      provenance: doneQuote ? ProvenanceTag.ClientQuoted : ProvenanceTag.ToBeConfirmed,
      sourceQuote: doneQuote,
    },
  ];

  const questionCandidates: Omit<ClientQuestion, 'rank'>[] = [];
  if (!pageQuote) {
    questionCandidates.push({
      id: 'cq-pages',
      impact: 'High',
      linkedCategory: 'Pages',
      question: 'Exactly which pages or screens should be included in the initial launch?',
      whyItMatters: 'Page count is a primary driver of schedule and cost.',
      status: 'Open',
    });
  }
  if (!dateSpecificQuote) {
    questionCandidates.push({
      id: 'cq-deadline',
      impact: 'High',
      linkedCategory: 'Deadline',
      question: 'What concrete calendar date are you targeting for launch?',
      whyItMatters: 'Turns vague urgency into a realistic milestone schedule.',
      status: 'Open',
    });
  }
  if (!contentQuote || /no copy/i.test(contentQuote)) {
    questionCandidates.push({
      id: 'cq-content',
      impact: 'High',
      linkedCategory: 'Content',
      question: 'Who will supply final written copy and images, and when will they be ready?',
      whyItMatters: 'Clarifies ownership so design and build do not stall waiting on text.',
      status: 'Open',
    });
  }
  if (!budgetQuote) {
    questionCandidates.push({
      id: 'cq-budget',
      impact: 'High',
      linkedCategory: 'Budget',
      question: 'Do you have a target budget range set aside for this engagement?',
      whyItMatters: 'Confirms feasibility before spending time writing a detailed scope.',
      status: 'Open',
    });
  }
  if (!doneQuote) {
    questionCandidates.push({
      id: 'cq-done',
      impact: 'Medium',
      linkedCategory: 'Definition of done',
      question: 'What needs to be tested and approved before you consider this project complete?',
      whyItMatters: 'Aligns expectations for launch handoff and sign-off.',
      status: 'Open',
    });
  }
  if (vagueQuote && questionCandidates.length < 5) {
    questionCandidates.push({
      id: 'cq-style',
      impact: 'Medium',
      linkedCategory: 'Visual references',
      question: `You mentioned "${vagueQuote}"—can you share 2 or 3 websites whose style you like?`,
      whyItMatters: 'Anchors subjective adjectives to concrete visual references.',
      status: 'Open',
    });
  }

  // Ensure up to 5 crisp ranked questions
  if (questionCandidates.length < 5) {
    questionCandidates.push({
      id: 'cq-resp',
      impact: 'Medium',
      linkedCategory: 'Responsibilities',
      question: 'Who will manage domain DNS, hosting setup, and post-launch updates?',
      whyItMatters: 'Prevents confusion during deployment and maintenance.',
      status: 'Open',
    });
  }

  const questions: ClientQuestion[] = questionCandidates.slice(0, 5).map((q, idx) => ({
    ...q,
    rank: idx + 1,
  }));

  return {
    activePresetId: 'custom',
    projectTitle: 'Custom pasted request',
    rawRequest: text,
    items,
    brief,
    checklist,
    questions,
    clarification: null,
    lastUpdated: new Date().toISOString(),
  };
}

/**
 * Delta-Aware Clarification Loop:
 * Applies a client reply message to the current workspace state and returns
 * updated checklist, brief provenance tags, question statuses, and structured diffs.
 */
export function applyClientReply(state: WorkspaceState, replyText: string): WorkspaceState {
  const reply = replyText.trim();
  if (!reply) return state;

  const changes: DeltaChange[] = [];
  const nextChecklist = state.checklist.map((entry) => ({ ...entry }));
  const nextBrief = state.brief.map((line) => ({ ...line }));
  const nextQuestions = state.questions.map((q) => ({ ...q }));

  // Check Pages
  const pageMatch = findPhraseMatch(reply, [
    /\b\d+\s*pages?[^.\n]*/i,
    /\b1[- ]page\s+landing\s+site[^.\n]*/i,
    /\bhome,\s*about[^.\n]*/i,
  ]);
  if (pageMatch) {
    const idx = nextChecklist.findIndex((c) => c.key === ChecklistKey.Pages);
    if (idx !== -1 && nextChecklist[idx].status !== AuditStatus.Confirmed) {
      const before = `${nextChecklist[idx].status}: ${nextChecklist[idx].summary}`;
      nextChecklist[idx].status = AuditStatus.Confirmed;
      nextChecklist[idx].summary = `Updated from reply: "${pageMatch}".`;
      nextChecklist[idx].quote = pageMatch;
      changes.push({
        id: 'd-pages',
        type: 'Resolved',
        field: 'Pages',
        before,
        after: `Confirmed: ${pageMatch}`,
        replyQuote: pageMatch,
      });
    }
    const bIdx = nextBrief.findIndex((b) => b.section === 'Deliverables');
    if (bIdx !== -1) {
      nextBrief[bIdx] = {
        ...nextBrief[bIdx],
        content: `${pageMatch}.`,
        provenance: ProvenanceTag.ClientQuoted,
        sourceQuote: pageMatch,
      };
    }
    nextQuestions.forEach((q) => {
      if (q.linkedCategory.toLowerCase().includes('page')) q.status = 'Answered';
    });
  }

  // Check Deadline
  const dateMatch = findPhraseMatch(reply, [
    /\b(?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2}(?:st|nd|rd|th)?[^.\n]*/i,
    /\bnext\s+(?:monday|tuesday|wednesday|thursday|friday)[^.\n]*/i,
    /\blaunch\s+(?:target|date)[^.\n]*/i,
  ]);
  if (dateMatch) {
    const idx = nextChecklist.findIndex((c) => c.key === ChecklistKey.Deadline);
    if (idx !== -1 && nextChecklist[idx].status !== AuditStatus.Confirmed) {
      const before = `${nextChecklist[idx].status}: ${nextChecklist[idx].summary}`;
      nextChecklist[idx].status = AuditStatus.Confirmed;
      nextChecklist[idx].summary = `Confirmed in reply: "${dateMatch}".`;
      nextChecklist[idx].quote = dateMatch;
      changes.push({
        id: 'd-deadline',
        type: 'Resolved',
        field: 'Deadline',
        before,
        after: `Confirmed: ${dateMatch}`,
        replyQuote: dateMatch,
      });
    }
    const bIdx = nextBrief.findIndex((b) => b.section === 'Timeline');
    if (bIdx !== -1) {
      nextBrief[bIdx] = {
        ...nextBrief[bIdx],
        content: `${dateMatch}.`,
        provenance: ProvenanceTag.ClientQuoted,
        sourceQuote: dateMatch,
      };
    }
    nextQuestions.forEach((q) => {
      if (q.linkedCategory.toLowerCase().includes('deadline')) q.status = 'Answered';
    });
  }

  // Check Content ownership
  const contentMatch = findPhraseMatch(reply, [
    /\b(?:i will provide|copy and|will send|supplied by|photos will be)[^.\n]*/i,
    /\b(?:rough bullet points)[^.\n]*/i,
  ]);
  if (contentMatch) {
    const idx = nextChecklist.findIndex((c) => c.key === ChecklistKey.Content);
    if (idx !== -1 && nextChecklist[idx].status !== AuditStatus.Confirmed) {
      const before = `${nextChecklist[idx].status}: ${nextChecklist[idx].summary}`;
      nextChecklist[idx].status = AuditStatus.Confirmed;
      nextChecklist[idx].summary = `Confirmed in reply: "${contentMatch}".`;
      nextChecklist[idx].quote = contentMatch;
      changes.push({
        id: 'd-content',
        type: 'Resolved',
        field: 'Content',
        before,
        after: `Confirmed: ${contentMatch}`,
        replyQuote: contentMatch,
      });
    }
    const bIdx = nextBrief.findIndex((b) => b.section === 'Content & Ownership');
    if (bIdx !== -1) {
      nextBrief[bIdx] = {
        ...nextBrief[bIdx],
        content: `${contentMatch}.`,
        provenance: ProvenanceTag.ClientQuoted,
        sourceQuote: contentMatch,
      };
    }
    nextQuestions.forEach((q) => {
      if (q.linkedCategory.toLowerCase().includes('content')) q.status = 'Answered';
    });
  }

  // Check Budget
  const budgetMatch = findPhraseMatch(reply, [
    /\$[\d,]+(?:\s*(?:fixed|max|budget))?[^.\n]*/i,
    /\bbudget\s+is\s+[^.\n]*/i,
  ]);
  if (budgetMatch) {
    const idx = nextChecklist.findIndex((c) => c.key === ChecklistKey.Budget);
    if (idx !== -1 && nextChecklist[idx].status !== AuditStatus.Confirmed) {
      const before = `${nextChecklist[idx].status}: ${nextChecklist[idx].summary}`;
      nextChecklist[idx].status = AuditStatus.Confirmed;
      nextChecklist[idx].summary = `Budget confirmed: "${budgetMatch}".`;
      nextChecklist[idx].quote = budgetMatch;
      changes.push({
        id: 'd-budget',
        type: 'Resolved',
        field: 'Budget',
        before,
        after: `Confirmed: ${budgetMatch}`,
        replyQuote: budgetMatch,
      });
    }
    const bIdx = nextBrief.findIndex((b) => b.section === 'Budget');
    if (bIdx !== -1) {
      nextBrief[bIdx] = {
        ...nextBrief[bIdx],
        content: `${budgetMatch}.`,
        provenance: ProvenanceTag.ClientQuoted,
        sourceQuote: budgetMatch,
      };
    }
    nextQuestions.forEach((q) => {
      if (q.linkedCategory.toLowerCase().includes('budget')) q.status = 'Answered';
    });
  }

  // Check Features / CMS / Stripe
  const featureMatch = findPhraseMatch(reply, [
    /\b(?:stripe payment link|simple cms|phase 2|form submissions going)[^.\n]*/i,
  ]);
  if (featureMatch) {
    const idx = nextChecklist.findIndex((c) => c.key === ChecklistKey.Features);
    if (idx !== -1) {
      const before = `${nextChecklist[idx].status}: ${nextChecklist[idx].summary}`;
      nextChecklist[idx].status = AuditStatus.Confirmed;
      nextChecklist[idx].summary = `Scope narrowed: "${featureMatch}".`;
      nextChecklist[idx].quote = featureMatch;
      changes.push({
        id: 'd-features',
        type: 'Updated',
        field: 'Features',
        before,
        after: `Confirmed: ${featureMatch}`,
        replyQuote: featureMatch,
      });
    }
    const bIdx = nextBrief.findIndex((b) => b.section === 'Features');
    if (bIdx !== -1) {
      nextBrief[bIdx] = {
        ...nextBrief[bIdx],
        content: `${featureMatch}.`,
        provenance: ProvenanceTag.ClientQuoted,
        sourceQuote: featureMatch,
      };
    }
    nextQuestions.forEach((q) => {
      if (q.linkedCategory.toLowerCase().includes('feature')) q.status = 'Answered';
    });
  }

  // Check Hosting / Responsibilities
  const respMatch = findPhraseMatch(reply, [
    /\b(?:hosting setup|vercel|our domain)[^.\n]*/i,
  ]);
  if (respMatch) {
    const idx = nextChecklist.findIndex((c) => c.key === ChecklistKey.Responsibilities);
    if (idx !== -1 && nextChecklist[idx].status !== AuditStatus.Confirmed) {
      const before = `${nextChecklist[idx].status}: ${nextChecklist[idx].summary}`;
      nextChecklist[idx].status = AuditStatus.Confirmed;
      nextChecklist[idx].summary = `Assigned: "${respMatch}".`;
      nextChecklist[idx].quote = respMatch;
      changes.push({
        id: 'd-resp',
        type: 'Resolved',
        field: 'Responsibilities',
        before,
        after: `Confirmed: ${respMatch}`,
        replyQuote: respMatch,
      });
    }
    nextQuestions.forEach((q) => {
      if (q.linkedCategory.toLowerCase().includes('responsibilit')) q.status = 'Answered';
    });
  }

  // Check Definition of done
  const doneMatch = findPhraseMatch(reply, [/\bdone means[^.\n]*/i, /\bzero broken[^.\n]*/i]);
  if (doneMatch) {
    const idx = nextChecklist.findIndex((c) => c.key === ChecklistKey.DefinitionOfDone);
    if (idx !== -1 && nextChecklist[idx].status !== AuditStatus.Confirmed) {
      const before = `${nextChecklist[idx].status}: ${nextChecklist[idx].summary}`;
      nextChecklist[idx].status = AuditStatus.Confirmed;
      nextChecklist[idx].summary = `Confirmed: "${doneMatch}".`;
      nextChecklist[idx].quote = doneMatch;
      changes.push({
        id: 'd-done',
        type: 'Resolved',
        field: 'Definition of done',
        before,
        after: `Confirmed: ${doneMatch}`,
        replyQuote: doneMatch,
      });
    }
    const bIdx = nextBrief.findIndex((b) => b.section === 'Definition of Done');
    if (bIdx !== -1) {
      nextBrief[bIdx] = {
        ...nextBrief[bIdx],
        content: `${doneMatch}.`,
        provenance: ProvenanceTag.ClientQuoted,
        sourceQuote: doneMatch,
      };
    }
    nextQuestions.forEach((q) => {
      if (q.linkedCategory.toLowerCase().includes('done')) q.status = 'Answered';
    });
  }

  // Flag anything still open
  nextChecklist.forEach((entry) => {
    if (entry.status !== AuditStatus.Confirmed) {
      changes.push({
        id: `d-open-${entry.key}`,
        type: 'Still Open',
        field: entry.label,
        before: `${entry.status}: ${entry.summary}`,
        after: 'Still needs follow-up before starting work.',
      });
    }
  });

  if (changes.filter((c) => c.type !== 'Still Open').length === 0) {
    changes.unshift({
      id: 'd-custom-note',
      type: 'Updated',
      field: 'Client reply logged',
      before: 'No automated keyword match found for specific checklist fields.',
      after: 'Reply saved for manual review — update any brief line directly in the Brief Editor.',
      replyQuote: reply.slice(0, 90),
    });
  }

  return {
    ...state,
    brief: nextBrief,
    checklist: nextChecklist,
    questions: nextQuestions,
    clarification: {
      replyText: reply,
      appliedAt: new Date().toISOString(),
      changes,
    },
    lastUpdated: new Date().toISOString(),
  };
}

export function workspaceFromPreset(preset: ProjectPreset): WorkspaceState {
  return {
    activePresetId: preset.id,
    projectTitle: preset.title,
    rawRequest: preset.rawRequest,
    items: preset.items.map((item) => ({ ...item })),
    brief: preset.brief.map((line) => ({ ...line })),
    checklist: preset.checklist.map((entry) => ({ ...entry })),
    questions: preset.questions.map((q) => ({ ...q })),
    clarification: null,
    lastUpdated: new Date().toISOString(),
  };
}

export function formatBriefAsMarkdown(state: WorkspaceState): string {
  const lines: string[] = [
    `# Project Brief: ${state.projectTitle}`,
    '',
    '## Summary & Provenance',
  ];
  state.brief.forEach((line) => {
    const quoteSuffix = line.sourceQuote ? ` — Quote: "${line.sourceQuote}"` : '';
    lines.push(`- **${line.section}** [${line.provenance}]: ${line.content}${quoteSuffix}`);
  });
  lines.push('', '## 7-Point Scope Checklist');
  state.checklist.forEach((c) => {
    lines.push(`- **${c.label}** (${c.status}): ${c.summary}`);
  });
  lines.push('', '## Prioritised Client Questions');
  state.questions.forEach((q) => {
    lines.push(`${q.rank}. [${q.status}] ${q.question}`);
  });
  return lines.join('\n');
}

export function formatQuestionsEmail(state: WorkspaceState): string {
  const header = `Hi,\n\nThanks for sending over your request for "${state.projectTitle}". Before I prepare a firm quote and timeline, could you quickly clarify these ${state.questions.length} points?\n`;
  const list = state.questions.map((q) => `${q.rank}. ${q.question}`).join('\n');
  const footer = `\n\nOnce we confirm these, I will lock in the brief and exact next steps.\n\nBest,`;
  return `${header}\n${list}${footer}`;
}

export function formatChecklistSummary(checklist: ChecklistEntry[]): string {
  return [
    'BriefReady — 7-Point Scope Checklist',
    ...checklist.map((c) => `- ${c.label}: ${c.status} — ${c.summary}`),
  ].join('\n');
}
