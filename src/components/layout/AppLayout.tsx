import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  CheckSquare,
  Compass,
  GitBranch,
  History,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PauseCircle,
  PlayCircle,
  Plug,
  Plus,
  RotateCcw,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { Tooltip } from '../ui/Tooltip';
import { NewRequestModal } from '../requests/NewRequestModal';
import { GuidedTour } from './GuidedTour';
import type { UserRole } from '../../types';
import { cn, formatRelativeTime } from '../../utils/format';

export function AppLayout({ children }: { children: React.ReactNode }) {
  const {
    state,
    currentUser,
    permissions,
    signInAsRole,
    signOut,
    pauseAutomation,
    resumeAutomation,
    updatePreferences,
    resetDemo,
    openTour,
    pushToast,
  } = useApp();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [newRequestOpen, setNewRequestOpen] = useState(false);
  const [pauseModalOpen, setPauseModalOpen] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [pauseReason, setPauseReason] = useState('');

  const pendingApprovalsCount = state.requests.filter((r) => r.status === 'Pending Approval').length;
  const disconnectedCount = state.integrations.filter((i) => !i.connected).length;

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/requests', label: 'Requests', icon: Inbox, badge: state.requests.filter((r) => r.status === 'Processing').length || undefined },
    { to: '/approvals', label: 'Approvals', icon: CheckSquare, badge: pendingApprovalsCount || undefined },
    { to: '/workflows', label: 'Workflows', icon: GitBranch },
    { to: '/integrations', label: 'Integrations', icon: Plug, alertDot: disconnectedCount > 0 },
    { to: '/audit', label: 'Audit log', icon: History },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  const handleConfirmPause = () => {
    const res = pauseAutomation(pauseReason);
    if (!res.ok) {
      pushToast({ title: 'Not permitted', description: res.error, variant: 'error' });
      return;
    }
    setPauseReason('');
    setPauseModalOpen(false);
  };

  const handleRoleChange = (role: UserRole) => {
    signInAsRole(role);
  };

  const toggleTheme = () => {
    updatePreferences({ theme: state.preferences.theme === 'dark' ? 'light' : 'dark' });
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-5 h-16 border-b border-border-default">
        <Link to="/dashboard" className="flex items-center gap-2.5 group" onClick={() => setMobileMenuOpen(false)}>
          <div className="h-8 w-8 rounded-xl bg-accent text-accent-ink flex items-center justify-center shadow-sm">
            <Compass className="h-4 w-4" />
          </div>
          <div className="leading-tight">
            <p className="text-sm font-semibold text-ink tracking-tight">FlowPilot</p>
            <p className="text-[11px] text-ink-subtle">Ops Workspace</p>
          </div>
        </Link>
        <button
          type="button"
          className="lg:hidden p-1.5 rounded-lg text-ink-subtle hover:text-ink hover:bg-surface-subtle cursor-pointer"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="p-3">
        <Button className="w-full justify-center" onClick={() => { setNewRequestOpen(true); setMobileMenuOpen(false); }}>
          <Plus className="h-4 w-4" />
          New request
        </Button>
      </div>

      <nav className="flex-1 px-3 py-1 space-y-1 overflow-y-auto" aria-label="Main navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                cn(
                  'flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-accent-soft text-accent'
                    : 'text-ink-muted hover:bg-surface-subtle hover:text-ink'
                )
              }
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.badge === 'number' && (
                <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300 tabular-nums">
                  {item.badge}
                </span>
              )}
              {item.alertDot && (
                <span
                  className="h-2 w-2 rounded-full bg-amber-500 shrink-0"
                  aria-label="Disconnected integration"
                  title="One or more integrations are disconnected"
                />
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="p-3 border-t border-border-default space-y-2">
        <button
          type="button"
          onClick={() => { openTour(); setMobileMenuOpen(false); }}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-ink-muted hover:bg-surface-subtle hover:text-ink transition-colors cursor-pointer"
        >
          <Compass className="h-3.5 w-3.5" />
          Replay quick tour
        </button>

        <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-surface-subtle border border-border-default">
          <div className="h-8 w-8 rounded-full bg-accent-soft text-accent font-semibold text-xs flex items-center justify-center shrink-0">
            {currentUser?.avatarInitials ?? 'FP'}
          </div>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="text-xs font-semibold text-ink truncate">{currentUser?.name ?? 'Demo User'}</p>
            <p className="text-[11px] text-ink-subtle truncate">{currentUser?.role ?? 'Agent'}</p>
          </div>
          <Tooltip content="Back to landing page">
            <button
              type="button"
              onClick={() => { signOut(); navigate('/'); }}
              aria-label="Sign out to landing page"
              className="p-1.5 rounded-lg text-ink-subtle hover:text-ink hover:bg-surface cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </Tooltip>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas text-ink flex">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-accent focus:px-3 focus:py-2 focus:text-sm focus:text-accent-ink"
      >
        Skip to main content
      </a>

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-surface border-r border-border-default z-20">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-surface h-full shadow-xl z-10">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        {/* Persistent Top Header */}
        <header className="sticky top-0 z-10 h-16 bg-surface/90 backdrop-blur border-b border-border-default px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              className="lg:hidden p-2 -ml-2 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-subtle cursor-pointer"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-2 min-w-0">
              <label htmlFor="role-switcher" className="hidden sm:inline text-xs font-medium text-ink-subtle">
                Role
              </label>
              <select
                id="role-switcher"
                value={permissions.role}
                onChange={(e) => handleRoleChange(e.target.value as UserRole)}
                className="h-8 rounded-lg border border-border-default bg-surface-subtle px-2.5 text-xs font-semibold text-ink focus:border-accent focus:outline-none cursor-pointer"
                aria-label="Switch demo role"
              >
                <option value="Admin">Admin (full access)</option>
                <option value="Manager">Manager (up to $1,000)</option>
                <option value="Agent">Agent (view & notes)</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {permissions.canPauseAutomation && (
              state.automationPaused ? (
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => resumeAutomation()}
                >
                  <PlayCircle className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Resume automation</span>
                </Button>
              ) : (
                <Tooltip content="Stop all automatic refunds immediately">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setPauseModalOpen(true)}
                    className="border-amber-300 dark:border-amber-500/40 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-500/10"
                  >
                    <PauseCircle className="h-3.5 w-3.5" />
                    <span className="hidden md:inline">Pause all automation</span>
                  </Button>
                </Tooltip>
              )
            )}

            <Tooltip content="Reset all sample data and rules">
              <Button variant="ghost" size="sm" onClick={() => setResetModalOpen(true)} aria-label="Reset demo">
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Reset demo</span>
              </Button>
            </Tooltip>

            <Tooltip content={state.preferences.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}>
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle light and dark theme"
                className="h-8 w-8 rounded-lg border border-border-default bg-surface hover:bg-surface-subtle flex items-center justify-center text-ink-muted hover:text-ink cursor-pointer"
              >
                {state.preferences.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
            </Tooltip>
          </div>
        </header>

        {/* Global Paused Banner */}
        {state.automationPaused && (
          <div
            role="alert"
            className="bg-amber-50 dark:bg-amber-500/15 border-b border-amber-300 dark:border-amber-500/40 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5 text-sm text-amber-950 dark:text-amber-100">
              <PauseCircle className="h-5 w-5 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">All automation is paused</p>
                <p className="text-xs text-amber-800 dark:text-amber-200/90">
                  Paused by {state.automationPausedBy ?? 'Admin'} ({formatRelativeTime(state.automationPausedAt)}).
                  {state.automationPauseReason ? ` Reason: ${state.automationPauseReason}.` : ''}{' '}
                  New requests will wait for human approval instead of issuing automatic refunds.
                </p>
              </div>
            </div>
            {permissions.canPauseAutomation && (
              <Button size="sm" variant="outline" onClick={() => resumeAutomation()} className="border-amber-400 bg-surface">
                <PlayCircle className="h-3.5 w-3.5" />
                Resume now
              </Button>
            )}
          </div>
        )}

        {/* Disconnected Tools Alert Banner (compact) */}
        {disconnectedCount > 0 && !state.automationPaused && (
          <div className="bg-sky-50 dark:bg-sky-500/10 border-b border-sky-200 dark:border-sky-500/30 px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-sky-900 dark:text-sky-200">
            <span>
              <strong>{disconnectedCount} integration{disconnectedCount > 1 ? 's' : ''} disconnected.</strong>{' '}
              Requests that depend on offline tools will safely route to a person.
            </span>
            <Link to="/integrations" className="font-semibold underline underline-offset-2 hover:text-accent">
              Manage integrations
            </Link>
          </div>
        )}

        <main id="main-content" className="flex-1 w-full max-w-[1320px] mx-auto px-4 sm:px-6 py-6 sm:py-8">
          {children}
        </main>
      </div>

      {/* Modals */}
      <NewRequestModal open={newRequestOpen} onClose={() => setNewRequestOpen(false)} />
      <GuidedTour />

      <Modal
        open={pauseModalOpen}
        onClose={() => setPauseModalOpen(false)}
        title="Pause all automation?"
        description="This immediately stops FlowPilot from issuing automatic refunds. Incoming requests will still be read, checked, and queued for a person."
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setPauseModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleConfirmPause}>
              <PauseCircle className="h-4 w-4" />
              Yes, pause automation
            </Button>
          </>
        }
      >
        <div>
          <label htmlFor="pause-reason" className="block text-xs font-medium text-ink mb-1.5">
            Reason <span className="text-ink-subtle font-normal">(logged in Audit log)</span>
          </label>
          <input
            id="pause-reason"
            type="text"
            value={pauseReason}
            onChange={(e) => setPauseReason(e.target.value)}
            placeholder="e.g., Investigating Stripe billing delay"
            className="w-full h-9 rounded-lg border border-border-default bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none"
          />
        </div>
      </Modal>

      <Modal
        open={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        title="Reset demo workspace?"
        description="This clears your local changes and restores the original 20 sample requests, default refund rules, connected integrations, and users."
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setResetModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                resetDemo(true);
                setResetModalOpen(false);
                navigate('/dashboard');
              }}
            >
              <RotateCcw className="h-4 w-4" />
              Reset demo
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-muted">
          You will stay signed in as <strong>{permissions.role}</strong>. This action is recorded in the fresh audit log.
        </p>
      </Modal>
    </div>
  );
}
