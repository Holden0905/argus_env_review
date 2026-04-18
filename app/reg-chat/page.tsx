"use client";

import { useState } from "react";
import ReactMarkdown from "react-markdown";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function RegChatPage() {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [sources, setSources] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!question.trim() || loading) return;

    setLoading(true);
    setAnswer("");
    setSources([]);
    setError("");

    try {
      const res = await fetch("/api/reg-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: question.trim() }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Something went wrong");
        return;
      }

      setAnswer(data.answer);
      setSources(data.sources ?? []);
    } catch {
      setError("Failed to reach the server");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-8 py-12">
      <h1 className="text-2xl font-bold tracking-tight">
        Regulatory Compliance Chat
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Ask questions about 40 CFR Part 63 Subpart FFFF
      </p>

      <form onSubmit={handleSubmit} className="mt-8 flex gap-2">
        <Input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="e.g. What are the emission limits for process vents?"
          disabled={loading}
        />
        <Button type="submit" disabled={loading || !question.trim()}>
          {loading ? "Asking..." : "Ask"}
        </Button>
      </form>

      {error && (
        <div className="mt-6 rounded-lg border border-destructive/50 bg-destructive/5 p-4 text-sm text-destructive">
          {error}
        </div>
      )}

      {answer && (
        <div className="mt-6 space-y-4">
          <div className="rounded-lg border bg-muted/30 p-4">
            <h2 className="mb-2 text-sm font-semibold">Answer</h2>
            <div className="prose prose-sm max-w-none text-sm leading-relaxed">
              <ReactMarkdown>{answer}</ReactMarkdown>
            </div>
          </div>

          {sources.length > 0 && (
            <div className="rounded-lg border p-4">
              <h2 className="mb-2 text-sm font-semibold">Sources</h2>
              <ul className="list-inside list-disc space-y-1 text-sm text-muted-foreground">
                {sources.map((source, i) => (
                  <li key={i}>{source}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
