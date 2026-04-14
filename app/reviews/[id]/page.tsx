"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { ChevronLeft } from "lucide-react"
import { createClient } from "@/utils/supabase/client"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type EquipmentTypeNested = { id: number; name: string } | { id: number; name: string }[] | null

type ReviewDetail = {
  id: string
  id_number: string
  status: string
  created_at: string | null
  project_requestor: string | null
  project_requestor_email: string | null
  stems_task_number: string | null
  notes: string | null
  second_reviewer_notes: string | null
  review_types: { name: string } | { name: string }[] | null
  review_outcomes: { name: string } | { name: string }[] | null
  review_equipment_types: { equipment_types: EquipmentTypeNested }[] | null
}

type NestedQuestion = {
  id: number
  question_text: string
  help_text: string | null
  level: number
  triggered_outcome_id: number | null
  equipment_type_id: number | null
}

type QuestionAnswerRow = {
  answer: "yes" | "no" | "unanswered"
  equipment_type_questions: NestedQuestion | NestedQuestion[] | null
}

type NestedScreeningQuestion = {
  id: number
  question_text: string
  sort_order: number
}

type ScreeningHistoryRow = {
  answer: boolean | null
  screening_questions: NestedScreeningQuestion | NestedScreeningQuestion[] | null
}

function answerBadgeClass(a: "yes" | "no" | "unanswered") {
  switch (a) {
    case "yes":
      return "bg-green-100 text-green-800 border-green-200"
    case "no":
      return "bg-red-100 text-red-800 border-red-200"
    case "unanswered":
      return "bg-gray-100 text-gray-700 border-gray-200"
  }
}

function outcomeClass(name: string) {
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

function pick<T>(v: T | T[] | null | undefined): T | null {
  if (!v) return null
  return Array.isArray(v) ? v[0] ?? null : v
}

function formatDate(iso: string | null) {
  if (!iso) return "—"
  const d = new Date(iso)
  return isNaN(d.getTime()) ? "—" : d.toLocaleString()
}

export default function ReviewDetailPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const id = params.id
  const [review, setReview] = useState<ReviewDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [panelOpen, setPanelOpen] = useState(false)
  const [questionAnswers, setQuestionAnswers] = useState<QuestionAnswerRow[]>([])
  const [screeningHistory, setScreeningHistory] = useState<ScreeningHistoryRow[]>([])
  const [outcomes, setOutcomes] = useState<Array<{ id: number; name: string }>>([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyError, setHistoryError] = useState<string | null>(null)
  const [actionLoading, setActionLoading] = useState<"approve" | "request" | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [printMode, setPrintMode] = useState<null | "short-form" | "questionnaire">(null)

  useEffect(() => {
    if (!printMode) return
    const reset = () => setPrintMode(null)
    window.addEventListener("afterprint", reset)
    const t = window.setTimeout(() => window.print(), 50)
    return () => {
      window.removeEventListener("afterprint", reset)
      window.clearTimeout(t)
    }
  }, [printMode])

  useEffect(() => {
    if (!id) return
    let cancelled = false
    const fetchReview = async () => {
      setLoading(true)
      setError(null)
      const supabase = createClient()
      const response = await supabase
        .from("reviews")
        .select(
          "id, id_number, status, created_at, project_requestor, project_requestor_email, stems_task_number, notes, second_reviewer_notes, review_types(name), review_outcomes(name), review_equipment_types(equipment_types(id, name))",
        )
        .eq("id", id)
        .maybeSingle()
      console.log("[Review detail] fetch:", response)
      if (cancelled) return
      if (response.error) {
        setError(response.error.message)
        setReview(null)
      } else {
        setReview((response.data as ReviewDetail) ?? null)
      }
      setLoading(false)
    }
    fetchReview()
    return () => {
      cancelled = true
    }
  }, [id])

  useEffect(() => {
    if (!id) return
    let cancelled = false
    const fetchHistory = async () => {
      setHistoryLoading(true)
      setHistoryError(null)
      const supabase = createClient()

      const [qaRes, saRes, oRes] = await Promise.all([
        supabase
          .from("review_question_answers")
          .select(
            "answer, equipment_type_questions(id, question_text, help_text, level, triggered_outcome_id, equipment_type_id)",
          )
          .eq("review_id", id),
        supabase
          .from("review_screening_answers")
          .select("answer, screening_questions(id, question_text, sort_order)")
          .eq("review_id", id),
        supabase.from("review_outcomes").select("id, name"),
      ])
      console.log("[Review history] fetches:", { qaRes, saRes, oRes })
      if (cancelled) return

      const firstError = qaRes.error ?? saRes.error ?? oRes.error
      if (firstError) {
        setHistoryError(firstError.message)
      } else {
        setQuestionAnswers((qaRes.data ?? []) as QuestionAnswerRow[])
        setScreeningHistory((saRes.data ?? []) as ScreeningHistoryRow[])
        setOutcomes((oRes.data ?? []) as Array<{ id: number; name: string }>)
      }
      setHistoryLoading(false)
    }
    fetchHistory()
    return () => {
      cancelled = true
    }
  }, [id])

  const typeName = pick(review?.review_types)?.name ?? "—"
  const outcomeName = pick(review?.review_outcomes)?.name ?? null
  const equipmentIdToName = new Map<number, string>(
    (review?.review_equipment_types ?? [])
      .map((rel) => pick(rel.equipment_types))
      .filter((e): e is { id: number; name: string } => Boolean(e))
      .map((e) => [e.id, e.name]),
  )
  const equipmentNames = Array.from(equipmentIdToName.values())

  const normalizedQA = questionAnswers.map((row) => ({
    answer: row.answer,
    q: pick(row.equipment_type_questions),
  }))
  const l1Unanswered = normalizedQA.filter(
    (r) => r.q?.level === 1 && r.answer === "unanswered" && r.q,
  )
  const l2Yes = normalizedQA.filter(
    (r) => r.q?.level === 2 && r.answer === "yes" && r.q,
  )

  const l1UnansweredGrouped = l1Unanswered.reduce<
    Record<string, NestedQuestion[]>
  >((acc, r) => {
    if (!r.q) return acc
    const name =
      (r.q.equipment_type_id && equipmentIdToName.get(r.q.equipment_type_id)) ||
      "Other"
    ;(acc[name] ??= []).push(r.q)
    return acc
  }, {})

  const outcomeIdToName = new Map(outcomes.map((o) => [o.id, o.name]))
  const l2YesWithOutcome = l2Yes.map((r) => ({
    q: r.q!,
    outcome_name: r.q?.triggered_outcome_id
      ? outcomeIdToName.get(r.q.triggered_outcome_id) ?? null
      : null,
    equipment_type_name:
      (r.q?.equipment_type_id && equipmentIdToName.get(r.q.equipment_type_id)) ||
      "Other",
  }))

  const screeningHistorySorted = [...screeningHistory]
    .map((row) => ({
      answer: row.answer,
      question: pick(row.screening_questions),
    }))
    .sort((a, b) => (a.question?.sort_order ?? 0) - (b.question?.sort_order ?? 0))

  const allScreeningNo =
    screeningHistorySorted.length > 0 &&
    screeningHistorySorted.every((r) => r.answer === false)

  const groupByEquipmentAndLevel = (level: number) =>
    normalizedQA
      .filter((r) => r.q?.level === level)
      .reduce<Record<string, Array<{ q: NestedQuestion; answer: "yes" | "no" | "unanswered" }>>>(
        (acc, r) => {
          if (!r.q) return acc
          const name =
            (r.q.equipment_type_id && equipmentIdToName.get(r.q.equipment_type_id)) ||
            "Other"
          ;(acc[name] ??= []).push({ q: r.q, answer: r.answer })
          return acc
        },
        {},
      )

  const level1History = groupByEquipmentAndLevel(1)
  const level2History = groupByEquipmentAndLevel(2)
  const computedOutcomes = (() => {
    const set = new Set<string>()
    if (allScreeningNo) set.add("Short Form + STEMS Approval")
    if (l1Unanswered.length > 0) set.add("Questions for Project Requestor")
    for (const row of l2YesWithOutcome) {
      if (row.outcome_name) set.add(row.outcome_name)
    }
    return Array.from(set)
  })()

  const handleDelete = async () => {
    if (!id) return
    const ok = window.confirm(
      `Delete review ${review?.id_number ?? ""}? This will permanently remove all answers and cannot be undone.`,
    )
    if (!ok) return

    setDeleting(true)
    setDeleteError(null)
    const supabase = createClient()
    const { error } = await supabase.from("reviews").delete().eq("id", id)
    if (error) {
      setDeleteError(error.message)
      setDeleting(false)
      return
    }
    router.push("/reviews")
  }

  const updateStatus = async (next: "approved" | "in_progress") => {
    if (!id) return
    setActionLoading(next === "approved" ? "approve" : "request")
    setActionError(null)
    const supabase = createClient()

    const patch: { status: string; outcome_id?: number | null } = { status: next }
    if (next === "approved") {
      const primary = computedOutcomes[0] ?? null
      const outcomeId = primary
        ? outcomes.find((o) => o.name === primary)?.id ?? null
        : null
      patch.outcome_id = outcomeId
    }

    const { error } = await supabase.from("reviews").update(patch).eq("id", id)
    if (error) {
      setActionError(error.message)
    } else {
      setReview((prev) =>
        prev
          ? {
              ...prev,
              status: next,
              review_outcomes:
                next === "approved" && patch.outcome_id != null
                  ? { name: outcomes.find((o) => o.id === patch.outcome_id)?.name ?? "" }
                  : prev.review_outcomes,
            }
          : prev,
      )
      setPanelOpen(false)
    }
    setActionLoading(null)
  }

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-4xl flex-col gap-8 p-8">
      <div>
        <Button variant="ghost" size="sm" asChild>
          <Link href="/reviews">
            <ChevronLeft className="h-4 w-4" />
            Back to Reviews
          </Link>
        </Button>
      </div>

      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Review</h1>
        <div className="flex items-center gap-2">
          <Button variant="outline" asChild>
            <Link href="/reviews">All Reviews</Link>
          </Button>
          {review &&
          ["in_progress", "pending_requestor", "quarantine"].includes(review.status) ? (
            <Button asChild>
              <Link href={`/reviews/${id}/edit`}>Continue</Link>
            </Button>
          ) : null}
          <Button
            variant="destructive"
            onClick={handleDelete}
            disabled={deleting || loading || !review}
          >
            {deleting ? "Deleting…" : "Delete"}
          </Button>
        </div>
      </header>

      {deleteError ? (
        <div
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
        >
          Failed to delete: {deleteError}
        </div>
      ) : null}

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading review…</p>
      ) : error ? (
        <p className="text-sm text-destructive">Failed to load: {error}</p>
      ) : !review ? (
        <p className="text-sm text-muted-foreground">Review not found.</p>
      ) : (
        <>
          <section className="rounded-lg border bg-card p-6">
            <h2 className="text-base font-semibold">Details</h2>
            <dl className="mt-4 grid grid-cols-1 gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
              <div className="flex flex-col">
                <dt className="text-muted-foreground">ID Number</dt>
                <dd>{review.id_number}</dd>
              </div>
              <div className="flex flex-col">
                <dt className="text-muted-foreground">Review Type</dt>
                <dd>{typeName}</dd>
              </div>
              <div className="flex flex-col">
                <dt className="text-muted-foreground">Project Requestor</dt>
                <dd>{review.project_requestor ?? "—"}</dd>
              </div>
              <div className="flex flex-col">
                <dt className="text-muted-foreground">Status</dt>
                <dd className="capitalize">{review.status.replace("_", " ")}</dd>
              </div>
              <div className="flex flex-col">
                <dt className="text-muted-foreground">Created</dt>
                <dd>{formatDate(review.created_at)}</dd>
              </div>
            </dl>
          </section>

          <section className="rounded-lg border bg-card p-6">
            <h2 className="text-base font-semibold">Equipment Types</h2>
            {equipmentNames.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">None selected.</p>
            ) : (
              <ul className="mt-3 flex flex-wrap gap-2">
                {equipmentNames.map((n) => (
                  <li key={n} className="rounded-md border bg-muted px-2 py-1 text-xs">
                    {n}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-lg border bg-card p-6">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-base font-semibold">Outcome</h2>
              <div className="flex items-center gap-2">
                {l1Unanswered.length > 0 ? (
                  <Button
                    variant="outline"
                    onClick={() => setPrintMode("questionnaire")}
                  >
                    Generate Questionnaire
                  </Button>
                ) : null}
                {review.status === "approved" &&
                outcomeName === "Short Form + STEMS Approval" ? (
                  <Button onClick={() => setPrintMode("short-form")}>
                    Generate Short Form
                  </Button>
                ) : null}
              </div>
            </div>
            {outcomeName ? (
              <span className="mt-3 inline-flex rounded-md border bg-muted px-3 py-1.5 text-sm font-semibold">
                {outcomeName}
              </span>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">No outcome recorded.</p>
            )}
          </section>

          <section className="rounded-lg border bg-card p-6">
            <h2 className="text-base font-semibold">Review History</h2>
            {historyLoading ? (
              <p className="mt-3 text-sm text-muted-foreground">Loading…</p>
            ) : historyError ? (
              <p className="mt-3 text-sm text-destructive">Failed to load: {historyError}</p>
            ) : (
              <div className="mt-6 flex flex-col gap-8">
                <div className="flex flex-col gap-3">
                  <h3 className="text-sm font-semibold">Screening Questions</h3>
                  {screeningHistorySorted.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No answers recorded.</p>
                  ) : (
                    <ul className="flex flex-col gap-2 text-sm">
                      {screeningHistorySorted.map((r, idx) => {
                        const label =
                          r.answer === true
                            ? "yes"
                            : r.answer === false
                              ? "no"
                              : "unanswered"
                        return (
                          <li
                            key={r.question?.id ?? idx}
                            className="flex items-start justify-between gap-4 border-b pb-2 last:border-b-0"
                          >
                            <span className="text-muted-foreground">
                              {(r.question?.sort_order ?? idx + 1) + "."}{" "}
                              {r.question?.question_text ?? "—"}
                            </span>
                            <span
                              className={cn(
                                "shrink-0 rounded-md border px-2 py-0.5 text-xs font-semibold capitalize",
                                answerBadgeClass(label),
                              )}
                            >
                              {label}
                            </span>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </div>

                <div className="flex flex-col gap-3">
                  <h3 className="text-sm font-semibold">Level 1 Questions</h3>
                  {Object.keys(level1History).length === 0 ? (
                    <p className="text-sm text-muted-foreground">No Level 1 answers.</p>
                  ) : (
                    Object.entries(level1History).map(([typeName, entries]) => (
                      <div key={typeName} className="flex flex-col gap-2">
                        <h4 className="text-sm font-medium">{typeName}</h4>
                        <ul className="flex flex-col gap-2 pl-2">
                          {entries.map(({ q, answer }) => (
                            <li
                              key={q.id}
                              className="flex items-start justify-between gap-4 rounded-md border p-3 text-sm"
                            >
                              <span className="font-medium">{q.question_text}</span>
                              <span
                                className={cn(
                                  "shrink-0 rounded-md border px-2 py-0.5 text-xs font-semibold capitalize",
                                  answerBadgeClass(answer),
                                )}
                              >
                                {answer}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))
                  )}
                </div>

                <div className="flex flex-col gap-3">
                  <h3 className="text-sm font-semibold">Level 2 Questions</h3>
                  {Object.keys(level2History).length === 0 ? (
                    <p className="text-sm text-muted-foreground">No Level 2 answers.</p>
                  ) : (
                    Object.entries(level2History).map(([typeName, entries]) => (
                      <div key={typeName} className="flex flex-col gap-2">
                        <h4 className="text-sm font-medium">{typeName}</h4>
                        <ul className="flex flex-col gap-2 pl-2">
                          {entries.map(({ q, answer }) => {
                            const triggered =
                              answer === "yes" && q.triggered_outcome_id
                                ? outcomeIdToName.get(q.triggered_outcome_id) ?? null
                                : null
                            return (
                              <li
                                key={q.id}
                                className="flex items-start justify-between gap-4 rounded-md border p-3 text-sm"
                              >
                                <span className="font-medium">{q.question_text}</span>
                                <div className="flex shrink-0 items-center gap-2">
                                  {triggered ? (
                                    <span
                                      className={cn(
                                        "rounded-md border px-2 py-0.5 text-xs font-semibold",
                                        outcomeClass(triggered),
                                      )}
                                    >
                                      {triggered}
                                    </span>
                                  ) : null}
                                  <span
                                    className={cn(
                                      "rounded-md border px-2 py-0.5 text-xs font-semibold capitalize",
                                      answerBadgeClass(answer),
                                    )}
                                  >
                                    {answer}
                                  </span>
                                </div>
                              </li>
                            )
                          })}
                        </ul>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </section>

          {review.status === "quarantine" ? (
            <section className="rounded-lg border bg-card p-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold">Second Reviewer</h2>
                  <p className="text-sm text-muted-foreground">
                    This review is in quarantine awaiting second review.
                  </p>
                </div>
                {!panelOpen ? (
                  <Button onClick={() => setPanelOpen(true)}>Open for Review</Button>
                ) : (
                  <Button variant="ghost" onClick={() => setPanelOpen(false)}>
                    Close
                  </Button>
                )}
              </div>

              {panelOpen ? (
                <div className="mt-6 flex flex-col gap-6 border-t pt-6">
                  {historyLoading ? (
                    <p className="text-sm text-muted-foreground">Loading review data…</p>
                  ) : historyError ? (
                    <p className="text-sm text-destructive">Failed to load: {historyError}</p>
                  ) : (
                    <>
                      <div className="flex flex-col gap-2">
                        <h3 className="text-sm font-semibold">Second Reviewer Notes</h3>
                        {review.second_reviewer_notes ? (
                          <p className="whitespace-pre-wrap rounded-md border bg-muted/30 p-3 text-sm">
                            {review.second_reviewer_notes}
                          </p>
                        ) : (
                          <p className="text-sm text-muted-foreground">No notes provided.</p>
                        )}
                      </div>

                      <div className="flex flex-col gap-3">
                        <h3 className="text-sm font-semibold">Determined Outcome</h3>
                        {computedOutcomes.length === 0 ? (
                          <p className="text-sm text-muted-foreground">
                            No outcome determined.
                          </p>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            {computedOutcomes.map((n) => (
                              <span
                                key={n}
                                className={cn(
                                  "inline-flex items-center rounded-md border px-3 py-1.5 text-sm font-semibold",
                                  outcomeClass(n),
                                )}
                              >
                                {n}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col gap-3">
                        <h3 className="text-sm font-semibold">
                          Level 1 Unanswered — Questions for Project Requestor
                        </h3>
                        {Object.keys(l1UnansweredGrouped).length === 0 ? (
                          <p className="text-sm text-muted-foreground">
                            No unanswered Level 1 questions.
                          </p>
                        ) : (
                          Object.entries(l1UnansweredGrouped).map(([typeName, qs]) => (
                            <div key={typeName} className="flex flex-col gap-2">
                              <h4 className="text-sm font-medium">{typeName}</h4>
                              <ul className="flex flex-col gap-2 pl-2">
                                {qs.map((q) => (
                                  <li
                                    key={q.id}
                                    className="rounded-md border p-3 text-sm"
                                  >
                                    <div className="font-medium">{q.question_text}</div>
                                    {q.help_text ? (
                                      <p className="mt-1 text-sm text-muted-foreground">
                                        {q.help_text}
                                      </p>
                                    ) : null}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ))
                        )}
                      </div>

                      <div className="flex flex-col gap-3">
                        <h3 className="text-sm font-semibold">
                          Level 2 Yes — Triggered Regulatory Actions
                        </h3>
                        {l2YesWithOutcome.length === 0 ? (
                          <p className="text-sm text-muted-foreground">
                            No Level 2 Yes answers.
                          </p>
                        ) : (
                          <ul className="flex flex-col gap-2">
                            {l2YesWithOutcome.map((row) => (
                              <li
                                key={row.q.id}
                                className="flex items-start justify-between gap-4 rounded-md border p-3 text-sm"
                              >
                                <div>
                                  <div className="font-medium">{row.q.question_text}</div>
                                  <div className="mt-1 text-xs text-muted-foreground">
                                    {row.equipment_type_name}
                                  </div>
                                </div>
                                {row.outcome_name ? (
                                  <span
                                    className={cn(
                                      "shrink-0 rounded-md border px-2 py-1 text-xs font-semibold",
                                      outcomeClass(row.outcome_name),
                                    )}
                                  >
                                    {row.outcome_name}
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

                      {actionError ? (
                        <div
                          role="alert"
                          className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
                        >
                          Action failed: {actionError}
                        </div>
                      ) : null}

                      <div className="flex items-center justify-end gap-3 border-t pt-4">
                        <Button
                          variant="outline"
                          onClick={() => updateStatus("in_progress")}
                          disabled={actionLoading !== null}
                        >
                          {actionLoading === "request"
                            ? "Updating…"
                            : "Request Changes"}
                        </Button>
                        <Button
                          onClick={() => updateStatus("approved")}
                          disabled={actionLoading !== null}
                        >
                          {actionLoading === "approve" ? "Approving…" : "Approve"}
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              ) : null}
            </section>
          ) : null}

          {printMode === "short-form" ? (
            <ShortFormPrintArea
              review={review}
              typeName={typeName}
              screeningRows={screeningHistorySorted}
            />
          ) : null}

          {printMode === "questionnaire" ? (
            <QuestionnairePrintArea
              review={review}
              typeName={typeName}
              unansweredGrouped={l1UnansweredGrouped}
            />
          ) : null}
        </>
      )}
    </div>
  )
}

function ShortFormPrintArea({
  review,
  typeName,
  screeningRows,
}: {
  review: ReviewDetail
  typeName: string
  screeningRows: Array<{
    answer: boolean | null
    question: NestedScreeningQuestion | null
  }>
}) {
  const reviewDate = review.created_at
    ? new Date(review.created_at).toLocaleDateString()
    : "—"
  const today = new Date().toLocaleDateString()

  const Box = ({ checked }: { checked: boolean }) => (
    <span
      style={{
        display: "inline-block",
        width: 12,
        height: 12,
        border: "1px solid #000",
        textAlign: "center",
        lineHeight: "10px",
        fontSize: 10,
        marginRight: 6,
        verticalAlign: "middle",
      }}
    >
      {checked ? "✓" : ""}
    </span>
  )

  return (
    <>
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #short-form-print, #short-form-print * { visibility: visible !important; }
          #short-form-print { position: absolute; left: 0; top: 0; width: 100%; padding: 24px; }
          @page { margin: 0.75in; }
        }
        #short-form-print { display: none; }
        @media print { #short-form-print { display: block; } }
      `}</style>
      <div id="short-form-print" style={{ color: "#000", fontFamily: "serif" }}>
        <header style={{ borderBottom: "2px solid #000", paddingBottom: 8, marginBottom: 16 }}>
          <h1 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>
            Environmental Review MOC Quick Form
          </h1>
          <p style={{ fontSize: 12, margin: "4px 0 0 0" }}>
            Review Date: {reviewDate}
          </p>
        </header>

        <section style={{ marginBottom: 20 }}>
          <h2 style={{ fontSize: 14, fontWeight: 700, margin: "0 0 8px 0" }}>Review Details</h2>
          <table style={{ width: "100%", fontSize: 12, borderCollapse: "collapse" }}>
            <tbody>
              <tr>
                <td style={{ padding: "4px 8px", width: "33%", fontWeight: 600 }}>ID Number</td>
                <td style={{ padding: "4px 8px" }}>{review.id_number}</td>
              </tr>
              <tr>
                <td style={{ padding: "4px 8px", fontWeight: 600 }}>Review Type</td>
                <td style={{ padding: "4px 8px" }}>{typeName}</td>
              </tr>
              <tr>
                <td style={{ padding: "4px 8px", fontWeight: 600 }}>STEMS Task Number</td>
                <td style={{ padding: "4px 8px" }}>{review.stems_task_number ?? "—"}</td>
              </tr>
              <tr>
                <td style={{ padding: "4px 8px", fontWeight: 600 }}>Project Requestor</td>
                <td style={{ padding: "4px 8px" }}>{review.project_requestor ?? "—"}</td>
              </tr>
              <tr>
                <td style={{ padding: "4px 8px", fontWeight: 600 }}>Project Requestor Email</td>
                <td style={{ padding: "4px 8px" }}>{review.project_requestor_email ?? "—"}</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section style={{ marginBottom: 20 }}>
          <h2 style={{ fontSize: 14, fontWeight: 700, margin: "0 0 8px 0" }}>
            Screening Questions
          </h2>
          <ol style={{ fontSize: 12, paddingLeft: 20, margin: 0 }}>
            {screeningRows.map((r, idx) => (
              <li key={r.question?.id ?? idx} style={{ marginBottom: 8 }}>
                <div>{r.question?.question_text ?? "—"}</div>
                <div style={{ marginTop: 4 }}>
                  <Box checked={r.answer === true} />
                  <span style={{ marginRight: 16 }}>Yes</span>
                  <Box checked={r.answer === false} />
                  <span>No</span>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section style={{ marginBottom: 24 }}>
          <h2 style={{ fontSize: 14, fontWeight: 700, margin: "0 0 8px 0" }}>
            Environmental Review Summary
          </h2>
          <p style={{ fontSize: 12, margin: 0 }}>
            Canned paragraph to be provided by Mike.
          </p>
        </section>

        <footer style={{ borderTop: "1px solid #000", paddingTop: 16, fontSize: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 32 }}>
            <div style={{ flex: 1 }}>
              <div style={{ marginBottom: 4 }}>Reviewer:</div>
              <div style={{ borderBottom: "1px solid #000", height: 28 }} />
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ marginBottom: 4 }}>Date Completed:</div>
              <div style={{ borderBottom: "1px solid #000", height: 28, paddingLeft: 4 }}>
                {today}
              </div>
            </div>
          </div>
        </footer>
      </div>
    </>
  )
}

function QuestionnairePrintArea({
  review,
  typeName,
  unansweredGrouped,
}: {
  review: ReviewDetail
  typeName: string
  unansweredGrouped: Record<string, NestedQuestion[]>
}) {
  const today = new Date().toLocaleDateString()
  const reviewerName = "[Reviewer Name]"

  return (
    <>
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #questionnaire-print, #questionnaire-print * { visibility: visible !important; }
          #questionnaire-print { position: absolute; left: 0; top: 0; width: 100%; padding: 24px; }
          @page { margin: 0.75in; }
        }
        #questionnaire-print { display: none; }
        @media print { #questionnaire-print { display: block; } }
      `}</style>
      <div id="questionnaire-print" style={{ color: "#000", fontFamily: "serif" }}>
        <header style={{ borderBottom: "2px solid #000", paddingBottom: 8, marginBottom: 16 }}>
          <h1 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>
            Environmental Review — Project Requestor Questionnaire
          </h1>
        </header>

        <section style={{ marginBottom: 20 }}>
          <table style={{ width: "100%", fontSize: 12, borderCollapse: "collapse" }}>
            <tbody>
              <tr>
                <td style={{ padding: "4px 8px", width: "33%", fontWeight: 600 }}>ID Number</td>
                <td style={{ padding: "4px 8px" }}>{review.id_number}</td>
              </tr>
              <tr>
                <td style={{ padding: "4px 8px", fontWeight: 600 }}>Review Type</td>
                <td style={{ padding: "4px 8px" }}>{typeName}</td>
              </tr>
              <tr>
                <td style={{ padding: "4px 8px", fontWeight: 600 }}>Project Requestor</td>
                <td style={{ padding: "4px 8px" }}>{review.project_requestor ?? "—"}</td>
              </tr>
              <tr>
                <td style={{ padding: "4px 8px", fontWeight: 600 }}>Project Requestor Email</td>
                <td style={{ padding: "4px 8px" }}>{review.project_requestor_email ?? "—"}</td>
              </tr>
              <tr>
                <td style={{ padding: "4px 8px", fontWeight: 600 }}>STEMS Task Number</td>
                <td style={{ padding: "4px 8px" }}>{review.stems_task_number ?? "—"}</td>
              </tr>
              <tr>
                <td style={{ padding: "4px 8px", fontWeight: 600 }}>Date</td>
                <td style={{ padding: "4px 8px" }}>{today}</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section style={{ marginBottom: 20 }}>
          <p style={{ fontSize: 12, lineHeight: 1.5, margin: 0 }}>
            The following information is required to complete the environmental review
            for your project. Please provide responses to all questions below and return
            to {reviewerName} at your earliest convenience.
          </p>
        </section>

        <section style={{ marginBottom: 24 }}>
          {Object.keys(unansweredGrouped).length === 0 ? (
            <p style={{ fontSize: 12 }}>No outstanding questions.</p>
          ) : (
            Object.entries(unansweredGrouped).map(([typeGroupName, qs]) => (
              <div key={typeGroupName} style={{ marginBottom: 16 }}>
                <h2
                  style={{
                    fontSize: 13,
                    fontWeight: 700,
                    margin: "0 0 8px 0",
                    borderBottom: "1px solid #999",
                    paddingBottom: 4,
                  }}
                >
                  {typeGroupName}
                </h2>
                <ol style={{ fontSize: 12, paddingLeft: 20, margin: 0 }}>
                  {qs.map((q) => (
                    <li key={q.id} style={{ marginBottom: 10 }}>
                      <div style={{ fontWeight: 600 }}>{q.question_text}</div>
                      {q.help_text ? (
                        <ul style={{ margin: "4px 0 0 0", paddingLeft: 18 }}>
                          {q.help_text
                            .split(/\n+/)
                            .map((line) => line.trim())
                            .filter(Boolean)
                            .map((line, i) => (
                              <li key={i} style={{ fontSize: 11, color: "#333" }}>
                                {line}
                              </li>
                            ))}
                        </ul>
                      ) : null}
                    </li>
                  ))}
                </ol>
              </div>
            ))
          )}
        </section>

        <footer style={{ borderTop: "1px solid #000", paddingTop: 16, fontSize: 12 }}>
          <div style={{ marginBottom: 8 }}>Please return completed questionnaire to:</div>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 32 }}>
            <div style={{ flex: 1 }}>
              <div style={{ marginBottom: 4 }}>Reviewer:</div>
              <div style={{ borderBottom: "1px solid #000", height: 24, paddingLeft: 4 }}>
                {reviewerName}
              </div>
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ marginBottom: 4 }}>Date Requested:</div>
              <div style={{ borderBottom: "1px solid #000", height: 24, paddingLeft: 4 }}>
                {today}
              </div>
            </div>
          </div>
        </footer>
      </div>
    </>
  )
}
