import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, CheckSquare, FilePlus2, FileText } from 'lucide-react';
import { ActiveProjectsPage } from './components/app/ActiveProjectsPage';
import { AppShell } from './components/app/AppShell';
import { AuditResultsPage } from './components/app/AuditResultsPage';
import { DashboardPage } from './components/app/DashboardPage';
import { DeliverablesPage } from './components/app/DeliverablesPage';
import { HelpPage } from './components/app/HelpPage';
import { HistoryPage } from './components/app/HistoryPage';
import { NewAuditPage } from './components/app/NewAuditPage';
import { ProcessingView } from './components/app/ProcessingView';
import { ProjectBriefPage } from './components/app/ProjectBriefPage';
import { SettingsPage } from './components/app/SettingsPage';
import { ToastContainer } from './components/ui/Toast';
import {
  buildAuditRecordFromResponse,
  clearAllDemoData,
  fetchApiHealth,
  loadActivity,
  loadAudits,
  runBackendAudit,
  SAMPLE_REQUESTS,
  saveActivity,
  saveAudits,
} from './services/auditService';
import { loadPreferences, savePreferences } from './services/preferencesService';
import {
  ActivityEntry,
  AppRoute,
  AuditRecord,
  ToastMessage,
  WorkspacePreferences,
} from './types/app';

function parseInitialRoute(): AppRoute {
  if (typeof window === 'undefined') return '/dashboard';
  const raw = window.location.hash.replace(/^#/, '');
  if (
    raw === '/dashboard' ||
    raw === '/new-audit' ||
    raw === '/projects' ||
    raw === '/history' ||
    raw === '/settings' ||
    raw === '/help' ||
    raw.startsWith('/results/') ||
    raw.startsWith('/brief/') ||
    raw.startsWith('/deliverables/')
  ) {
    return raw as AppRoute;
  }
  return '/dashboard';
}

export default function App() {
  const [currentRoute, setCurrentRoute] = useState<AppRoute>(parseInitialRoute);
  const [preferences, setPreferences] = useState<WorkspacePreferences>(loadPreferences);
  const [audits, setAudits] = useState<AuditRecord[]>(loadAudits);
  const [activity, setActivity] = useState<ActivityEntry[]>(loadActivity);
  const [isAuditing, setIsAuditing] = useState(false);
  const [auditingName, setAuditingName] = useState('');
  const [auditError, setAuditError] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [draftRequest, setDraftRequest] = useState('');
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback(
    (type: ToastMessage['type'], title: string, description?: string) => {
      const id = `tst_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
      setToasts((prev) => [...prev, { id, type, title, description }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3500);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    saveAudits(audits);
  }, [audits]);

  useEffect(() => {
    saveActivity(activity);
  }, [activity]);

  useEffect(() => {
    fetchApiHealth().then((health) => {
      if (health.ok) setAiConfigured(health.aiConfigured);
    });
  }, []);

  useEffect(() => {
    const onHash = () => {
      setCurrentRoute(parseInitialRoute());
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const navigate = useCallback((route: AppRoute) => {
    setCurrentRoute(route);
    if (typeof window !== 'undefined') {
      const nextHash = route === '/dashboard' ? '#/dashboard' : `#${route}`;
      if (window.location.hash !== nextHash) {
        window.history.pushState(null, '', nextHash);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const pushActivity = useCallback((action: string, projectTitle: string, auditId?: string) => {
    const entry: ActivityEntry = {
      id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      auditId,
      action,
      projectTitle,
      timestamp: new Date().toISOString(),
    };
    setActivity((prev) => [entry, ...prev].slice(0, 20));
  }, []);

  const handleRunNewAudit = async (projectName: string, rawRequest: string) => {
    if (isAuditing) return;
    setDraftName(projectName);
    setDraftRequest(rawRequest);
    setAuditingName(projectName || rawRequest.slice(0, 42));
    setAuditError(null);
    setIsAuditing(true);

    try {
      const response = await runBackendAudit({ request: rawRequest });
      const created = buildAuditRecordFromResponse(projectName, rawRequest, response, 'api');
      setAudits((prev) => [created, ...prev]);
      pushActivity('Completed grounded audit', created.projectName, created.id);
      setDraftName('');
      setDraftRequest('');
      notify('success', 'Audit verified', `${created.projectName} is ready for review.`);
      navigate(`/results/${created.id}`);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'The AI service failed. Please try again.';
      setAuditError(message);
      notify('error', 'Audit failed', message);
    } finally {
      setIsAuditing(false);
      setAuditingName('');
    }
  };

  const handleTryExample = () => {
    const sample = SAMPLE_REQUESTS[0];
    setDraftName(sample.name);
    setDraftRequest(sample.text);
    setAuditError(null);
    navigate('/new-audit');
  };

  const handleOpenSample = (sample: { name: string; text: string }) => {
    setDraftName(sample.name);
    setDraftRequest(sample.text);
    setAuditError(null);
    navigate('/new-audit');
  };

  const handleQuickAudit = (projectName: string, rawRequest: string) => {
    setDraftName(projectName);
    setDraftRequest(rawRequest);
    setAuditError(null);
    navigate('/new-audit');
    void handleRunNewAudit(projectName, rawRequest);
  };

  const handleUpdateAudit = (updated: AuditRecord, activityAction?: string) => {
    setAudits((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
    if (activityAction) {
      pushActivity(activityAction, updated.projectName, updated.id);
    }
  };

  const handleDeleteAudit = (id: string) => {
    const target = audits.find((a) => a.id === id);
    setAudits((prev) => prev.filter((a) => a.id !== id));
    if (target) {
      pushActivity('Deleted project', target.projectName);
      notify('info', `Deleted "${target.projectName}"`);
      if (
        currentRoute === `/results/${id}` ||
        currentRoute === `/brief/${id}` ||
        currentRoute === `/deliverables/${id}`
      ) {
        navigate('/history');
      }
    }
  };

  const handleUpdatePreferences = (next: WorkspacePreferences) => {
    setPreferences(next);
    savePreferences(next);
    notify('success', 'Preferences saved');
  };

  const handleClearDemoData = () => {
    const fresh = clearAllDemoData();
    setAudits(fresh.audits);
    setActivity(fresh.activity);
    notify('info', 'All saved audits cleared');
  };

  // Resolve active project from dedicated routes
  const resultsId = currentRoute.startsWith('/results/') ? currentRoute.replace('/results/', '') : null;
  const briefId = currentRoute.startsWith('/brief/') ? currentRoute.replace('/brief/', '') : null;
  const deliverablesId = currentRoute.startsWith('/deliverables/')
    ? currentRoute.replace('/deliverables/', '')
    : null;
  const activeAuditId = resultsId || briefId || deliverablesId;
  const activeAudit = activeAuditId ? audits.find((a) => a.id === activeAuditId) ?? null : null;
  const latestAudit =
    audits.length > 0
      ? [...audits].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]
      : null;
  const sidebarProject = activeAudit ?? latestAudit;

  // Compute contextual top header title, subtitle & actions
  let pageTitle = 'Dashboard';
  let pageSubtitle: string | undefined = 'Overview of your grounded intake audits';
  let headerActions: React.ReactNode = (
    <button
      type="button"
      onClick={() => navigate('/new-audit')}
      className="glossy-cta inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer"
    >
      <FilePlus2 className="h-3.5 w-3.5" />
      <span>New Audit</span>
    </button>
  );

  if (currentRoute === '/new-audit') {
    pageTitle = 'New Audit';
    pageSubtitle = isAuditing ? 'Running server verification' : 'Paste an incoming client request';
    headerActions = null;
  } else if (currentRoute === '/projects') {
    pageTitle = 'Active Projects';
    pageSubtitle = `${audits.length} project${audits.length === 1 ? '' : 's'} — jump into Results, Brief, or Deliverables`;
  } else if (resultsId) {
    pageTitle = activeAudit ? activeAudit.projectName : 'Audit Results';
    pageSubtitle = 'Audit Results · Confirmed, Unclear & Missing evidence';
    headerActions = activeAudit ? (
      <>
        <button
          type="button"
          onClick={() => navigate(`/deliverables/${activeAudit.id}`)}
          className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/[0.06] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-white/[0.14] whitespace-nowrap cursor-pointer"
        >
          <CheckSquare className="h-3.5 w-3.5 text-[#5CEEFF]" />
          <span>Deliverables</span>
        </button>
        <button
          type="button"
          onClick={() => navigate(`/brief/${activeAudit.id}`)}
          className="glossy-cta inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer"
        >
          <FileText className="h-3.5 w-3.5" />
          <span>View / Edit Brief</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </>
    ) : null;
  } else if (briefId) {
    pageTitle = activeAudit ? activeAudit.projectName : 'Project Brief';
    pageSubtitle = 'Editable Project Brief Document';
    headerActions = activeAudit ? (
      <button
        type="button"
        onClick={() => navigate(`/deliverables/${activeAudit.id}`)}
        className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/[0.06] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-white/[0.14] whitespace-nowrap cursor-pointer"
      >
        <CheckSquare className="h-3.5 w-3.5 text-[#5CEEFF]" />
        <span>Deliverables</span>
      </button>
    ) : null;
  } else if (deliverablesId) {
    pageTitle = activeAudit ? activeAudit.projectName : 'Deliverables';
    pageSubtitle = '7-Category Deliverables Checklist';
    headerActions = activeAudit ? (
      <button
        type="button"
        onClick={() => navigate(`/brief/${activeAudit.id}`)}
        className="glossy-cta inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer"
      >
        <FileText className="h-3.5 w-3.5" />
        <span>Project Brief</span>
      </button>
    ) : null;
  } else if (currentRoute === '/history') {
    pageTitle = 'History';
    pageSubtitle = `${audits.length} saved project audit${audits.length === 1 ? '' : 's'}`;
  } else if (currentRoute === '/settings') {
    pageTitle = 'Settings';
    pageSubtitle = 'Workspace preferences and local storage';
    headerActions = null;
  } else if (currentRoute === '/help') {
    pageTitle = 'Help & Resources';
    pageSubtitle = 'Guide to grounded intake auditing';
    headerActions = null;
  }

  const renderMissingProject = () => (
    <div className="ppt-glass-card rounded-2xl p-12 text-center">
      <h2 className="text-lg font-semibold text-white">Project not found</h2>
      <p className="mt-2 text-sm text-[#9AA6D3]">
        This audit may have been deleted from your browser storage.
      </p>
      <button
        type="button"
        onClick={() => navigate('/history')}
        className="glossy-cta mt-6 rounded-full px-5 py-2.5 text-xs font-semibold cursor-pointer"
      >
        Go to History
      </button>
    </div>
  );

  return (
    <>
      <AppShell
        currentRoute={currentRoute}
        pageTitle={pageTitle}
        pageSubtitle={pageSubtitle}
        headerActions={headerActions}
        activeAudit={sidebarProject}
        reducedGlow={preferences.reducedAmbientGlow}
        onNavigate={navigate}
      >
        {aiConfigured === false && (currentRoute === '/dashboard' || currentRoute === '/new-audit') && (
          <div
            role="status"
            className="mb-6 rounded-2xl border border-[#FBBF24]/45 bg-[#FBBF24]/12 px-5 py-3.5 text-xs text-[#FEF3C7]"
          >
            Live AI auditing needs <span className="font-mono">GEMINI_API_KEY</span> configured in server secrets. You can still browse sample audits, edit briefs, and manage deliverables right away.
          </div>
        )}

        {currentRoute === '/dashboard' && (
          <DashboardPage
            builderName={preferences.builderName}
            audits={audits}
            activity={activity}
            onNavigate={navigate}
            onTryExample={handleTryExample}
            onQuickAudit={handleQuickAudit}
            onOpenSample={handleOpenSample}
          />
        )}

        {currentRoute === '/new-audit' &&
          (isAuditing ? (
            <ProcessingView projectName={auditingName} />
          ) : (
            <NewAuditPage
              key={`${draftName}-${draftRequest.length}`}
              isProcessing={isAuditing}
              initialProjectName={draftName}
              initialRequestText={draftRequest}
              processingError={auditError}
              onClearError={() => setAuditError(null)}
              onRunAudit={handleRunNewAudit}
              onCancel={() => {
                setAuditError(null);
                navigate('/dashboard');
              }}
            />
          ))}

        {currentRoute === '/projects' && (
          <ActiveProjectsPage
            audits={audits}
            activeAuditId={sidebarProject?.id ?? null}
            onNavigate={navigate}
          />
        )}

        {resultsId &&
          (activeAudit ? (
            <AuditResultsPage
              key={activeAudit.id}
              audit={activeAudit}
              onUpdateAudit={handleUpdateAudit}
              onNavigate={navigate}
              onNotify={notify}
            />
          ) : (
            renderMissingProject()
          ))}

        {briefId &&
          (activeAudit ? (
            <ProjectBriefPage
              key={activeAudit.id}
              audit={activeAudit}
              onUpdateAudit={handleUpdateAudit}
              onNavigate={navigate}
              onNotify={notify}
            />
          ) : (
            renderMissingProject()
          ))}

        {deliverablesId &&
          (activeAudit ? (
            <DeliverablesPage
              key={activeAudit.id}
              audit={activeAudit}
              onUpdateAudit={handleUpdateAudit}
              onNavigate={navigate}
              onNotify={notify}
            />
          ) : (
            renderMissingProject()
          ))}

        {currentRoute === '/history' && (
          <HistoryPage
            audits={audits}
            onDeleteAudit={handleDeleteAudit}
            onNavigate={navigate}
          />
        )}

        {currentRoute === '/settings' && (
          <SettingsPage
            preferences={preferences}
            onUpdatePreferences={handleUpdatePreferences}
            onClearDemoData={handleClearDemoData}
          />
        )}

        {currentRoute === '/help' && <HelpPage onNavigate={navigate} />}
      </AppShell>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
