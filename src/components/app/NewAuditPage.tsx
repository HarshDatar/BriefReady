import { useState } from 'react';
import { ArrowRight, Eraser } from 'lucide-react';
import { SAMPLE_REQUESTS } from '../../services/auditService';

const MAX_REQUEST_CHARS = 8000;

interface NewAuditPageProps {
  isProcessing: boolean;
  initialProjectName?: string;
  initialRequestText?: string;
  processingError?: string | null;
  onClearError?: () => void;
  onRunAudit: (projectName: string, rawRequest: string) => void;
  onCancel: () => void;
}

export function NewAuditPage({
  isProcessing,
  initialProjectName = '',
  initialRequestText = '',
  processingError = null,
  onClearError,
  onRunAudit,
  onCancel,
}: NewAuditPageProps) {
  const [projectName, setProjectName] = useState(initialProjectName);
  const [rawRequest, setRawRequest] = useState(initialRequestText);
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isProcessing) return;

    const trimmed = rawRequest.trim();
    if (!trimmed) {
      setValidationError('Paste a client request first.');
      return;
    }
    if (trimmed.length > MAX_REQUEST_CHARS) {
      setValidationError(`Request is too long (maximum ${MAX_REQUEST_CHARS.toLocaleString()} characters).`);
      return;
    }

    setValidationError(null);
    onRunAudit(projectName.trim(), trimmed);
  };

  const handleLoadSample = (sample: { name: string; text: string }) => {
    setProjectName(sample.name);
    setRawRequest(sample.text);
    setValidationError(null);
    onClearError?.();
  };

  const handleClear = () => {
    setProjectName('');
    setRawRequest('');
    setValidationError(null);
    onClearError?.();
  };

  const overLimit = rawRequest.length > MAX_REQUEST_CHARS;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <p className="text-sm text-[#C2CBEA]">
        Paste the client’s original message as received. The server extracts items across all 7 core checklist categories, verifies every quote verbatim, and downgrades any unquoted numbers or dates.
      </p>

      <form onSubmit={handleSubmit} className="ppt-glass-card rounded-2xl p-6 sm:p-8 space-y-6" noValidate>
        <div>
          <label htmlFor="audit-project-name" className="block text-xs font-medium text-[#E2E8FF]">
            Project name (optional)
          </label>
          <input
            id="audit-project-name"
            type="text"
            value={projectName}
            disabled={isProcessing}
            onChange={(e) => setProjectName(e.target.value)}
            placeholder="e.g. Harborline Architecture Redesign"
            className="mt-2 w-full rounded-xl border border-white/20 bg-[#070426]/80 px-4 py-2.5 text-sm text-white placeholder-[#8B96C4] focus:border-[#5CEEFF] disabled:opacity-60"
          />
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="audit-raw-request" className="block text-xs font-medium text-[#E2E8FF]">
              Client’s original request
            </label>
            <span
              className={`font-mono text-xs tabular-nums ${
                overLimit ? 'text-[#FCA5A5]' : 'text-[#9AA6D3]'
              }`}
            >
              {rawRequest.length.toLocaleString()} / {MAX_REQUEST_CHARS.toLocaleString()} chars
            </span>
          </div>

          <textarea
            id="audit-raw-request"
            rows={8}
            required
            maxLength={MAX_REQUEST_CHARS + 200}
            disabled={isProcessing}
            value={rawRequest}
            onChange={(e) => {
              setRawRequest(e.target.value);
              if (validationError) setValidationError(null);
              if (processingError) onClearError?.();
            }}
            placeholder="Paste an email, Slack DM, WhatsApp transcript, or job post here..."
            className="mt-2 w-full rounded-xl border border-white/20 bg-[#070426]/80 p-4 text-sm leading-relaxed text-white placeholder-[#8B96C4] focus:border-[#5CEEFF] disabled:opacity-60"
          />

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-xs text-[#8B96C4] mr-1">Try example:</span>
            {SAMPLE_REQUESTS.map((sample) => (
              <button
                key={sample.label}
                type="button"
                disabled={isProcessing}
                onClick={() => handleLoadSample(sample)}
                className="rounded-full border border-white/20 bg-white/[0.05] px-3 py-1 text-xs text-[#C2CBEA] hover:border-[#5CEEFF]/60 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
              >
                {sample.label}
              </button>
            ))}
          </div>
        </div>

        {(validationError || processingError) && (
          <div
            role="alert"
            className="rounded-xl border border-[#F87171]/40 bg-[#EF4444]/15 px-4 py-3 text-xs text-[#FECACA]"
          >
            {validationError || processingError}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/15 pt-5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={isProcessing || (!projectName && !rawRequest)}
              onClick={handleClear}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-4 py-2 text-xs font-medium text-[#C2CBEA] hover:text-white disabled:opacity-40 cursor-pointer"
            >
              <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear input</span>
            </button>
            <button
              type="button"
              disabled={isProcessing}
              onClick={onCancel}
              className="text-xs text-[#9AA6D3] hover:text-white cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <button
            type="submit"
            disabled={isProcessing || overLimit}
            className="glossy-cta inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
          >
            <span>{isProcessing ? 'Auditing...' : 'Run Grounded Audit'}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </form>

      <p className="text-xs leading-relaxed text-[#B8C4EE]">
        Privacy note: Pasted text is sent to the Google Gemini API solely to extract structured requirements, with server-side interaction storage disabled. Avoid pasting sensitive or confidential client data.
      </p>
    </div>
  );
}
