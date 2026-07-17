import { Check } from "lucide-react";

interface StepIndicatorProps {
  steps: string[];
  currentStep: number; // 0-indexed
}

export function StepIndicator({ steps, currentStep }: StepIndicatorProps) {
  return (
    <div className="step-indicator">
      {steps.map((label, index) => {
        const isCompleted = index < currentStep;
        const isActive = index === currentStep;
        const status = isCompleted ? "completed" : isActive ? "active" : "pending";

        return (
          <div className="step-item" key={label}>
            {index > 0 && (
              <div className={`step-line ${isCompleted ? "completed" : ""}`} />
            )}
            <div className="step-container">
              <div className={`step-dot ${status}`}>
                {isCompleted ? <Check /> : index + 1}
              </div>
              <span className={`step-label ${status}`}>{label}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
