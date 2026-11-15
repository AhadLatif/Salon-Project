'use client';

export interface StepItem {
  title: string;
  shortTitle: string;
  description: string;
}

interface StepperHeaderProps {
  currentStep: number;
  totalSteps: number;
  steps: StepItem[];
}

export function StepperHeader({ currentStep, totalSteps, steps }: StepperHeaderProps) {
  const currentStepData = steps[currentStep - 1] ?? steps[0];

  return (
    <div className="w-full px-6 md:px-12 py-3 space-y-2 bg-surface">
      {/* Micro Status Row: Minimal, compact edge-to-edge display */}
      <div className="flex items-center justify-between text-xs font-semibold tracking-tight">
        <span className="text-muted-foreground text-2xs uppercase tracking-wider">
          Step {currentStep} of {totalSteps}
        </span>
        <span
          key={currentStepData.shortTitle}
          className="text-primary font-bold text-xs animate-fade-in"
        >
          {currentStepData.shortTitle}
        </span>
      </div>

      {/* Edge-to-edge Segmented Progress Bar (3px) */}
      <div
        className="flex items-center gap-1.5 w-full"
        role="progressbar"
        aria-valuenow={currentStep}
        aria-valuemin={1}
        aria-valuemax={totalSteps}
      >
        {steps.map((step, idx) => {
          const stepNum = idx + 1;
          const isFilled = stepNum <= currentStep;

          return (
            <div
              key={step.title}
              className={`h-1 flex-1 rounded-pill transition-[background-color,transform] duration-250 ease-out ${
                isFilled ? 'bg-primary' : 'bg-gray-200'
              }`}
            />
          );
        })}
      </div>
    </div>
  );
}
