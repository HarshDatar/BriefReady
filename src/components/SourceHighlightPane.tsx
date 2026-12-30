import { Fragment } from 'react';
import { verifyQuoteSpan } from '../lib/briefEngine';
import { AuditItem, AuditStatus } from '../types/brief';

interface SourceHighlightPaneProps {
  sourceLabel: string;
  rawText: string;
  items: AuditItem[];
  selectedItemId: string | null;
  onSelectItem: (itemId: string) => void;
}

interface HighlightSegment {
  start: number;
  end: number;
  text: string;
  item?: AuditItem;
}

export function SourceHighlightPane({
  sourceLabel,
  rawText,
  items,
  selectedItemId,
  onSelectItem,
}: SourceHighlightPaneProps) {
  const verifiedSpans = items
    .map((item) => {
      if (!item.quote) return null;
      const check = verifyQuoteSpan(rawText, item.quote);
      if (!check.verified) return null;
      return {
        item,
        start: check.start,
        end: check.end,
      };
    })
    .filter((entry): entry is { item: AuditItem; start: number; end: number } => entry !== null)
    .sort((a, b) => {
      if (selectedItemId) {
        if (a.item.id === selectedItemId) return -1;
        if (b.item.id === selectedItemId) return 1;
      }
      return a.start - b.start;
    });

  const accepted: { item: AuditItem; start: number; end: number }[] = [];
  for (const span of verifiedSpans) {
    const overlaps = accepted.some((other) => span.start < other.end && span.end > other.start);
    if (!overlaps) {
      accepted.push(span);
    }
  }
  accepted.sort((a, b) => a.start - b.start);

  const segments: HighlightSegment[] = [];
  let cursor = 0;
  for (const span of accepted) {
    if (span.start > cursor) {
      segments.push({
        start: cursor,
        end: span.start,
        text: rawText.slice(cursor, span.start),
      });
    }
    segments.push({
      start: span.start,
      end: span.end,
      text: rawText.slice(span.start, span.end),
      item: span.item,
    });
    cursor = span.end;
  }
  if (cursor < rawText.length) {
    segments.push({
      start: cursor,
      end: rawText.length,
      text: rawText.slice(cursor),
    });
  }

  const selectedItem = items.find((i) => i.id === selectedItemId) ?? null;
  const selectedVerification = selectedItem?.quote
    ? verifyQuoteSpan(rawText, selectedItem.quote)
    : null;

  return (
    <div className="ppt-glass-card flex h-full flex-col rounded-2xl p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-white/15">
        <div>
          <h3 className="text-sm font-semibold text-white">Original client request</h3>
          <p className="text-xs text-[#9AA6D3] mt-0.5">{sourceLabel}</p>
        </div>
        <div className="flex items-center gap-4 text-xs text-[#C2CBEA]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#34D399]/40 border border-[#34D399]/75" aria-hidden="true" />
            Confirmed
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#FBBF24]/35 border border-[#FBBF24]/75" aria-hidden="true" />
            Unclear
          </span>
        </div>
      </div>

      <p className="mt-5 flex-1 whitespace-pre-wrap text-[15px] leading-[1.85] text-[#F1F4FF]">
        {segments.map((seg) => {
          if (!seg.item) {
            return <Fragment key={`${seg.start}-${seg.end}`}>{seg.text}</Fragment>;
          }
          const isSelected = seg.item.id === selectedItemId;
          const isConfirmed = seg.item.status === AuditStatus.Confirmed;
          const highlightClasses = isConfirmed
            ? isSelected
              ? 'bg-[#34D399]/35 text-white underline decoration-2 decoration-[#34D399] underline-offset-4'
              : 'bg-[#34D399]/18 text-[#ECFDF5] hover:bg-[#34D399]/28'
            : isSelected
              ? 'bg-[#FBBF24]/35 text-white underline decoration-2 decoration-[#FBBF24] underline-offset-4'
              : 'bg-[#FBBF24]/18 text-[#FEF3C7] hover:bg-[#FBBF24]/28';

          return (
            <button
              key={`${seg.start}-${seg.end}`}
              type="button"
              onClick={() => onSelectItem(seg.item!.id)}
              title={`${seg.item.status}: ${seg.item.label}`}
              className={`inline rounded px-1 py-0.5 text-left transition-colors cursor-pointer ${highlightClasses}`}
            >
              {seg.text}
            </button>
          );
        })}
      </p>

      <div className="mt-5 border-t border-white/15 pt-3.5 text-xs text-[#9AA6D3]">
        {selectedItem ? (
          selectedVerification ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[#C2CBEA]">
                Highlighted: <strong className="text-white font-medium">{selectedItem.label}</strong>
              </span>
              <span className="font-mono tabular-nums text-[#5CEEFF]">
                {selectedVerification.verified
                  ? `Chars ${selectedVerification.start}–${selectedVerification.end}`
                  : 'No verbatim span'}
              </span>
            </div>
          ) : (
            <span>
              <strong className="text-[#FCA5A5] font-medium">{selectedItem.label}</strong> — Missing from the source text (no quote to highlight).
            </span>
          )
        ) : (
          <span>Select any highlighted phrase or requirement card to inspect its exact character match.</span>
        )}
      </div>
    </div>
  );
}
