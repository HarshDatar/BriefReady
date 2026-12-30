import { ArrowRight, CheckCircle2, FileDown, ShieldCheck } from 'lucide-react';
import { AppRoute } from '../../types/app';

interface HelpPageProps {
  onNavigate: (route: AppRoute) => void;
}

export function HelpPage({ onNavigate }: HelpPageProps) {
  return (
    <div className="max-w-4xl space-y-6">
      <div className="ppt-glass-card-strong rounded-2xl p-6 sm:p-8">
        <h2 className="text-lg font-semibold text-white">How BriefReady works</h2>
        <p className="mt-2 text-sm leading-relaxed text-[#DCE3FF]">
          BriefReady is a grounded intake auditor. Instead of guessing missing scope from vague emails or DMs, it classifies every requirement as Confirmed, Unclear, or Missing and anchors quotes directly to the original client message.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/new-audit')}
          className="glossy-cta mt-5 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold cursor-pointer"
        >
          <span>Start New Audit</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <div className="ppt-glass-card rounded-2xl p-6">
          <p className="text-xs font-semibold text-[#5EEAD4]">Confirmed</p>
          <p className="mt-2 text-sm leading-relaxed text-[#C2CBEA]">
            Explicitly supported by verbatim text in the client’s original message with no missing critical detail.
          </p>
        </div>
        <div className="ppt-glass-card rounded-2xl p-6">
          <p className="text-xs font-semibold text-[#FCD34D]">Unclear</p>
          <p className="mt-2 text-sm leading-relaxed text-[#C2CBEA]">
            Mentioned in the request using vague words (such as “modern” or “ASAP”) that need clarification before quoting.
          </p>
        </div>
        <div className="ppt-glass-card rounded-2xl p-6">
          <p className="text-xs font-semibold text-[#FCA5A5]">Missing</p>
          <p className="mt-2 text-sm leading-relaxed text-[#C2CBEA]">
            Important scope decisions—like page count, content ownership, deadline, or budget—that were never provided.
          </p>
        </div>
      </div>

      <div className="ppt-glass-card rounded-2xl p-6 space-y-5">
        <h2 className="text-sm font-semibold text-white pb-3 border-b border-white/15">
          Key workflows &amp; tips
        </h2>

        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#5CEEFF]" />
          <div>
            <h3 className="text-sm font-medium text-white">Deterministic server-side verification</h3>
            <p className="mt-1 text-xs leading-relaxed text-[#C2CBEA]">
              Every Confirmed or Unclear quote is checked verbatim against the pasted request or reply. Unmatched quotes become Missing (“To be confirmed”), and any number or date not present in the quote is automatically downgraded to Unclear.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3 border-t border-white/10 pt-4">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#5CEEFF]" />
          <div>
            <h3 className="text-sm font-medium text-white">7-category checklist &amp; client reply loop</h3>
            <p className="mt-1 text-xs leading-relaxed text-[#C2CBEA]">
              BriefReady always checks Pages, Features, Content, Deadline, Definition of Done, Responsibilities, and Budget. Paste the client’s reply on the Audit Results page to re-verify, override old details where the reply differs, and view every detected change.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3 border-t border-white/10 pt-4">
          <FileDown className="mt-0.5 h-4 w-4 shrink-0 text-[#5CEEFF]" />
          <div>
            <h3 className="text-sm font-medium text-white">Editable brief &amp; exports</h3>
            <p className="mt-1 text-xs leading-relaxed text-[#C2CBEA]">
              Tailor your brief sections, keep assumptions labeled Unconfirmed, and download formatted A4 PDF briefs or Markdown/CSV checklists. Saved projects remain local in your browser.
            </p>
          </div>
        </div>
      </div>

      {/* Responsible Design & Disclosure (Slide 8) */}
      <div className="ppt-glass-card rounded-2xl p-6 space-y-4">
        <h2 className="text-sm font-semibold text-white pb-3 border-b border-white/15">
          Responsible design &amp; disclosure
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs leading-relaxed text-[#C2CBEA]">
          <div>
            <p className="font-semibold text-white">Privacy &amp; data retention</p>
            <p className="mt-1">
              Pasted text is sent to the Google Gemini API during audit requests with interaction storage disabled (<span className="font-mono">store: false</span>). Avoid sensitive or regulated client data, and review your AI provider’s retention terms for production use.
            </p>
          </div>
          <div>
            <p className="font-semibold text-white">Limitation &amp; human oversight</p>
            <p className="mt-1">
              A valid verbatim quote can still be misunderstood in context. Always review statuses, brief lines, and suggested questions before sharing them with a client.
            </p>
          </div>
          <div>
            <p className="font-semibold text-white">Security &amp; local-only storage</p>
            <p className="mt-1">
              API keys remain server-side only, pasted text is wrapped as data (not instructions), and saved audits stay inside your browser’s localStorage with no login or server database.
            </p>
          </div>
          <div>
            <p className="font-semibold text-white">AI provider &amp; libraries</p>
            <p className="mt-1">
              Powered by Google Gemini (<span className="font-mono">@google/genai</span>), Zod schema validation, TypeScript quote verification, React, Vite, Express, jsPDF, Lucide React, and Vitest.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
