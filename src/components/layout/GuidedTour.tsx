import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, PauseCircle, ShieldCheck, SlidersHorizontal, Sparkles } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { useApp } from '../../context/AppContext';

const TOUR_STEPS = [
  {
    icon: Sparkles,
    title: 'Welcome to FlowPilot',
    description:
      'FlowPilot handles routine support and operations requests safely. It reads incoming messages, checks your connected tools, applies plain-language rules, and asks a person whenever an action carries risk.',
    route: '/dashboard',
    tip: 'Switch between Admin, Manager, and Agent roles in the top bar anytime to see how permissions change.',
  },
  {
    icon: CheckCircle2,
    title: 'Create a request & watch the agent work',
    description:
      'Click "New request" to submit a refund scenario—or pick a one-click sample like under $100, duplicate refund, or prompt injection. FlowPilot animates all 8 steps and drafts a customer reply.',
    route: '/requests',
    tip: 'Already-refunded orders are automatically blocked from being refunded twice.',
  },
  {
    icon: SlidersHorizontal,
    title: 'Rules you control in plain English',
    description:
      'Change your auto-refund limit or approval thresholds on the Workflows page. Use the built-in "Test this rule" preview—every change immediately applies to the very next request.',
    route: '/workflows',
    tip: 'Try disconnecting Stripe or Zendesk in Integrations to see FlowPilot safely route requests to a person.',
  },
  {
    icon: ShieldCheck,
    title: 'Approvals, safety pause & audit log',
    description:
      'Managers approve up to $1,000; Admins approve any amount. Comments are required to edit or reject. Need a break? Use "Pause all automation" in the top bar, and review every action in the Audit log.',
    route: '/approvals',
    tip: 'Every change is saved locally in your browser. Click "Reset demo" whenever you want a fresh start.',
  },
];

export function GuidedTour() {
  const { isTourOpen, closeTour } = useApp();
  const [step, setStep] = useState(0);
  const navigate = useNavigate();

  const current = TOUR_STEPS[step];
  const Icon = current.icon;
  const isLast = step === TOUR_STEPS.length - 1;

  const handleNext = () => {
    if (isLast) {
      setStep(0);
      closeTour(true);
    } else {
      const next = step + 1;
      setStep(next);
      navigate(TOUR_STEPS[next].route);
    }
  };

  const handlePrev = () => {
    if (step === 0) return;
    const prev = step - 1;
    setStep(prev);
    navigate(TOUR_STEPS[prev].route);
  };

  const handleSkip = () => {
    setStep(0);
    closeTour(true);
  };

  return (
    <Modal
      open={isTourOpen}
      onClose={handleSkip}
      title={`Quick tour (${step + 1} of ${TOUR_STEPS.length})`}
      size="md"
      footer={
        <div className="flex items-center justify-between w-full">
          <Button variant="ghost" size="sm" onClick={handleSkip}>
            Skip tour
          </Button>
          <div className="flex items-center gap-2">
            {step > 0 && (
              <Button variant="outline" size="sm" onClick={handlePrev}>
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </Button>
            )}
            <Button size="sm" onClick={handleNext}>
              {isLast ? 'Start exploring' : 'Next'}
              {!isLast && <ArrowRight className="h-3.5 w-3.5" />}
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="h-11 w-11 rounded-2xl bg-accent-soft text-accent border border-accent/20 flex items-center justify-center">
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <h3 className="text-lg font-semibold text-ink">{current.title}</h3>
          <p className="mt-2 text-sm text-ink-muted leading-relaxed">{current.description}</p>
        </div>
        <div className="rounded-xl bg-surface-subtle border border-border-default px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-ink-muted">
          <PauseCircle className="h-4 w-4 text-accent shrink-0 mt-0.5" />
          <span>{current.tip}</span>
        </div>
        <div className="flex items-center gap-1.5 pt-1" aria-hidden="true">
          {TOUR_STEPS.map((_, idx) => (
            <span
              key={idx}
              className={`h-1.5 rounded-full transition-all ${
                idx === step ? 'w-6 bg-accent' : 'w-1.5 bg-border-strong'
              }`}
            />
          ))}
        </div>
      </div>
    </Modal>
  );
}
