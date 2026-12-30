import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2 } from 'lucide-react';

const STAGES = [
  'Sending request safely as data to AI auditor',
  'Extracting requirements across all 7 checklist categories',
  'Verifying every quote verbatim against source text',
  'Downgrading any unquoted claims, dates, or numbers',
  'Ranking top 5 highest-impact client questions',
];

interface ProcessingViewProps {
  projectName: string;
}

export function ProcessingView({ projectName }: ProcessingViewProps) {
  const [stageIndex, setStageIndex] = useState(0);

  useEffect(() => {
    const timers: number[] = [];
    // Advance visually up to the final stage while waiting for live /api/audit response
    STAGES.forEach((_, idx) => {
      if (idx === 0) return;
      timers.push(window.setTimeout(() => setStageIndex(idx), idx * 900));
    });
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  const progressPct = Math.min(92, Math.round(((stageIndex + 1) / STAGES.length) * 90));

  return (
    <div className="mx-auto max-w-2xl py-10">
      <div className="ppt-glass-card rounded-2xl p-8 sm:p-10 border border-white/25">
        <p className="text-xs font-medium text-[#5CEEFF]">Grounded verification in progress</p>
        <h2 className="mt-2 font-display text-glossy-hero text-2xl font-bold tracking-[0.015em]">
          Auditing {projectName || 'client request'}
        </h2>
        <p className="mt-2 text-sm text-[#C2CBEA]">
          Running structured extraction followed by deterministic server-side quote verification.
        </p>

        <div className="mt-6 h-2 w-full overflow-hidden rounded-full bg-white/12">
          <div
            className="h-full bg-gradient-to-r from-[#5CEEFF] to-[#34D399] transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <ul className="mt-7 space-y-4">
          {STAGES.map((label, idx) => {
            const done = idx < stageIndex;
            const active = idx === stageIndex;
            return (
              <li key={label} className="flex items-center gap-3.5 text-sm">
                {done ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-[#5EEAD4]" aria-hidden="true" />
                ) : active ? (
                  <Loader2 className="h-5 w-5 shrink-0 animate-spin text-[#5CEEFF]" aria-hidden="true" />
                ) : (
                  <span className="h-5 w-5 shrink-0 rounded-full border border-white/25" aria-hidden="true" />
                )}
                <span className={done || active ? 'text-white font-medium' : 'text-[#8B96C4]'}>
                  {label}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
