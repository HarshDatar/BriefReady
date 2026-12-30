import { useState } from 'react';
import {
  CheckSquare,
  ClipboardCheck,
  FilePlus2,
  FileText,
  FolderKanban,
  HelpCircle,
  History,
  LayoutDashboard,
  Menu,
  Settings,
  X,
} from 'lucide-react';
import { AppRoute, AuditRecord } from '../../types/app';

interface AppShellProps {
  currentRoute: AppRoute;
  pageTitle: string;
  pageSubtitle?: string;
  headerActions?: React.ReactNode;
  activeAudit?: AuditRecord | null;
  reducedGlow?: boolean;
  onNavigate: (route: AppRoute) => void;
  children: React.ReactNode;
}

const PRIMARY_NAV: {
  route: AppRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { route: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { route: '/new-audit', label: 'New Audit', icon: FilePlus2 },
  { route: '/projects', label: 'Active Projects', icon: FolderKanban },
  { route: '/history', label: 'History', icon: History },
  { route: '/settings', label: 'Settings', icon: Settings },
  { route: '/help', label: 'Help & Resources', icon: HelpCircle },
];

export function AppShell({
  currentRoute,
  pageTitle,
  pageSubtitle,
  headerActions,
  activeAudit,
  reducedGlow = false,
  onNavigate,
  children,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (route: AppRoute) => {
    setMobileOpen(false);
    onNavigate(route);
  };

  const renderSidebarContent = () => (
    <>
      <div className="flex h-16 items-center px-6 border-b border-white/12">
        <button
          type="button"
          onClick={() => handleNav('/dashboard')}
          className="font-display text-base font-bold tracking-[0.06em] text-glossy cursor-pointer whitespace-nowrap"
        >
          BRIEFREADY
        </button>
      </div>

      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-4 py-5 space-y-6">
        <div className="space-y-1">
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            const active = currentRoute === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNav(item.route)}
                className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-[#38E4F5]/20 to-[#4332DF]/40 text-white border border-white/25'
                    : 'text-[#C2CBEA] border border-transparent hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#5CEEFF]' : 'text-[#8B96C4]'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Active Project quick navigation (always visible when projects exist) */}
        {activeAudit && (
          <div className="border-t border-white/12 pt-5">
            <div className="flex items-center justify-between gap-2 px-3.5 pb-2">
              <p className="text-[11px] font-medium text-[#8B96C4] truncate">
                Active project
              </p>
              <button
                type="button"
                onClick={() => handleNav('/projects')}
                className="text-[11px] font-medium text-[#7CF5FF] hover:underline cursor-pointer shrink-0"
              >
                Switch
              </button>
            </div>
            <p className="px-3.5 pb-3 text-xs font-semibold text-white truncate" title={activeAudit.projectName}>
              {activeAudit.projectName}
            </p>
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => handleNav(`/results/${activeAudit.id}`)}
                className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  currentRoute === `/results/${activeAudit.id}`
                    ? 'bg-white/14 text-[#5CEEFF]'
                    : 'text-[#C2CBEA] hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                <ClipboardCheck className="h-3.5 w-3.5 shrink-0" />
                <span>Audit Results</span>
              </button>
              <button
                type="button"
                onClick={() => handleNav(`/brief/${activeAudit.id}`)}
                className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  currentRoute === `/brief/${activeAudit.id}`
                    ? 'bg-white/14 text-[#5CEEFF]'
                    : 'text-[#C2CBEA] hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                <FileText className="h-3.5 w-3.5 shrink-0" />
                <span>Project Brief</span>
              </button>
              <button
                type="button"
                onClick={() => handleNav(`/deliverables/${activeAudit.id}`)}
                className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                  currentRoute === `/deliverables/${activeAudit.id}`
                    ? 'bg-white/14 text-[#5CEEFF]'
                    : 'text-[#C2CBEA] hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                <CheckSquare className="h-3.5 w-3.5 shrink-0" />
                <span>Deliverables</span>
              </button>
            </div>
          </div>
        )}
      </nav>

      <div className="border-t border-white/12 px-6 py-4">
        <p className="text-[11px] leading-relaxed text-[#8B96C4]">
          Grounded Intake Auditor · Stored locally in browser
        </p>
      </div>
    </>
  );

  return (
    <div
      className={`${
        reducedGlow ? 'bg-[#060322]' : 'ppt-cover-backdrop'
      } relative min-h-screen flex text-[#F2F5FF]`}
    >
      {!reducedGlow && (
        <>
          <div className="ppt-fluted-panels fixed inset-0 z-0" aria-hidden="true" />
          <div className="ppt-grain fixed inset-0 z-0" aria-hidden="true" />
        </>
      )}

      {/* Persistent Desktop Left Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-white/18 bg-[#090624]/56 backdrop-blur-2xl lg:flex">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Collapsible Sidebar Drawer (no bottom nav!) */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative flex h-full w-72 max-w-[85vw] flex-col border-r border-white/18 bg-[#090624]/92 backdrop-blur-2xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/20 text-white"
            >
              <X className="h-4 w-4" />
            </button>
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Right Main Area: Top Header + Dedicated Content Area */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-white/18 bg-[#090624]/44 backdrop-blur-2xl">
          <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-4 px-5 py-3 sm:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/20 text-white lg:hidden cursor-pointer"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate font-display text-glossy text-base font-bold tracking-[0.02em] sm:text-lg">
                  {pageTitle}
                </h1>
                {pageSubtitle && (
                  <p className="truncate text-xs text-[#9AA6D3]">{pageSubtitle}</p>
                )}
              </div>
            </div>

            {headerActions && (
              <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                {headerActions}
              </div>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-7 sm:px-8 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
