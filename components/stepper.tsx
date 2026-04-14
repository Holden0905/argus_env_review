import { cn } from "@/lib/utils"
import { Check } from "lucide-react"

export type Step = {
  id: number
  title: string
}

export function Stepper({
  steps,
  currentStep,
  skippedStepIds,
}: {
  steps: Step[]
  currentStep: number
  skippedStepIds?: Iterable<number>
}) {
  const skipped = new Set(skippedStepIds ?? [])
  return (
    <ol className="flex w-full items-center gap-2">
      {steps.map((step, idx) => {
        const isSkipped = skipped.has(step.id)
        const isActive = !isSkipped && step.id === currentStep
        const isComplete = !isSkipped && step.id < currentStep
        return (
          <li key={step.id} className="flex flex-1 items-center gap-2">
            <div className="flex items-center gap-3">
              <div
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-sm font-medium transition-colors",
                  isActive && "border-primary bg-primary text-primary-foreground",
                  isComplete && "border-primary bg-primary text-primary-foreground",
                  isSkipped &&
                    "border-dashed border-muted-foreground/30 bg-muted text-muted-foreground/60",
                  !isActive && !isComplete && !isSkipped &&
                    "border-muted-foreground/30 text-muted-foreground",
                )}
              >
                {isComplete ? <Check className="h-4 w-4" /> : step.id}
              </div>
              <span
                className={cn(
                  "hidden text-sm font-medium sm:inline",
                  isActive && "text-foreground",
                  isSkipped && "text-muted-foreground/60 line-through",
                  !isActive && !isSkipped && "text-muted-foreground",
                )}
              >
                {step.title}
              </span>
            </div>
            {idx < steps.length - 1 && (
              <div
                className={cn(
                  "h-px flex-1",
                  isSkipped
                    ? "bg-muted-foreground/20"
                    : isComplete
                      ? "bg-primary"
                      : "bg-muted-foreground/30",
                )}
              />
            )}
          </li>
        )
      })}
    </ol>
  )
}
