'use client';

import { Button } from '@salon/ui';
import {
  Activity,
  Armchair,
  ArrowLeft,
  ArrowRight,
  Bath,
  Eye,
  Hand,
  Heart,
  PawPrint,
  PenTool,
  Plus,
  Scissors,
  Sparkle,
  Sparkles,
  Stethoscope,
  Sun,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { FRESHA_BUSINESS_CATEGORIES, type FreshaCategoryDefinition } from '../types';

interface StepBusinessCategoriesProps {
  initialPrimary: string;
  initialAdditionals?: string[];
  onBack: () => void;
  onNext: (primary: string, additionals: string[]) => void;
}

const CATEGORY_ICONS: Record<
  string,
  React.ComponentType<{ className?: string; strokeWidth?: number }>
> = {
  Scissors,
  Sparkles,
  Eye,
  Heart,
  Sparkle,
  Armchair,
  Hand,
  Bath,
  Zap,
  PenTool,
  Sun,
  Activity,
  Stethoscope,
  Plus,
  PawPrint,
};

export function StepBusinessCategories({
  initialPrimary,
  initialAdditionals = [],
  onBack,
  onNext,
}: StepBusinessCategoriesProps) {
  const [primary, setPrimary] = useState<string>(initialPrimary || 'hair_salon');
  const [additionals, setAdditionals] = useState<string[]>(initialAdditionals);
  const [error, setError] = useState<string | null>(null);

  function handleSelect(catId: string) {
    setError(null);

    if (!primary) {
      setPrimary(catId);
      return;
    }

    if (primary === catId) {
      if (additionals.length > 0) {
        const [first, ...rest] = additionals;
        setPrimary(first);
        setAdditionals(rest);
      } else {
        setError('Please keep at least one primary category for your salon.');
      }
      return;
    }

    if (additionals.includes(catId)) {
      setAdditionals(additionals.filter((id) => id !== catId));
      return;
    }

    if (additionals.length < 3) {
      setAdditionals([...additionals, catId]);
    } else {
      setError('You can select 1 primary category and up to 3 related service types.');
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!primary) {
      setError('Please select at least one primary category for your business.');
      return;
    }
    onNext(primary, additionals);
  }

  return (
    <form onSubmit={handleSubmit} className="w-full space-y-8">
      {/* Step Header */}
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Account setup
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-primary sm:text-3xl">
          Select categories that best describe your business
        </h1>
        <p className="mt-1.5 text-sm sm:text-base text-muted-foreground leading-relaxed">
          Choose your primary and up to 3 related service types
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-card border border-danger/30 bg-danger-subtle p-3.5 text-xs font-medium text-danger animate-step-enter"
        >
          {error}
        </div>
      )}

      {/* Grid of Categories (Minimal Fresha design: icon at top-left, title at bottom-left, no badges) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {FRESHA_BUSINESS_CATEGORIES.map((cat: FreshaCategoryDefinition) => {
          const isPrimary = primary === cat.id;
          const isAdditional = additionals.includes(cat.id);
          const isSelected = isPrimary || isAdditional;
          const IconComponent = CATEGORY_ICONS[cat.icon] || Scissors;

          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => handleSelect(cat.id)}
              className={`flex flex-col justify-between p-5 min-h-[108px] rounded-card text-left cursor-pointer transition-[border-color,background-color,box-shadow,transform] duration-150 ease-out hover:border-gray-400 active:scale-[0.98] ${
                isSelected
                  ? 'border-2 border-primary bg-surface shadow-sm'
                  : 'border border-border bg-surface'
              }`}
            >
              {/* Top: Pure outline icon without noisy container box */}
              <div>
                <IconComponent
                  className={`h-5 w-5 sm:h-6 sm:w-6 transition-[color,transform] duration-150 ease-out ${
                    isSelected ? 'text-primary scale-105' : 'text-primary/80'
                  }`}
                  strokeWidth={1.85}
                />
              </div>

              {/* Bottom: Bold category name */}
              <div className="mt-4">
                <span className="text-sm sm:text-base font-bold text-primary tracking-tight">
                  {cat.label}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Navigation Footer (No separator line, clean spacing) */}
      <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={onBack}
          className="w-full sm:w-auto h-12 px-6 text-sm font-semibold gap-2 rounded-btn"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back</span>
        </Button>

        <Button
          type="submit"
          size="lg"
          disabled={!primary}
          className="w-full sm:w-auto h-12 px-8 text-sm font-semibold gap-2 rounded-btn shadow-sm"
        >
          <span>Continue</span>
          <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    </form>
  );
}
