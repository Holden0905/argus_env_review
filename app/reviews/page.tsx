"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { createClient } from "@/utils/supabase/client"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

function statusBadgeClass(status: string) {
  switch (status) {
    case "quarantine":
      return "bg-yellow-100 text-yellow-800 border-yellow-200"
    case "approved":
      return "bg-green-100 text-green-800 border-green-200"
    case "in_progress":
      return "bg-blue-100 text-blue-800 border-blue-200"
    case "draft":
    case "closed":
      return "bg-gray-100 text-gray-800 border-gray-200"
    default:
      return "bg-muted text-foreground border-border"
  }
}

type ReviewRow = {
  id: string
  id_number: string
  status: string
  created_at: string | null
  project_requestor: string | null
  review_types: { name: string } | { name: string }[] | null
}

function typeName(rt: ReviewRow["review_types"]): string {
  if (!rt) return "—"
  return Array.isArray(rt) ? rt[0]?.name ?? "—" : rt.name
}

function formatDate(iso: string | null) {
  if (!iso) return "—"
  const d = new Date(iso)
  return isNaN(d.getTime()) ? "—" : d.toLocaleString()
}

export default function ReviewsListPage() {
  const router = useRouter()
  const [rows, setRows] = useState<ReviewRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const fetchRows = async () => {
      setLoading(true)
      setError(null)
      const supabase = createClient()
      const response = await supabase
        .from("reviews")
        .select("id, id_number, status, created_at, project_requestor, review_types(name)")
        .order("created_at", { ascending: false })
      console.log("[Reviews list] fetch:", response)
      if (cancelled) return
      if (response.error) {
        setError(response.error.message)
      } else {
        setRows((response.data ?? []) as ReviewRow[])
      }
      setLoading(false)
    }
    fetchRows()
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-8 p-8">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Environmental Reviews</h1>
        <Button asChild>
          <Link href="/reviews/new">New Review</Link>
        </Button>
      </header>

      <section className="rounded-lg border bg-card">
        {loading ? (
          <p className="p-6 text-sm text-muted-foreground">Loading reviews…</p>
        ) : error ? (
          <p className="p-6 text-sm text-destructive">Failed to load: {error}</p>
        ) : rows.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">No reviews yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">ID Number</th>
                  <th className="px-4 py-3 font-medium">Review Type</th>
                  <th className="px-4 py-3 font-medium">Project Requestor</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Created</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => router.push(`/reviews/${r.id}`)}
                    className="cursor-pointer border-b last:border-b-0 hover:bg-muted/20"
                  >
                    <td className="px-4 py-3 font-medium">{r.id_number}</td>
                    <td className="px-4 py-3">{typeName(r.review_types)}</td>
                    <td className="px-4 py-3">{r.project_requestor ?? "—"}</td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold capitalize",
                          statusBadgeClass(r.status),
                        )}
                      >
                        {r.status.replace("_", " ")}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{formatDate(r.created_at)}</td>
                    <td className="px-4 py-3 text-right">
                      {["in_progress", "pending_requestor", "quarantine"].includes(
                        r.status,
                      ) ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={(e) => {
                            e.stopPropagation()
                            router.push(`/reviews/${r.id}/edit`)
                          }}
                        >
                          Continue
                        </Button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
