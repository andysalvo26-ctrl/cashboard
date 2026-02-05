'use client';

import { MOTION } from '@/lib/motion';

interface StepperHeaderProps {
  currentStep: number;
  totalSteps: number;
  stepLabels: string[];
}

/**
 * Step indicator header for Create Page flow
 */
export function StepperHeader({ currentStep, totalSteps, stepLabels }: StepperHeaderProps) {
  return (
    <div className="sticky top-0 z-30 bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 px-6 py-3">
      <div className="flex items-center gap-2">
        {stepLabels.map((label, idx) => {
          const stepNum = idx + 1;
          const isActive = stepNum === currentStep;
          const isComplete = stepNum < currentStep;
          
          return (
            <div key={idx} className="flex items-center gap-2">
              <div className="flex items-center gap-2">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-black dark:bg-white text-white dark:text-black'
                      : isComplete
                      ? 'bg-zinc-200 dark:bg-zinc-700 text-zinc-600 dark:text-zinc-400'
                      : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400 dark:text-zinc-500'
                  }`}
                  style={{
                    transitionDuration: `${MOTION.duration.fast}ms`,
                    transitionTimingFunction: MOTION.easing.easeOut,
                  }}
                >
                  {isComplete ? (
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    stepNum
                  )}
                </div>
                <span
                  className={`text-sm font-medium transition-colors ${
                    isActive
                      ? 'text-black dark:text-zinc-50'
                      : isComplete
                      ? 'text-zinc-600 dark:text-zinc-400'
                      : 'text-zinc-400 dark:text-zinc-500'
                  }`}
                >
                  {label}
                </span>
              </div>
              {idx < stepLabels.length - 1 && (
                <div className={`w-8 h-0.5 transition-colors ${
                  isComplete ? 'bg-zinc-300 dark:bg-zinc-600' : 'bg-zinc-200 dark:bg-zinc-700'
                }`} />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
