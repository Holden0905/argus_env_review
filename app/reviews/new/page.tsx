"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/utils/supabase/client"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Stepper, type Step } from "@/components/stepper"

const steps: Step[] = [
  { id: 1, title: "Review Details" },
  { id: 2, title: "Equipment Types" },
  { id: 3, title: "Screening Questions" },
  { id: 4, title: "Level 1 Questions" },
  { id: 5, title: "Level 2 Questions" },
  { id: 6, title: "Quarantine" },
  { id: 7, title: "Outcome" },
]

type ReviewType = "MOC" | "CapEx" | "PCOM" | "EPR"

type EquipmentTypeRow = {
  id: string | number
  name: string
  slug: string
}

type ScreeningQuestion = {
  id: number
  question_text: string
  sort_order: number
}

type YesNo = "yes" | "no"
type ScreeningAnswers = Record<number, YesNo | null>

type LevelAnswer = "yes" | "no" | "unanswered"
type LevelAnswers = Record<string, LevelAnswer>

type FetchedQuestion = {
  id: string | number
  question_text: string
  equipment_type_name: string
  help_text?: string | null
}

type ReviewOutcome = {
  id: number
  name: string
}

type FetchedLevel2Question = FetchedQuestion & {
  triggered_outcome_id: number | null
}

type ReviewDetails = {
  idNumber: string
  reviewType: ReviewType | ""
  stemsTaskNumber: string
  projectRequestor: string
  projectRequestorEmail: string
  notes: string
}

const initialDetails: ReviewDetails = {
  idNumber: "",
  reviewType: "",
  stemsTaskNumber: "",
  projectRequestor: "",
  projectRequestorEmail: "",
  notes: "",
}

export default function NewReviewPage() {
  const router = useRouter()
  const [currentStep, setCurrentStep] = useState(1)
  const [skippedSteps, setSkippedSteps] = useState<Set<number>>(new Set())
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [details, setDetails] = useState<ReviewDetails>(initialDetails)
  const [equipmentTypeOptions, setEquipmentTypeOptions] = useState<EquipmentTypeRow[]>([])
  const [equipmentTypesLoading, setEquipmentTypesLoading] = useState(false)
  const [equipmentTypesError, setEquipmentTypesError] = useState<string | null>(null)
  const [selectedEquipmentTypeIds, setSelectedEquipmentTypeIds] = useState<Array<string | number>>([])

  useEffect(() => {
    let cancelled = false
    const fetchTypes = async () => {
      setEquipmentTypesLoading(true)
      setEquipmentTypesError(null)
      const supabase = createClient()
      const response = await supabase
        .from("equipment_types")
        .select("id, name, slug")
        .order("name")
      console.log("[Step 2] equipment_types fetch:", response)
      const { data, error } = response
      if (cancelled) return
      if (error) {
        setEquipmentTypesError(error.message)
        setEquipmentTypeOptions([])
      } else {
        setEquipmentTypeOptions(data ?? [])
      }
      setEquipmentTypesLoading(false)
    }
    fetchTypes()
    return () => {
      cancelled = true
    }
  }, [])
  const [screeningQuestions, setScreeningQuestions] = useState<ScreeningQuestion[]>([])
  const [screeningLoading, setScreeningLoading] = useState(false)
  const [screeningError, setScreeningError] = useState<string | null>(null)
  const [screeningAnswers, setScreeningAnswers] = useState<ScreeningAnswers>({})

  useEffect(() => {
    let cancelled = false
    const fetchScreening = async () => {
      setScreeningLoading(true)
      setScreeningError(null)
      const supabase = createClient()
      const response = await supabase
        .from("screening_questions")
        .select("id, question_text, sort_order")
        .order("sort_order")
      console.log("[Step 3] screening_questions fetch:", response)
      if (cancelled) return
      if (response.error) {
        setScreeningError(response.error.message)
        setScreeningQuestions([])
      } else {
        const rows = (response.data ?? []) as ScreeningQuestion[]
        setScreeningQuestions(rows)
        setScreeningAnswers((prev) => {
          const next: ScreeningAnswers = {}
          for (const q of rows) next[q.id] = prev[q.id] ?? null
          return next
        })
      }
      setScreeningLoading(false)
    }
    fetchScreening()
    return () => {
      cancelled = true
    }
  }, [])
  const [level1Questions, setLevel1Questions] = useState<FetchedQuestion[]>([])
  const [level1Loading, setLevel1Loading] = useState(false)
  const [level1Error, setLevel1Error] = useState<string | null>(null)
  const [level1Answers, setLevel1Answers] = useState<LevelAnswers>({})
  const [level2Questions, setLevel2Questions] = useState<FetchedLevel2Question[]>([])
  const [level2Loading, setLevel2Loading] = useState(false)
  const [level2Error, setLevel2Error] = useState<string | null>(null)
  const [level2Answers, setLevel2Answers] = useState<LevelAnswers>({})
  const [secondReviewerNotes, setSecondReviewerNotes] = useState("")
  const [reviewOutcomes, setReviewOutcomes] = useState<ReviewOutcome[]>([])

  useEffect(() => {
    let cancelled = false
    const fetchOutcomes = async () => {
      const supabase = createClient()
      const response = await supabase.from("review_outcomes").select("id, name")
      console.log("[Outcomes] review_outcomes fetch:", response)
      if (cancelled) return
      if (!response.error) setReviewOutcomes(response.data ?? [])
    }
    fetchOutcomes()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (currentStep !== 4) return
    if (selectedEquipmentTypeIds.length === 0) {
      setLevel1Questions([])
      return
    }

    let cancelled = false
    const fetchQuestions = async () => {
      setLevel1Loading(true)
      setLevel1Error(null)
      const supabase = createClient()

      const idToName = new Map<string | number, string>(
        equipmentTypeOptions.map((t) => [t.id, t.name]),
      )

      const questionsRes = await supabase
        .from("equipment_type_questions")
        .select("id, question_text, equipment_type_id, level, help_text")
        .eq("level", 1)
        .in("equipment_type_id", selectedEquipmentTypeIds)

      console.log("[Step 4] level 1 questions:", questionsRes)

      if (cancelled) return
      if (questionsRes.error) {
        setLevel1Error(questionsRes.error.message)
        setLevel1Questions([])
      } else {
        const rows: FetchedQuestion[] = (questionsRes.data ?? []).map((r) => ({
          id: r.id,
          question_text: r.question_text,
          equipment_type_name: idToName.get(r.equipment_type_id) ?? "Other",
          help_text: r.help_text ?? null,
        }))
        setLevel1Questions(rows)
        setLevel1Answers((prev) => {
          const next: LevelAnswers = {}
          for (const q of rows) next[String(q.id)] = prev[String(q.id)] ?? "unanswered"
          return next
        })
      }
      setLevel1Loading(false)
    }

    fetchQuestions()
    return () => {
      cancelled = true
    }
  }, [currentStep, selectedEquipmentTypeIds, equipmentTypeOptions])

  useEffect(() => {
    if (currentStep !== 5) return
    if (selectedEquipmentTypeIds.length === 0) {
      setLevel2Questions([])
      return
    }

    let cancelled = false
    const fetchQuestions = async () => {
      setLevel2Loading(true)
      setLevel2Error(null)
      const supabase = createClient()

      const idToName = new Map<string | number, string>(
        equipmentTypeOptions.map((t) => [t.id, t.name]),
      )

      const questionsRes = await supabase
        .from("equipment_type_questions")
        .select("id, question_text, equipment_type_id, level, triggered_outcome_id")
        .eq("level", 2)
        .in("equipment_type_id", selectedEquipmentTypeIds)

      console.log("[Step 5] level 2 questions:", questionsRes)

      if (cancelled) return
      if (questionsRes.error) {
        setLevel2Error(questionsRes.error.message)
        setLevel2Questions([])
      } else {
        const rows: FetchedLevel2Question[] = (questionsRes.data ?? []).map((r) => ({
          id: r.id,
          question_text: r.question_text,
          equipment_type_name: idToName.get(r.equipment_type_id) ?? "Other",
          triggered_outcome_id: r.triggered_outcome_id ?? null,
        }))
        setLevel2Questions(rows)
        setLevel2Answers((prev) => {
          const next: LevelAnswers = {}
          for (const q of rows) next[String(q.id)] = prev[String(q.id)] ?? "unanswered"
          return next
        })
      }
      setLevel2Loading(false)
    }

    fetchQuestions()
    return () => {
      cancelled = true
    }
  }, [currentStep, selectedEquipmentTypeIds, equipmentTypeOptions])
  const active = steps.find((s) => s.id === currentStep)!

  const update = <K extends keyof ReviewDetails>(key: K, value: ReviewDetails[K]) =>
    setDetails((prev) => ({ ...prev, [key]: value }))

  const toggleEquipment = (id: string | number, checked: boolean) =>
    setSelectedEquipmentTypeIds((prev) =>
      checked ? [...prev, id] : prev.filter((t) => t !== id),
    )

  const setScreeningAnswer = (id: number, value: YesNo) =>
    setScreeningAnswers((prev) => ({ ...prev, [id]: value }))

  const setLevel1Answer = (id: string, value: LevelAnswer) =>
    setLevel1Answers((prev) => ({ ...prev, [id]: value }))

  const setLevel2Answer = (id: string, value: LevelAnswer) =>
    setLevel2Answers((prev) => ({ ...prev, [id]: value }))

  const level1Grouped = level1Questions.reduce<Record<string, FetchedQuestion[]>>(
    (acc, q) => {
      const key = q.equipment_type_name || "Other"
      ;(acc[key] ??= []).push(q)
      return acc
    },
    {},
  )

  const level2Grouped = level2Questions.reduce<Record<string, FetchedLevel2Question[]>>(
    (acc, q) => {
      const key = q.equipment_type_name || "Other"
      ;(acc[key] ??= []).push(q)
      return acc
    },
    {},
  )

  const handleSubmit = async () => {
    setSubmitting(true)
    setSubmitError(null)
    const supabase = createClient()

    try {
      let reviewTypeId: number | null = null
      if (details.reviewType) {
        const { data: rtRow, error: rtErr } = await supabase
          .from("review_types")
          .select("id")
          .eq("name", details.reviewType)
          .maybeSingle()
        if (rtErr) throw new Error(`review_types lookup: ${rtErr.message}`)
        reviewTypeId = rtRow?.id ?? null
      }

      const { data: reviewRow, error: reviewErr } = await supabase
        .from("reviews")
        .insert({
          id_number: details.idNumber,
          review_type_id: reviewTypeId,
          project_requestor: details.projectRequestor,
          project_requestor_email: details.projectRequestorEmail,
          stems_task_number: details.stemsTaskNumber,
          notes: details.notes,
          status: "quarantine",
          second_reviewer_notes: secondReviewerNotes,
        })
        .select("id")
        .single()
      if (reviewErr) throw new Error(`reviews insert: ${reviewErr.message}`)
      const reviewId = reviewRow.id as string

      if (selectedEquipmentTypeIds.length > 0) {
        const { error } = await supabase.from("review_equipment_types").insert(
          selectedEquipmentTypeIds.map((equipment_type_id) => ({
            review_id: reviewId,
            equipment_type_id,
          })),
        )
        if (error) throw new Error(`review_equipment_types insert: ${error.message}`)
      }

      const screeningRows = screeningQuestions.map((q) => {
        const a = screeningAnswers[q.id]
        return {
          review_id: reviewId,
          question_id: q.id,
          answer: a === "yes" ? true : a === "no" ? false : null,
        }
      })
      if (screeningRows.length > 0) {
        const { error } = await supabase
          .from("review_screening_answers")
          .insert(screeningRows)
        if (error) throw new Error(`review_screening_answers insert: ${error.message}`)
      }

      const questionAnswerRows = [
        ...level1Questions.map((q) => ({
          review_id: reviewId,
          question_id: q.id,
          answer: level1Answers[String(q.id)] ?? "unanswered",
        })),
        ...level2Questions.map((q) => ({
          review_id: reviewId,
          question_id: q.id,
          answer: level2Answers[String(q.id)] ?? "unanswered",
        })),
      ]
      if (questionAnswerRows.length > 0) {
        const { error } = await supabase
          .from("review_question_answers")
          .insert(questionAnswerRows)
        if (error) throw new Error(`review_question_answers insert: ${error.message}`)
      }

      router.push(`/reviews/${reviewId}`)
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error"
      console.error("[Submit] failed:", err)
      setSubmitError(message)
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-8 p-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">New Environmental Review</h1>
        <p className="text-sm text-muted-foreground">
          Step {currentStep} of {steps.length}
        </p>
      </header>

      <Stepper steps={steps} currentStep={currentStep} skippedStepIds={skippedSteps} />

      <section className="flex-1 rounded-lg border bg-card p-8">
        <h2 className="text-xl font-medium">{active.title}</h2>

        {currentStep === 1 ? (
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="idNumber">ID Number</Label>
              <Input
                id="idNumber"
                value={details.idNumber}
                onChange={(e) => update("idNumber", e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="reviewType">Review Type</Label>
              <Select
                value={details.reviewType || undefined}
                onValueChange={(v) => update("reviewType", v as ReviewType)}
              >
                <SelectTrigger id="reviewType">
                  <SelectValue placeholder="Select a type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="MOC">MOC</SelectItem>
                  <SelectItem value="CapEx">Cap Ex</SelectItem>
                  <SelectItem value="PCOM">PCOM</SelectItem>
                  <SelectItem value="EPR">EPR</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="stemsTaskNumber">STEMS Task Number</Label>
              <Input
                id="stemsTaskNumber"
                value={details.stemsTaskNumber}
                onChange={(e) => update("stemsTaskNumber", e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="projectRequestor">Project Requestor</Label>
              <Input
                id="projectRequestor"
                value={details.projectRequestor}
                onChange={(e) => update("projectRequestor", e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-2 sm:col-span-2">
              <Label htmlFor="projectRequestorEmail">Project Requestor Email</Label>
              <Input
                id="projectRequestorEmail"
                type="email"
                value={details.projectRequestorEmail}
                onChange={(e) => update("projectRequestorEmail", e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-2 sm:col-span-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                rows={5}
                value={details.notes}
                onChange={(e) => update("notes", e.target.value)}
              />
            </div>
          </div>
        ) : currentStep === 2 ? (
          <div className="mt-6 flex flex-col gap-4">
            <p className="text-sm text-muted-foreground">
              Select all equipment types relevant to this review.
            </p>
            {equipmentTypesLoading ? (
              <p className="text-sm text-muted-foreground">Loading equipment types…</p>
            ) : equipmentTypesError ? (
              <p className="text-sm text-destructive">
                Failed to load equipment types: {equipmentTypesError}
              </p>
            ) : equipmentTypeOptions.length === 0 ? (
              <p className="text-sm text-muted-foreground">No equipment types available.</p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {equipmentTypeOptions.map((type) => {
                  const domId = `equipment-${type.slug}`
                  const checked = selectedEquipmentTypeIds.includes(type.id)
                  return (
                    <div key={String(type.id)} className="flex items-center gap-3">
                      <Checkbox
                        id={domId}
                        checked={checked}
                        onCheckedChange={(v) => toggleEquipment(type.id, v === true)}
                      />
                      <Label htmlFor={domId} className="font-normal">
                        {type.name}
                      </Label>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        ) : currentStep === 3 ? (
          <div className="mt-6 flex flex-col gap-6">
            {screeningLoading ? (
              <p className="text-sm text-muted-foreground">Loading questions…</p>
            ) : screeningError ? (
              <p className="text-sm text-destructive">
                Failed to load questions: {screeningError}
              </p>
            ) : screeningQuestions.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No screening questions available.
              </p>
            ) : (
              screeningQuestions.map((q, idx) => (
                <div
                  key={q.id}
                  className="flex flex-col gap-3 border-b pb-6 last:border-b-0 last:pb-0"
                >
                  <Label className="text-base font-medium">
                    {idx + 1}. {q.question_text}
                  </Label>
                  <RadioGroup
                    value={screeningAnswers[q.id] ?? ""}
                    onValueChange={(v) => setScreeningAnswer(q.id, v as YesNo)}
                    className="flex gap-6"
                  >
                    <div className="flex items-center gap-2">
                      <RadioGroupItem value="yes" id={`screening-${q.id}-yes`} />
                      <Label htmlFor={`screening-${q.id}-yes`} className="font-normal">
                        Yes
                      </Label>
                    </div>
                    <div className="flex items-center gap-2">
                      <RadioGroupItem value="no" id={`screening-${q.id}-no`} />
                      <Label htmlFor={`screening-${q.id}-no`} className="font-normal">
                        No
                      </Label>
                    </div>
                  </RadioGroup>
                </div>
              ))
            )}
          </div>
        ) : currentStep === 4 ? (
          <div className="mt-6 flex flex-col gap-6">
            {selectedEquipmentTypeIds.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No equipment types selected in Step 2.
              </p>
            ) : level1Loading ? (
              <p className="text-sm text-muted-foreground">Loading questions…</p>
            ) : level1Error ? (
              <p className="text-sm text-destructive">
                Failed to load questions: {level1Error}
              </p>
            ) : level1Questions.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No Level 1 questions found for the selected equipment types.
              </p>
            ) : (
              Object.entries(level1Grouped).map(([typeName, questions]) => (
                <div key={typeName} className="flex flex-col gap-4">
                  <h3 className="text-base font-semibold">{typeName}</h3>
                  <div className="flex flex-col gap-4 pl-2">
                    {questions.map((q) => {
                      const qid = String(q.id)
                      return (
                        <div
                          key={qid}
                          className="flex flex-col gap-3 border-b pb-4 last:border-b-0 last:pb-0"
                        >
                          <Label className="text-sm font-medium">{q.question_text}</Label>
                          <RadioGroup
                            value={level1Answers[qid] ?? "unanswered"}
                            onValueChange={(v) =>
                              setLevel1Answer(qid, v as LevelAnswer)
                            }
                            className="flex gap-6"
                          >
                            <div className="flex items-center gap-2">
                              <RadioGroupItem value="yes" id={`l1-${qid}-yes`} />
                              <Label htmlFor={`l1-${qid}-yes`} className="font-normal">
                                Yes
                              </Label>
                            </div>
                            <div className="flex items-center gap-2">
                              <RadioGroupItem value="no" id={`l1-${qid}-no`} />
                              <Label htmlFor={`l1-${qid}-no`} className="font-normal">
                                No
                              </Label>
                            </div>
                            <div className="flex items-center gap-2">
                              <RadioGroupItem
                                value="unanswered"
                                id={`l1-${qid}-unanswered`}
                              />
                              <Label
                                htmlFor={`l1-${qid}-unanswered`}
                                className="font-normal"
                              >
                                Unanswered
                              </Label>
                            </div>
                          </RadioGroup>
                        </div>
                      )
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        ) : currentStep === 5 ? (
          <div className="mt-6 flex flex-col gap-6">
            {selectedEquipmentTypeIds.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No equipment types selected in Step 2.
              </p>
            ) : level2Loading ? (
              <p className="text-sm text-muted-foreground">Loading questions…</p>
            ) : level2Error ? (
              <p className="text-sm text-destructive">
                Failed to load questions: {level2Error}
              </p>
            ) : level2Questions.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No Level 2 questions found for the selected equipment types.
              </p>
            ) : (
              Object.entries(level2Grouped).map(([typeName, questions]) => (
                <div key={typeName} className="flex flex-col gap-4">
                  <h3 className="text-base font-semibold">{typeName}</h3>
                  <div className="flex flex-col gap-4 pl-2">
                    {questions.map((q) => {
                      const qid = String(q.id)
                      return (
                        <div
                          key={qid}
                          className="flex flex-col gap-3 border-b pb-4 last:border-b-0 last:pb-0"
                        >
                          <Label className="text-sm font-medium">{q.question_text}</Label>
                          <RadioGroup
                            value={level2Answers[qid] ?? "unanswered"}
                            onValueChange={(v) =>
                              setLevel2Answer(qid, v as LevelAnswer)
                            }
                            className="flex gap-6"
                          >
                            <div className="flex items-center gap-2">
                              <RadioGroupItem value="yes" id={`l2-${qid}-yes`} />
                              <Label htmlFor={`l2-${qid}-yes`} className="font-normal">
                                Yes
                              </Label>
                            </div>
                            <div className="flex items-center gap-2">
                              <RadioGroupItem value="no" id={`l2-${qid}-no`} />
                              <Label htmlFor={`l2-${qid}-no`} className="font-normal">
                                No
                              </Label>
                            </div>
                            <div className="flex items-center gap-2">
                              <RadioGroupItem
                                value="unanswered"
                                id={`l2-${qid}-unanswered`}
                              />
                              <Label
                                htmlFor={`l2-${qid}-unanswered`}
                                className="font-normal"
                              >
                                Unanswered
                              </Label>
                            </div>
                          </RadioGroup>
                        </div>
                      )
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        ) : currentStep === 6 ? (
          (() => {
            const countAnswers = (answers: LevelAnswers) => {
              const values = Object.values(answers)
              return {
                yes: values.filter((v) => v === "yes").length,
                no: values.filter((v) => v === "no").length,
                unanswered: values.filter((v) => v === "unanswered").length,
                total: values.length,
              }
            }
            const l1 = countAnswers(level1Answers)
            const l2 = countAnswers(level2Answers)
            const selectedTypeNames = equipmentTypeOptions
              .filter((t) => selectedEquipmentTypeIds.includes(t.id))
              .map((t) => t.name)

            return (
              <div className="mt-6 flex flex-col gap-8">
                <div className="flex flex-col gap-4">
                  <h3 className="text-base font-semibold">Review Details</h3>
                  <dl className="grid grid-cols-1 gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
                    <div className="flex flex-col">
                      <dt className="text-muted-foreground">ID Number</dt>
                      <dd>{details.idNumber || <span className="text-muted-foreground">—</span>}</dd>
                    </div>
                    <div className="flex flex-col">
                      <dt className="text-muted-foreground">Review Type</dt>
                      <dd>{details.reviewType || <span className="text-muted-foreground">—</span>}</dd>
                    </div>
                    <div className="flex flex-col">
                      <dt className="text-muted-foreground">STEMS Task Number</dt>
                      <dd>{details.stemsTaskNumber || <span className="text-muted-foreground">—</span>}</dd>
                    </div>
                    <div className="flex flex-col">
                      <dt className="text-muted-foreground">Project Requestor</dt>
                      <dd>{details.projectRequestor || <span className="text-muted-foreground">—</span>}</dd>
                    </div>
                  </dl>
                </div>

                <div className="flex flex-col gap-3">
                  <h3 className="text-base font-semibold">Equipment Types</h3>
                  {selectedTypeNames.length === 0 ? (
                    <p className="text-sm text-muted-foreground">None selected.</p>
                  ) : (
                    <ul className="flex flex-wrap gap-2">
                      {selectedTypeNames.map((n) => (
                        <li
                          key={n}
                          className="rounded-md border bg-muted px-2 py-1 text-xs"
                        >
                          {n}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="flex flex-col gap-3">
                  <h3 className="text-base font-semibold">Screening Questions</h3>
                  <ul className="flex flex-col gap-2 text-sm">
                    {screeningQuestions.map((q, idx) => {
                      const a = screeningAnswers[q.id]
                      return (
                        <li key={q.id} className="flex justify-between gap-4">
                          <span className="text-muted-foreground">
                            {idx + 1}. {q.question_text}
                          </span>
                          <span className="font-medium capitalize">
                            {a ?? "—"}
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="flex flex-col gap-2 rounded-md border p-4">
                    <h3 className="text-base font-semibold">Level 1 Questions</h3>
                    <p className="text-xs text-muted-foreground">
                      {l1.total} total
                    </p>
                    <dl className="mt-1 grid grid-cols-3 gap-2 text-sm">
                      <div className="flex flex-col">
                        <dt className="text-muted-foreground text-xs">Yes</dt>
                        <dd className="font-semibold">{l1.yes}</dd>
                      </div>
                      <div className="flex flex-col">
                        <dt className="text-muted-foreground text-xs">No</dt>
                        <dd className="font-semibold">{l1.no}</dd>
                      </div>
                      <div className="flex flex-col">
                        <dt className="text-muted-foreground text-xs">Unanswered</dt>
                        <dd className="font-semibold">{l1.unanswered}</dd>
                      </div>
                    </dl>
                  </div>

                  <div className="flex flex-col gap-2 rounded-md border p-4">
                    <h3 className="text-base font-semibold">Level 2 Questions</h3>
                    <p className="text-xs text-muted-foreground">
                      {l2.total} total
                    </p>
                    <dl className="mt-1 grid grid-cols-3 gap-2 text-sm">
                      <div className="flex flex-col">
                        <dt className="text-muted-foreground text-xs">Yes</dt>
                        <dd className="font-semibold">{l2.yes}</dd>
                      </div>
                      <div className="flex flex-col">
                        <dt className="text-muted-foreground text-xs">No</dt>
                        <dd className="font-semibold">{l2.no}</dd>
                      </div>
                      <div className="flex flex-col">
                        <dt className="text-muted-foreground text-xs">Unanswered</dt>
                        <dd className="font-semibold">{l2.unanswered}</dd>
                      </div>
                    </dl>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <Label htmlFor="secondReviewerNotes" className="text-base font-semibold">
                    Second Reviewer Notes
                  </Label>
                  <Textarea
                    id="secondReviewerNotes"
                    rows={5}
                    value={secondReviewerNotes}
                    onChange={(e) => setSecondReviewerNotes(e.target.value)}
                    placeholder="Add comments for the approver…"
                  />
                </div>

                {submitError ? (
                  <div
                    role="alert"
                    className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
                  >
                    Failed to submit: {submitError}
                  </div>
                ) : null}

                <div className="flex justify-end">
                  <Button
                    size="lg"
                    className="px-8"
                    onClick={handleSubmit}
                    disabled={submitting}
                  >
                    {submitting ? "Submitting…" : "Submit for Approval"}
                  </Button>
                </div>
              </div>
            )
          })()
        ) : currentStep === 7 ? (
          (() => {
            const outcomeClass = (name: string) => {
              switch (name) {
                case "Construction Permit":
                  return "bg-red-100 text-red-800 border-red-200"
                case "Regulatory Notification":
                  return "bg-orange-100 text-orange-800 border-orange-200"
                case "Questions for Project Requestor":
                  return "bg-yellow-100 text-yellow-800 border-yellow-200"
                case "STEMS Approval":
                case "Short Form + STEMS Approval":
                  return "bg-green-100 text-green-800 border-green-200"
                default:
                  return "bg-muted text-foreground border-border"
              }
            }

            const allScreeningNo =
              screeningQuestions.length > 0 &&
              screeningQuestions.every((q) => screeningAnswers[q.id] === "no")
            const unansweredLevel1 = level1Questions.filter(
              (q) => level1Answers[String(q.id)] === "unanswered",
            )
            const triggeredLevel2 = level2Questions.filter(
              (q) => level2Answers[String(q.id)] === "yes",
            )

            const outcomeNames = new Set<string>()
            if (allScreeningNo) outcomeNames.add("Short Form + STEMS Approval")
            if (unansweredLevel1.length > 0) {
              outcomeNames.add("Questions for Project Requestor")
            }
            const outcomeIdToName = new Map(reviewOutcomes.map((o) => [o.id, o.name]))
            const triggeredWithName = triggeredLevel2.map((q) => ({
              ...q,
              outcome_name: q.triggered_outcome_id
                ? outcomeIdToName.get(q.triggered_outcome_id) ?? null
                : null,
            }))
            for (const t of triggeredWithName) {
              if (t.outcome_name) outcomeNames.add(t.outcome_name)
            }

            const outcomes = Array.from(outcomeNames)

            return (
              <div className="mt-6 flex flex-col gap-8">
                <div className="flex flex-col gap-3">
                  <h3 className="text-sm font-medium text-muted-foreground">
                    Determined Outcome
                  </h3>
                  {outcomes.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No outcome determined yet.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {outcomes.map((name) => (
                        <span
                          key={name}
                          className={cn(
                            "inline-flex items-center rounded-md border px-3 py-1.5 text-sm font-semibold",
                            outcomeClass(name),
                          )}
                        >
                          {name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-3">
                  <h3 className="text-base font-semibold">
                    Questions for Project Requestor
                  </h3>
                  {unansweredLevel1.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No unanswered Level 1 questions.
                    </p>
                  ) : (
                    <ul className="flex flex-col gap-3">
                      {unansweredLevel1.map((q) => (
                        <li
                          key={String(q.id)}
                          className="rounded-md border p-3 text-sm"
                        >
                          <div className="font-medium">{q.question_text}</div>
                          <div className="mt-1 text-xs text-muted-foreground">
                            {q.equipment_type_name}
                          </div>
                          {q.help_text ? (
                            <p className="mt-2 text-sm text-muted-foreground">
                              {q.help_text}
                            </p>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="flex flex-col gap-3">
                  <h3 className="text-base font-semibold">Triggered Regulatory Actions</h3>
                  {triggeredWithName.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No Level 2 questions answered Yes.
                    </p>
                  ) : (
                    <ul className="flex flex-col gap-3">
                      {triggeredWithName.map((q) => (
                        <li
                          key={String(q.id)}
                          className="flex items-start justify-between gap-4 rounded-md border p-3 text-sm"
                        >
                          <div>
                            <div className="font-medium">{q.question_text}</div>
                            <div className="mt-1 text-xs text-muted-foreground">
                              {q.equipment_type_name}
                            </div>
                          </div>
                          {q.outcome_name ? (
                            <span
                              className={cn(
                                "shrink-0 rounded-md border px-2 py-1 text-xs font-semibold",
                                outcomeClass(q.outcome_name),
                              )}
                            >
                              {q.outcome_name}
                            </span>
                          ) : (
                            <span className="shrink-0 text-xs text-muted-foreground">
                              No outcome mapped
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )
          })()
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">
            This step's form will go here.
          </p>
        )}
      </section>

      <footer className="flex items-center justify-between">
        <Button
          variant="outline"
          onClick={() => {
            setCurrentStep((s) => {
              let next = s - 1
              while (next >= 1 && skippedSteps.has(next)) next--
              return Math.max(1, next)
            })
          }}
          disabled={currentStep === 1}
        >
          Back
        </Button>
        <Button
          onClick={() => {
            if (currentStep === 3) {
              const answered = screeningQuestions.length
              const allNo =
                answered > 0 &&
                screeningQuestions.every((q) => screeningAnswers[q.id] === "no")
              if (allNo) {
                setSkippedSteps(new Set([4, 5]))
                setCurrentStep(6)
                return
              }
              setSkippedSteps(new Set())
            }
            setCurrentStep((s) => {
              let next = s + 1
              while (next <= steps.length && skippedSteps.has(next)) next++
              return Math.min(steps.length, next)
            })
          }}
          disabled={currentStep === steps.length}
        >
          Next
        </Button>
      </footer>
    </div>
  )
}
