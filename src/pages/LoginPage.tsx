import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Compass, Shield, UserCheck, Users } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { UserRole } from '../types';

const ROLE_OPTIONS: {
  role: UserRole;
  name: string;
  title: string;
  icon: typeof Shield;
  summary: string;
  perks: string[];
}[] = [
  {
    role: 'Admin',
    name: 'Maya Patel',
    title: 'VP of Operations',
    icon: Shield,
    summary: 'Full access to everything in FlowPilot.',
    perks: [
      'Approve, edit, or reject refunds of any amount',
      'Edit workflow rules & pause all automation',
      'Connect or disconnect integrations',
      'Manage team users and roles',
    ],
  },
  {
    role: 'Manager',
    name: 'David Kim',
    title: 'Support Operations Manager',
    icon: UserCheck,
    summary: 'Day-to-day oversight of approvals and rules.',
    perks: [
      'Approve, edit, or reject refunds up to $1,000',
      'Over $1,000 is locked for Admin approval',
      'Edit workflow rules & pause automation',
      'View integrations and audit log',
    ],
  },
  {
    role: 'Agent',
    name: 'Sofia Alvarez',
    title: 'Customer Support Specialist',
    icon: Users,
    summary: 'Handles incoming requests and notes.',
    perks: [
      'Create new requests and watch agent steps',
      'View requests, timelines, and drafted replies',
      'Add internal notes for reviewers',
      'Cannot approve refunds or change rules',
    ],
  },
];

export function LoginPage() {
  const { signInAsRole } = useApp();
  const navigate = useNavigate();

  const handleSelect = (role: UserRole) => {
    signInAsRole(role);
    navigate('/dashboard');
  };

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      <header className="h-16 px-5 border-b border-border-default bg-surface flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2 text-sm text-ink-muted hover:text-ink">
          <ArrowLeft className="h-4 w-4" />
          Back to overview
        </Link>
        <div className="flex items-center gap-2">
          <div className="h-7 w-7 rounded-lg bg-accent text-accent-ink flex items-center justify-center">
            <Compass className="h-3.5 w-3.5" />
          </div>
          <span className="text-sm font-semibold">FlowPilot Demo</span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-4xl">
          <div className="text-center max-w-xl mx-auto">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
              Choose a role to enter the demo
            </h1>
            <p className="mt-2 text-sm text-ink-muted">
              No password needed. You can switch between Admin, Manager, and Agent anytime from the top bar.
            </p>
          </div>

          <div className="mt-8 grid md:grid-cols-3 gap-4">
            {ROLE_OPTIONS.map((option) => {
              const Icon = option.icon;
              return (
                <button
                  key={option.role}
                  type="button"
                  onClick={() => handleSelect(option.role)}
                  className="text-left group rounded-2xl border border-border-default bg-surface p-6 hover:border-accent hover:shadow-md transition-all flex flex-col h-full cursor-pointer"
                >
                  <div className="h-10 w-10 rounded-xl bg-accent-soft text-accent flex items-center justify-center">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="mt-4">
                    <span className="text-xs font-semibold uppercase tracking-wide text-accent">
                      {option.role}
                    </span>
                    <h2 className="mt-1 text-base font-semibold text-ink">{option.name}</h2>
                    <p className="text-xs text-ink-subtle">{option.title}</p>
                    <p className="mt-2 text-sm text-ink-muted">{option.summary}</p>
                  </div>
                  <ul className="mt-4 space-y-2 text-xs text-ink-muted flex-1">
                    {option.perks.map((perk) => (
                      <li key={perk} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-accent shrink-0" />
                        <span>{perk}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-6 pt-4 border-t border-border-default flex items-center justify-between text-sm font-medium text-accent">
                    <span>Enter as {option.role}</span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}
