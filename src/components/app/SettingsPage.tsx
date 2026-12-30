import { useState } from 'react';
import { Save, ShieldCheck, Trash2 } from 'lucide-react';
import { WorkspacePreferences } from '../../types/app';
import { ConfirmDialog } from '../ui/ConfirmDialog';

interface SettingsPageProps {
  preferences: WorkspacePreferences;
  onUpdatePreferences: (prefs: WorkspacePreferences) => void;
  onClearDemoData: () => void;
}

export function SettingsPage({
  preferences,
  onUpdatePreferences,
  onClearDemoData,
}: SettingsPageProps) {
  const [builderName, setBuilderName] = useState(preferences.builderName);
  const [studioName, setStudioName] = useState(preferences.studioName);
  const [confirmClear, setConfirmClear] = useState(false);

  const handleSaveDetails = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdatePreferences({
      ...preferences,
      builderName: builderName.trim() || 'Builder',
      studioName: studioName.trim(),
    });
  };

  return (
    <div className="max-w-3xl space-y-6">
      {/* Workspace identity (no login required) */}
      <form onSubmit={handleSaveDetails} className="ppt-glass-card rounded-2xl p-6 space-y-5">
        <h2 className="text-sm font-semibold text-white pb-3 border-b border-white/15">
          Workspace details
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="settings-builder" className="block text-xs font-medium text-[#E2E8FF]">
              Display name
            </label>
            <input
              id="settings-builder"
              type="text"
              value={builderName}
              onChange={(e) => setBuilderName(e.target.value)}
              placeholder="Your name"
              className="mt-1.5 w-full rounded-xl border border-white/20 bg-[#070426]/80 px-4 py-2.5 text-sm text-white placeholder-[#8B96C4] focus:border-[#5CEEFF]"
            />
          </div>
          <div>
            <label htmlFor="settings-studio" className="block text-xs font-medium text-[#E2E8FF]">
              Studio / team name (optional)
            </label>
            <input
              id="settings-studio"
              type="text"
              value={studioName}
              onChange={(e) => setStudioName(e.target.value)}
              placeholder="e.g. Northstar Web Studio"
              className="mt-1.5 w-full rounded-xl border border-white/20 bg-[#070426]/80 px-4 py-2.5 text-sm text-white placeholder-[#8B96C4] focus:border-[#5CEEFF]"
            />
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            className="glossy-cta inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Save preferences</span>
          </button>
        </div>
      </form>

      {/* Audit & display preferences */}
      <div className="ppt-glass-card rounded-2xl p-6 space-y-5">
        <h2 className="text-sm font-semibold text-white pb-3 border-b border-white/15">
          Audit &amp; display configuration
        </h2>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-white">Default export format</p>
            <p className="text-xs text-[#9AA6D3]">Choose the default format for brief downloads.</p>
          </div>
          <select
            aria-label="Default export format"
            value={preferences.defaultExportFormat}
            onChange={(e) =>
              onUpdatePreferences({
                ...preferences,
                defaultExportFormat: e.target.value as 'pdf' | 'markdown',
              })
            }
            className="rounded-full border border-white/25 bg-[#070426] px-4 py-1.5 text-xs text-white"
          >
            <option value="pdf">PDF document</option>
            <option value="markdown">Markdown text</option>
          </select>
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-white/10 pt-4">
          <div>
            <p className="text-sm font-medium text-white">Strict quote verification</p>
            <p className="text-xs text-[#9AA6D3]">Flag quotes that do not match the client request verbatim.</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={preferences.strictQuoteVerification}
            onClick={() =>
              onUpdatePreferences({
                ...preferences,
                strictQuoteVerification: !preferences.strictQuoteVerification,
              })
            }
            className={`relative h-6 w-11 rounded-full transition-colors cursor-pointer ${
              preferences.strictQuoteVerification ? 'bg-[#38E4F5]' : 'bg-white/20'
            }`}
          >
            <span
              className={`block h-4 w-4 rounded-full bg-[#060322] transition-transform ${
                preferences.strictQuoteVerification ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-white/10 pt-4">
          <div>
            <p className="text-sm font-medium text-white">Reduced ambient backdrop glow</p>
            <p className="text-xs text-[#9AA6D3]">Switch to a calmer flat deep-indigo canvas.</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={preferences.reducedAmbientGlow}
            onClick={() =>
              onUpdatePreferences({
                ...preferences,
                reducedAmbientGlow: !preferences.reducedAmbientGlow,
              })
            }
            className={`relative h-6 w-11 rounded-full transition-colors cursor-pointer ${
              preferences.reducedAmbientGlow ? 'bg-[#38E4F5]' : 'bg-white/20'
            }`}
          >
            <span
              className={`block h-4 w-4 rounded-full bg-[#060322] transition-transform ${
                preferences.reducedAmbientGlow ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Privacy & local data */}
      <div className="ppt-glass-card rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-4 w-4 text-[#5CEEFF]" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-white">Privacy &amp; local storage</h2>
        </div>
        <p className="text-xs leading-relaxed text-[#C2CBEA]">
          BriefReady requires no account or login. Saved audits, edited briefs, deliverables, and preferences stay locally in your browser via localStorage. When you run an audit or re-audit, only the pasted text is sent to the Google Gemini API (with interaction storage disabled) — avoid pasting sensitive client data.
        </p>
        <p className="text-xs leading-relaxed text-[#9AA6D3]">
          Check your AI provider’s data retention terms before using live confidential briefs. Built with Google Gemini, Zod, TypeScript, React, Vite, Express, jsPDF, and Vitest.
        </p>

        <div className="border-t border-white/12 pt-4">
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#F87171]/40 px-4 py-2 text-xs font-medium text-[#FECACA] hover:bg-[#EF4444]/15 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear all saved audits</span>
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmClear}
        title="Clear all saved audits?"
        description="This permanently removes every saved audit and activity record stored in your browser's localStorage."
        confirmLabel="Clear all data"
        destructive
        onConfirm={() => {
          onClearDemoData();
          setConfirmClear(false);
        }}
        onCancel={() => setConfirmClear(false)}
      />
    </div>
  );
}
