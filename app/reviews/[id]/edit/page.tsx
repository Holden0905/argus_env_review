"use client"

import { useParams } from "next/navigation"
import { ReviewForm } from "@/components/review-form"

export default function EditReviewPage() {
  const params = useParams<{ id: string }>()
  return <ReviewForm reviewId={params.id} />
}
