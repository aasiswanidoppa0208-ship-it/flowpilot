import { useState } from 'react';
import {
  Compass,
  Database,
  Lock,
  Moon,
  RotateCcw,
  Sun,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { supabaseProjectUrl } from '../services';
import { Card, CardHeader } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import type { UserRole } from '../types';
import { formatRelativeTime } from '../utils/format';

export function SettingsPage() {
  const {
    state,
    currentUser,
    permissions,
    addUser,
    updateUserRole,
    toggleUserActive,
    updatePreferences,
    resetDemo,
    openTour,
    pushToast,
    supabaseStatus,
    supabaseError,
  } = useApp();

  const [inviteOpen, setInviteOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('Agent');
  const [error, setError] = useState('');

  const handleAddUser = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addUser({ name: newName, email: newEmail, role: newRole, title: newTitle });
    if (!res.ok) {
      setError(res.error ?? 'Could not add user.');
      return;
    }
    setNewName('');
    setNewEmail('');
    setNewTitle('');
    setNewRole('Agent');
    setError('');
    setInviteOpen(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink">Settings</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Manage team members, roles, workspace preferences, and demo controls.
        </p>
      </div>

      {/* Team & Roles */}
      <Card className="overflow-hidden">
        <CardHeader
          title="Users & roles"
          description="Admin: everything · Manager: approve up to $1,000, edit rules, pause automation · Agent: create requests & add notes."
          action={
            permissions.canManageUsers ? (
              <Button size="sm" onClick={() => setInviteOpen(true)}>
                <UserPlus className="h-3.5 w-3.5" />
                Add user
              </Button>
            ) : (
              <Badge tone="neutral">
                <Lock className="h-3 w-3" />
                Admin only to edit
              </Badge>
            )
          }
        />
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-y border-border-default bg-surface-subtle/60 text-xs font-semibold text-ink-subtle">
                <th className="py-2.5 pl-6 pr-3">Member</th>
                <th className="py-2.5 px-3">Role</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Last active</th>
                <th className="py-2.5 pl-3 pr-6 text-right">Access</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-default">
              {state.users.map((user) => (
                <tr key={user.id} className="hover:bg-surface-subtle/40">
                  <td className="py-3 pl-6 pr-3">
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-full bg-accent-soft text-accent text-xs font-semibold flex items-center justify-center shrink-0">
                        {user.avatarInitials}
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-ink">
                          {user.name}{' '}
                          {user.id === currentUser?.id && (
                            <span className="text-accent font-normal">(you)</span>
                          )}
                        </p>
                        <p className="text-[11px] text-ink-subtle">
                          {user.title} · {user.email}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <select
                      value={user.role}
                      disabled={!permissions.canManageUsers}
                      aria-label={`Role for ${user.name}`}
                      onChange={(e) => {
                        const res = updateUserRole(user.id, e.target.value as UserRole);
                        if (!res.ok) pushToast({ title: 'Not permitted', description: res.error, variant: 'error' });
                      }}
                      className="h-8 rounded-lg border border-border-default bg-surface px-2 text-xs font-medium text-ink focus:border-accent focus:outline-none disabled:opacity-60"
                    >
                      <option value="Admin">Admin</option>
                      <option value="Manager">Manager</option>
                      <option value="Agent">Agent</option>
                    </select>
                  </td>
                  <td className="py-3 px-3">
                    <Badge tone={user.active ? 'success' : 'neutral'}>
                      {user.active ? 'Active' : 'Disabled'}
                    </Badge>
                  </td>
                  <td className="py-3 px-3 text-xs text-ink-subtle whitespace-nowrap">
                    {formatRelativeTime(user.lastActiveAt)}
                  </td>
                  <td className="py-3 pl-3 pr-6 text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={!permissions.canManageUsers || user.id === currentUser?.id}
                      onClick={() => toggleUserActive(user.id)}
                    >
                      {user.active ? 'Disable' : 'Enable'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Workspace Preferences */}
      <Card>
        <CardHeader
          title="Workspace preferences"
          description="Preferences save automatically to localStorage."
        />
        <div className="px-6 pb-6 grid md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div>
              <label htmlFor="pref-name" className="block text-xs font-medium text-ink mb-1">
                Workspace name
              </label>
              <input
                id="pref-name"
                type="text"
                disabled={!permissions.canEditSettings}
                value={state.preferences.workspaceName}
                onChange={(e) => updatePreferences({ workspaceName: e.target.value })}
                className="w-full h-9 rounded-lg border border-border-default bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none disabled:opacity-60"
              />
            </div>
            <div>
              <label htmlFor="pref-sla" className="block text-xs font-medium text-ink mb-1">
                SLA target (hours)
              </label>
              <input
                id="pref-sla"
                type="number"
                min="1"
                max="72"
                disabled={!permissions.canEditSettings}
                value={state.preferences.slaTargetHours}
                onChange={(e) =>
                  updatePreferences({ slaTargetHours: Math.max(1, Number(e.target.value) || 4) })
                }
                className="w-32 h-9 rounded-lg border border-border-default bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none disabled:opacity-60"
              />
            </div>
          </div>

          <div className="space-y-4">
            <label className="flex items-start justify-between gap-4 cursor-pointer">
              <div>
                <p className="text-sm font-medium text-ink">Auto-draft customer replies</p>
                <p className="text-xs text-ink-subtle">
                  Prepare a plain-language reply at the end of every agent run.
                </p>
              </div>
              <input
                type="checkbox"
                checked={state.preferences.autoDraftReplies}
                disabled={!permissions.canEditSettings}
                onChange={(e) => updatePreferences({ autoDraftReplies: e.target.checked })}
                className="mt-1 h-4 w-4 accent-teal-700"
              />
            </label>

            <label className="flex items-start justify-between gap-4 cursor-pointer">
              <div>
                <p className="text-sm font-medium text-ink">Approval alerts</p>
                <p className="text-xs text-ink-subtle">
                  Highlight requests needing Manager or Admin review.
                </p>
              </div>
              <input
                type="checkbox"
                checked={state.preferences.emailNotifications}
                onChange={(e) => updatePreferences({ emailNotifications: e.target.checked })}
                className="mt-1 h-4 w-4 accent-teal-700"
              />
            </label>

            <div className="flex items-center justify-between gap-4 pt-2 border-t border-border-default">
              <div>
                <p className="text-sm font-medium text-ink">Appearance</p>
                <p className="text-xs text-ink-subtle">Switch between calm light and dark modes.</p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  updatePreferences({
                    theme: state.preferences.theme === 'dark' ? 'light' : 'dark',
                  })
                }
              >
                {state.preferences.theme === 'dark' ? (
                  <>
                    <Sun className="h-3.5 w-3.5" /> Light mode
                  </>
                ) : (
                  <>
                    <Moon className="h-3.5 w-3.5" /> Dark mode
                  </>
                )}
              </Button>
            </div>
          </div>
        </div>
      </Card>

      {/* Database Connection */}
      <Card className="p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-xl bg-accent-soft text-accent border border-accent/20 flex items-center justify-center shrink-0">
            <Database className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-ink">Supabase database</h2>
            <p className="mt-0.5 text-xs text-ink-subtle">
              {supabaseStatus === 'connected'
                ? `Connected live to ${supabaseProjectUrl ?? 'Supabase Postgres'}`
                : supabaseStatus === 'syncing'
                ? 'Syncing workspace data with Supabase…'
                : supabaseStatus === 'error'
                ? `Sync error (${supabaseError ?? 'unreachable'}) — using browser fallback`
                : 'Running in local browser storage mode (no VITE_SUPABASE_URL set)'}
            </p>
          </div>
        </div>
        <Badge
          tone={
            supabaseStatus === 'connected'
              ? 'success'
              : supabaseStatus === 'syncing'
              ? 'info'
              : supabaseStatus === 'error'
              ? 'danger'
              : 'neutral'
          }
        >
          {supabaseStatus === 'connected'
            ? 'Connected'
            : supabaseStatus === 'syncing'
            ? 'Syncing…'
            : supabaseStatus === 'error'
            ? 'Fallback mode'
            : 'Local only'}
        </Badge>
      </Card>

      {/* Demo Controls */}
      <Card className="p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-ink">Demo controls</h2>
          <p className="mt-0.5 text-xs text-ink-subtle">
            Replay the quick walkthrough or restore the original 20 sample requests and rules.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="outline" size="sm" onClick={openTour}>
            <Compass className="h-3.5 w-3.5" />
            Replay tour
          </Button>
          <Button variant="secondary" size="sm" onClick={() => resetDemo(true)}>
            <RotateCcw className="h-3.5 w-3.5" />
            Reset demo data
          </Button>
        </div>
      </Card>

      {/* Add User Modal */}
      <Modal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Add team member"
        description="Add a demo user and choose their permission level."
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setInviteOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleAddUser}>Add user</Button>
          </>
        }
      >
        <form onSubmit={handleAddUser} className="space-y-3.5">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}
          <div>
            <label htmlFor="usr-name" className="block text-xs font-medium text-ink mb-1">
              Full name
            </label>
            <input
              id="usr-name"
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full h-9 rounded-lg border border-border-default bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="usr-email" className="block text-xs font-medium text-ink mb-1">
              Email
            </label>
            <input
              id="usr-email"
              type="email"
              required
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              className="w-full h-9 rounded-lg border border-border-default bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="usr-title" className="block text-xs font-medium text-ink mb-1">
              Job title
            </label>
            <input
              id="usr-title"
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g., Operations Lead"
              className="w-full h-9 rounded-lg border border-border-default bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="usr-role" className="block text-xs font-medium text-ink mb-1">
              Role
            </label>
            <select
              id="usr-role"
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as UserRole)}
              className="w-full h-9 rounded-lg border border-border-default bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none"
            >
              <option value="Admin">Admin</option>
              <option value="Manager">Manager</option>
              <option value="Agent">Agent</option>
            </select>
          </div>
        </form>
      </Modal>
    </div>
  );
}
