import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Compass,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  UserCheck,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Button } from '../components/ui/Button';
import type { UserRole } from '../types';

export function LandingPage() {
  const { state, signInAsRole, updatePreferences } = useApp();
  const navigate = useNavigate();

  const startDemo = (role?: UserRole) => {
    if (role) {
      signInAsRole(role);
      navigate('/dashboard');
    } else {
      navigate('/login');
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {/* Top Navbar */}
      <header className="sticky top-0 z-20 bg-surface/85 backdrop-blur border-b border-border-default">
        <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-xl bg-accent text-accent-ink flex items-center justify-center shadow-sm">
              <Compass className="h-4 w-4" />
            </div>
            <span className="text-base font-semibold tracking-tight text-ink">FlowPilot</span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm text-ink-muted">
            <a href="#problem" className="hover:text-ink transition-colors">The problem</a>
            <a href="#how-it-works" className="hover:text-ink transition-colors">How it works</a>
            <a href="#benefits" className="hover:text-ink transition-colors">Benefits</a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => updatePreferences({ theme: state.preferences.theme === 'dark' ? 'light' : 'dark' })}
              aria-label="Toggle theme"
              className="h-9 w-9 rounded-lg border border-border-default bg-surface hover:bg-surface-subtle flex items-center justify-center text-ink-muted hover:text-ink cursor-pointer"
            >
              {state.preferences.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <Button size="sm" onClick={() => startDemo()}>
              Try the demo
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="max-w-6xl mx-auto px-5 pt-16 pb-20 sm:pt-24 sm:pb-24">
          <div className="max-w-3xl mx-auto text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-accent/25 bg-accent-soft px-3.5 py-1 text-xs font-medium text-accent mb-6">
              <Sparkles className="h-3.5 w-3.5" />
              Built for operations & customer support teams
            </div>
            <h1 className="text-4xl sm:text-5xl lg:text-[56px] font-bold tracking-tight text-ink leading-[1.08]">
              Routine requests handled.
              <br />
              <span className="text-accent">Risky decisions always yours.</span>
            </h1>
            <p className="mt-5 text-base sm:text-lg text-ink-muted max-w-2xl mx-auto leading-relaxed">
              FlowPilot is an AI workspace that reads incoming customer requests, checks your connected
              CRM, helpdesk, and payment tools, follows your plain-language rules, and asks a person
              before taking sensitive actions.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Button size="lg" onClick={() => startDemo('Admin')}>
                Try the demo
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button size="lg" variant="outline" onClick={() => startDemo()}>
                Choose a demo role
              </Button>
            </div>
            <p className="mt-4 text-xs text-ink-subtle">
              Interactive workspace with 20 sample requests · Saved locally · No account required
            </p>
          </div>

          {/* Calm Preview Card */}
          <div className="mt-14 max-w-4xl mx-auto rounded-2xl border border-border-default bg-surface p-5 sm:p-7 shadow-[0_8px_30px_rgba(15,23,42,0.06)]">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-border-default">
              <div>
                <p className="text-xs font-medium text-ink-subtle">Live example · Refund request</p>
                <p className="text-sm font-semibold text-ink mt-0.5">
                  REQ-1007 · Refund annual workspace add-on ($420.00)
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 dark:bg-amber-500/15 dark:border-amber-500/30 dark:text-amber-300 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                <Clock className="h-3 w-3" />
                Waiting for Manager approval
              </span>
            </div>
            <div className="mt-5 grid sm:grid-cols-4 gap-3 text-xs">
              {[
                { step: '1. HubSpot CRM', value: 'Enterprise VIP', status: 'Verified' },
                { step: '2. Zendesk Orders', value: 'ORD-4803 · 6d ago', status: 'Matched' },
                { step: '3. Stripe Billing', value: 'No prior refund', status: 'Clear' },
                { step: '4. Rule Engine', value: '$100 – $1,000 band', status: 'Ask Manager' },
              ].map((item) => (
                <div
                  key={item.step}
                  className="rounded-xl border border-border-default bg-surface-subtle/60 p-3.5"
                >
                  <p className="text-ink-subtle">{item.step}</p>
                  <p className="mt-1 font-semibold text-ink">{item.value}</p>
                  <p className="mt-1 text-accent font-medium">{item.status}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* The Problem */}
        <section id="problem" className="border-t border-border-default bg-surface/60">
          <div className="max-w-6xl mx-auto px-5 py-16 sm:py-20">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-accent">The problem</p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-ink">
                Every simple refund turns into ten browser tabs.
              </h2>
              <p className="mt-3 text-sm sm:text-base text-ink-muted leading-relaxed">
                Support teams spend hours copying order numbers between email, helpdesk tickets, the CRM,
                and Stripe—just to approve a \$60 refund. Worse, one rushed click can issue a duplicate
                refund or miss an approval limit.
              </p>
            </div>
            <div className="mt-8 grid sm:grid-cols-3 gap-4">
              {[
                { title: 'Slow back-and-forth', desc: 'Customers wait days while simple requests sit behind high-value escalations.' },
                { title: 'Expensive mistakes', desc: 'Manual checks miss prior refunds, conflicting amounts, or out-of-policy orders.' },
                { title: 'No clear trail', desc: 'When leadership asks who approved a refund and why, the answer is buried in Slack.' },
              ].map((card) => (
                <div key={card.title} className="rounded-2xl border border-border-default bg-surface p-5">
                  <h3 className="text-sm font-semibold text-ink">{card.title}</h3>
                  <p className="mt-1.5 text-sm text-ink-muted leading-relaxed">{card.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 3-Step Explanation */}
        <section id="how-it-works" className="max-w-6xl mx-auto px-5 py-16 sm:py-20">
          <div className="text-center max-w-2xl mx-auto">
            <p className="text-xs font-semibold uppercase tracking-wider text-accent">How it works</p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-ink">
              Safe automation in three plain steps
            </h2>
          </div>
          <div className="mt-10 grid md:grid-cols-3 gap-6">
            {[
              {
                num: '01',
                title: 'Read & verify across tools',
                desc: 'FlowPilot reads the customer message, extracts the order ID and amount, and checks your CRM, helpdesk, and payment records.',
              },
              {
                num: '02',
                title: 'Apply your written rules',
                desc: 'Simple form-based rules decide what runs automatically, what needs a Manager or Admin, and what must go straight to a person.',
              },
              {
                num: '03',
                title: 'Act, ask, and log everything',
                desc: 'Low-risk refunds finish in seconds with a drafted reply. Everything risky pauses for approval—with every step recorded in the audit log.',
              },
            ].map((step) => (
              <div key={step.num} className="rounded-2xl border border-border-default bg-surface p-6">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent text-xs font-bold">
                  {step.num}
                </span>
                <h3 className="mt-4 text-base font-semibold text-ink">{step.title}</h3>
                <p className="mt-2 text-sm text-ink-muted leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Benefits */}
        <section id="benefits" className="border-t border-border-default bg-surface/60">
          <div className="max-w-6xl mx-auto px-5 py-16 sm:py-20">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-accent">Benefits</p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-ink">
                Calm control for non-technical teams
              </h2>
            </div>
            <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { icon: Zap, title: 'Instant routine refunds', desc: 'Resolve verified under-$100 requests in minutes instead of days.' },
                { icon: UserCheck, title: 'Role-based approvals', desc: 'Agents add notes, Managers approve up to $1,000, Admins hold full control.' },
                { icon: ShieldCheck, title: 'Safety guards built in', desc: 'Duplicate refunds, offline tools, and prompt-injection text always escalate.' },
                { icon: CheckCircle2, title: 'Pause in one click', desc: 'Stop all automation instantly with a visible banner and full audit record.' },
              ].map((benefit) => {
                const Icon = benefit.icon;
                return (
                  <div key={benefit.title} className="rounded-2xl border border-border-default bg-surface p-5">
                    <div className="h-9 w-9 rounded-xl bg-accent-soft text-accent flex items-center justify-center">
                      <Icon className="h-4 w-4" />
                    </div>
                    <h3 className="mt-3.5 text-sm font-semibold text-ink">{benefit.title}</h3>
                    <p className="mt-1.5 text-sm text-ink-muted leading-relaxed">{benefit.desc}</p>
                  </div>
                );
              })}
            </div>

            <div className="mt-12 rounded-2xl border border-accent/25 bg-accent-soft p-7 sm:p-9 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
              <div>
                <h3 className="text-xl font-bold text-ink">See FlowPilot handle real scenarios</h3>
                <p className="mt-1 text-sm text-ink-muted">
                  Create a refund, change a rule, disconnect a tool, and switch roles in seconds.
                </p>
              </div>
              <Button size="lg" onClick={() => startDemo()}>
                Try the demo
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border-default py-8 px-5">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs text-ink-subtle">
          <p>FlowPilot · Placeholder product name · Interactive front-end demo</p>
          <p>All changes stay in your browser via localStorage.</p>
        </div>
      </footer>
    </div>
  );
}
