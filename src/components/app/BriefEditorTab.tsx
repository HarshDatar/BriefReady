import { useState } from 'react';
import { Eye, Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { AuditRecord, BriefSection } from '../../types/app';
import { AuditStatus, ProvenanceTag } from '../../types/brief';
import { ProvenanceLabel } from '../StatusText';

interface BriefEditorTabProps {
  audit: AuditRecord;
  onSaveSections: (sections: BriefSection[]) => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

function toProvenanceEnum(
  tag?: 'Client-quoted' | 'Manual edit' | 'To be confirmed',
  unconfirmedLabel?: boolean
): ProvenanceTag {
  if (tag === 'Client-quoted') return ProvenanceTag.ClientQuoted;
  if (tag === 'Manual edit') return ProvenanceTag.ManualEdit;
  if (tag === 'To be confirmed' || unconfirmedLabel) return ProvenanceTag.ToBeConfirmed;
  return ProvenanceTag.ManualEdit;
}

export function BriefEditorTab({ audit, onSaveSections, onNotify }: BriefEditorTabProps) {
  const [draftSections, setDraftSections] = useState<BriefSection[]>(audit.briefSections);
  const [previewMode, setPreviewMode] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [dirty, setDirty] = useState(false);

  const handleFieldChange = (id: string, patch: Partial<BriefSection>, markManual = true) => {
    setDraftSections((prev) =>
      prev.map((sec) =>
        sec.id === id
          ? {
              ...sec,
              ...patch,
              provenance: markManual ? 'Manual edit' : patch.provenance ?? sec.provenance,
            }
          : sec
      )
    );
    setDirty(true);
  };

  const handleAddSection = () => {
    const clean = newTitle.trim();
    if (!clean) return;
    const next: BriefSection = {
      id: `sec_custom_${Date.now()}`,
      title: clean,
      content: '',
      isCustom: true,
      provenance: 'Manual edit',
    };
    const updated = [...draftSections, next];
    setDraftSections(updated);
    setNewTitle('');
    setShowAddForm(false);
    setDirty(true);
    onSaveSections(updated);
    onNotify('success', `Added "${clean}" section`);
  };

  const handleRemoveSection = (id: string, title: string) => {
    const updated = draftSections.filter((s) => s.id !== id);
    setDraftSections(updated);
    onSaveSections(updated);
    setDirty(false);
    onNotify('info', `Removed "${title}" section`);
  };

  const handleSave = () => {
    onSaveSections(draftSections);
    setDirty(false);
    onNotify('success', 'Project brief saved', 'Your edits and provenance tags are preserved locally.');
  };

  const provenanceSummary = audit.requirements.map((req) => {
    const tag: ProvenanceTag = req.manuallyOverridden || req.manuallyAdded
      ? ProvenanceTag.ManualEdit
      : req.sourceQuote && req.status !== AuditStatus.Missing
        ? ProvenanceTag.ClientQuoted
        : ProvenanceTag.ToBeConfirmed;
    return { req, tag };
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-white">Provenance-tracked project brief</h2>
          <p className="text-xs text-[#9AA6D3] mt-0.5">
            Every section and requirement line carries a live provenance tag (<strong className="text-[#38BDF8] font-medium">Client-quoted</strong>, <strong className="text-[#A5B4FC] font-medium">Manual edit</strong>, or <strong className="text-[#FBBF24] font-medium">To be confirmed</strong>). Editing any section automatically marks it as Manual edit.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setPreviewMode((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/[0.06] px-4 py-2 text-xs font-medium text-white hover:bg-white/[0.12] cursor-pointer"
          >
            {previewMode ? <Pencil className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            <span>{previewMode ? 'Back to editor' : 'Preview final brief'}</span>
          </button>

          {!previewMode && (
            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/[0.06] px-4 py-2 text-xs font-medium text-white hover:bg-white/[0.12] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5 text-[#5CEEFF]" />
              <span>Add section</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleSave}
            className="glossy-cta inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{dirty ? 'Save changes' : 'Saved'}</span>
          </button>
        </div>
      </div>

      {/* Per-line Requirement Provenance Register */}
      <div className="ppt-glass-card rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/12">
          <h3 className="text-sm font-semibold text-white">Line-by-line source provenance</h3>
          <div className="flex flex-wrap items-center gap-4">
            <ProvenanceLabel tag={ProvenanceTag.ClientQuoted} />
            <ProvenanceLabel tag={ProvenanceTag.ManualEdit} />
            <ProvenanceLabel tag={ProvenanceTag.ToBeConfirmed} />
          </div>
        </div>

        <ul className="mt-2 divide-y divide-white/10">
          {provenanceSummary.map(({ req, tag }) => (
            <li
              key={req.id}
              className="py-3 flex flex-col gap-1.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4"
            >
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-white">
                  <span className="text-[#9AA6D3] mr-2">{req.category}</span>
                  {req.title}
                </p>
                {req.sourceQuote && (
                  <p className="mt-0.5 font-mono text-[11px] text-[#B8C4EE] truncate">
                    “{req.sourceQuote}”
                  </p>
                )}
              </div>
              <div className="shrink-0 sm:pt-0.5">
                <ProvenanceLabel tag={tag} />
              </div>
            </li>
          ))}
        </ul>
      </div>

      {showAddForm && !previewMode && (
        <div className="ppt-glass-card rounded-2xl p-5 flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
          <div className="flex-1">
            <label htmlFor="new-brief-section" className="block text-xs font-medium text-[#E2E8FF]">
              New section title
            </label>
            <input
              id="new-brief-section"
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g. Technical Integrations, Post-Launch Support"
              className="mt-1.5 w-full rounded-xl border border-white/20 bg-[#070426]/80 px-4 py-2 text-sm text-white placeholder-[#8B96C4] focus:border-[#5CEEFF]"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleAddSection}
              className="glossy-cta rounded-full px-5 py-2 text-xs font-semibold cursor-pointer"
            >
              Add
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-full border border-white/25 px-4 py-2 text-xs text-[#C2CBEA] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {previewMode ? (
        <div className="ppt-glass-card rounded-2xl p-8 space-y-7">
          <div className="border-b border-white/15 pb-5">
            <p className="text-xs font-medium text-[#5CEEFF]">Project brief preview</p>
            <h3 className="mt-1 font-display text-glossy-hero text-2xl font-bold">{audit.projectName}</h3>
            <p className="mt-1.5 text-xs text-[#9AA6D3]">
              Unconfirmed items and assumptions are flagged clearly below and must be confirmed with the client before kickoff.
            </p>
          </div>

          {draftSections.map((section) => (
            <div key={section.id} className="space-y-2 border-b border-white/10 pb-6 last:border-b-0 last:pb-0">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <h4 className="text-base font-semibold text-white">{section.title}</h4>
                  {section.unconfirmedLabel && (
                    <span className="text-xs font-medium text-[#FCD34D]">Unconfirmed</span>
                  )}
                </div>
                <ProvenanceLabel tag={toProvenanceEnum(section.provenance, section.unconfirmedLabel)} />
              </div>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#E2E8FF]">
                {section.content.trim() || 'No details recorded yet.'}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {draftSections.map((section) => (
            <div key={section.id} className="ppt-glass-card rounded-2xl p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                <div className="flex flex-wrap items-center gap-3 flex-1 min-w-0">
                  <input
                    type="text"
                    aria-label="Section title"
                    value={section.title}
                    onChange={(e) => handleFieldChange(section.id, { title: e.target.value })}
                    className="bg-transparent text-sm font-semibold text-white border-b border-transparent focus:border-[#5CEEFF] outline-none min-w-[200px]"
                  />
                  <ProvenanceLabel tag={toProvenanceEnum(section.provenance, section.unconfirmedLabel)} />
                  {section.unconfirmedLabel && (
                    <span className="text-xs font-medium text-[#FCD34D]">
                      Unconfirmed — do not treat as finalized
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      handleFieldChange(
                        section.id,
                        {
                          unconfirmedLabel: !section.unconfirmedLabel,
                          provenance: !section.unconfirmedLabel ? 'To be confirmed' : 'Manual edit',
                        },
                        false
                      )
                    }
                    className="text-xs text-[#9AA6D3] hover:text-[#FCD34D] cursor-pointer"
                  >
                    {section.unconfirmedLabel ? 'Remove warning' : 'Mark unconfirmed'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveSection(section.id, section.title)}
                    aria-label={`Remove ${section.title}`}
                    className="text-[#9AA6D3] hover:text-[#FCA5A5] cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <textarea
                rows={Math.max(3, Math.min(8, section.content.split('\n').length + 1))}
                aria-label={`${section.title} content`}
                value={section.content}
                onChange={(e) => handleFieldChange(section.id, { content: e.target.value })}
                placeholder={`Write details for ${section.title}...`}
                className="w-full rounded-xl border border-white/15 bg-[#070426]/75 p-3.5 text-sm leading-relaxed text-white placeholder-[#8B96C4] focus:border-[#5CEEFF]"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
