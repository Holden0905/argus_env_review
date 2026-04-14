import { cn } from "@/lib/utils"
import { Check } from "lucide-react"

export type Step = {
  id: number
  title: string
}

export function Stepper({
  steps,
  currentStep,
}: {
  steps: Step[]
  currentStep: number
}) {
  return (
    <ol className="flex w-full items-center gap-2">
      {steps.map((step, idx) => {
        const isActive = step.id === currentStep
        const isComplete = step.id < currentStep
        return (
          <li key={step.id} className="flex flex-1 items-center gap-2">
            <div className="flex items-center gap-3">
              <div
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-sm font-medium transition-colors",
                  isActive && "border-primary bg-primary text-primary-foreground",
                  isComplete && "border-primary bg-primary text-primary-foreground",
                  !isActive && !isComplete && "border-muted-foreground/30 text-muted-foreground",
                )}
              >
                {isComplete ? <Check className="h-4 w-4" /> : step.id}
              </div>
              <span
                className={cn(
                  "hidden text-sm font-medium sm:inline",
                  isActive ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {step.title}
              </span>
            </div>
            {idx < steps.length - 1 && (
              <div
                className={cn(
                  "h-px flex-1",
                  isComplete ? "bg-primary" : "bg-muted-foreground/30",
                )}
              />
            )}
          </li>
        )
      })}
    </ol>
  )
}
