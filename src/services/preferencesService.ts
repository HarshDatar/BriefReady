import { WorkspacePreferences } from '../types/app';

const PREFS_KEY = 'briefready_workspace_prefs_v2';

const DEFAULT_PREFS: WorkspacePreferences = {
  builderName: 'Builder',
  studioName: '',
  defaultExportFormat: 'pdf',
  strictQuoteVerification: true,
  showUnconfirmedWarning: true,
  reducedAmbientGlow: false,
};

export function loadPreferences(): WorkspacePreferences {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<WorkspacePreferences>) };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePreferences(prefs: WorkspacePreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors gracefully
  }
}
