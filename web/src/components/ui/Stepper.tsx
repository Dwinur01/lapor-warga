interface StepperProps {
  steps: string[];
  currentStep: number; // 1-based
}

export function Stepper({ steps, currentStep }: StepperProps) {
  return (
    <div className="flex items-center gap-2 w-full" aria-label={`Langkah ${currentStep} dari ${steps.length}`}>
      {steps.map((label, index) => {
        const stepNum = index + 1;
        const active = stepNum === currentStep;
        const completed = stepNum < currentStep;

        return (
          <div key={label} className="flex-1 flex flex-col gap-1">
            <div
              className={`h-1.5 w-full rounded-full transition-colors ${
                completed
                  ? 'bg-primary'
                  : active
                    ? 'bg-primary-container'
                    : 'bg-surface-container-high'
              }`}
            />
            <span
              className={`text-label-sm truncate ${
                active || completed ? 'text-primary font-semibold' : 'text-outline'
              }`}
            >
              {stepNum}. {label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
