'use client';

import { Button } from '@salon/ui';
import { ArrowLeft, ArrowRight, Building2, Check, User, Users } from 'lucide-react';
import { useState } from 'react';

interface StepTeamSizeProps {
  initialTeamSize: 'solo' | 'small' | 'medium' | 'large';
  onBack: () => void;
  onSkip: () => void;
  onNext: (teamSize: 'solo' | 'small' | 'medium' | 'large') => void;
}

const TEAM_OPTIONS = [
  {
    id: 'solo' as const,
    title: 'Just me (Solo operator)',
    description: 'I work on my own, managing my appointments and personal calendar.',
    icon: User,
  },
  {
    id: 'small' as const,
    title: '2 – 5 team members',
    description: 'A boutique team sharing chairs, stations, and weekly rotas.',
    icon: Users,
  },
  {
    id: 'large' as const,
    title: '6+ team members',
    description: 'A multi-chair salon or busy studio with multiple stylists and specialists.',
    icon: Building2,
  },
];

export function StepTeamSize({ initialTeamSize, onBack, onSkip, onNext }: StepTeamSizeProps) {
  const [selected, setSelected] = useState<'solo' | 'small' | 'medium' | 'large'>(
    initialTeamSize || 'solo',
  );

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onNext(selected);
  }

  return (
    <form onSubmit={handleSubmit} className="w-full space-y-7">
      {/* Step Header */}
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Team setup
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-primary sm:text-3xl">
          How many people work at your business?
        </h1>
        <p className="mt-1.5 text-sm sm:text-base text-muted-foreground leading-relaxed max-w-xl">
          Choose the option that best reflects your team size, or skip and invite staff later.
        </p>
      </div>

      {/* Team Size Cards (Pure White Background, Neutral Borders) */}
      <div className="grid grid-cols-1 gap-3.5 max-w-xl">
        {TEAM_OPTIONS.map((opt) => {
          const isSelected = selected === opt.id || (opt.id === 'large' && selected === 'medium');
          const IconComponent = opt.icon;

          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSelected(opt.id)}
              className={`flex items-start justify-between p-5 rounded-card text-left cursor-pointer transition-[border-color,background-color,box-shadow,transform] duration-150 ease-out hover:border-gray-400 active:scale-[0.98] ${
                isSelected
                  ? 'border-2 border-primary bg-surface shadow-sm'
                  : 'border border-border bg-surface'
              }`}
            >
              <div className="flex items-start gap-4">
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-input transition-[background-color,color,transform] duration-150 ease-out ${
                    isSelected
                      ? 'bg-primary text-primary-foreground scale-105'
                      : 'bg-gray-100 text-primary'
                  }`}
                >
                  <IconComponent className="h-5 w-5" strokeWidth={1.85} />
                </span>

                <div className="space-y-0.5">
                  <h3 className="text-base font-bold text-primary tracking-tight">{opt.title}</h3>
                  <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                    {opt.description}
                  </p>
                </div>
              </div>

              {/* Selection Indicator Circle */}
              <div
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-[background-color,border-color,transform] duration-150 ease-out ${
                  isSelected
                    ? 'bg-primary text-primary-foreground scale-100 animate-pop-in'
                    : 'border border-border bg-surface scale-90'
                }`}
              >
                {isSelected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
              </div>
            </button>
          );
        })}
      </div>

      {/* Navigation Actions (Single Skip button here, no separator line) */}
      <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={onBack}
            className="flex-1 sm:flex-initial h-12 px-6 text-sm font-semibold gap-2 rounded-btn"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="lg"
            onClick={onSkip}
            className="flex-1 sm:flex-initial h-12 px-4 text-xs font-semibold text-muted-foreground hover:text-primary rounded-btn"
          >
            <span>Skip for now</span>
          </Button>
        </div>

        <Button
          type="submit"
          size="lg"
          className="w-full sm:w-auto h-12 px-8 text-sm font-semibold gap-2 rounded-btn shadow-sm"
        >
          <span>Continue</span>
          <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    </form>
  );
}
