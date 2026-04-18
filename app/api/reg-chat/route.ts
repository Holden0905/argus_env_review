const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

export async function POST(request: Request) {
  const { question } = (await request.json()) as { question: string };

  if (!question || typeof question !== "string") {
    return Response.json({ error: "question is required" }, { status: 400 });
  }

  // 1. Full-text search for matching chunks in Supabase
  const { createClient } = await import("@supabase/supabase-js");
  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  const { data: chunks, error: matchError } = await supabase
    .from("reg_chunks")
    .select("id, regulation, section, slug, content, last_updated")
    .textSearch("content_fts", question, { type: "websearch" })
    .limit(5);

  if (matchError) {
    console.error("Text search failed:", matchError);
    return Response.json(
      { error: "Text search failed", details: matchError.message },
      { status: 502 }
    );
  }

  console.log("Text search results:", chunks?.length);
  console.log("Chunks found:", chunks?.length, chunks?.map(c => c.slug));
  const typedChunks = (chunks ?? []) as { content: string; section: string; slug: string }[];

  if (typedChunks.length === 0) {
    return Response.json({
      answer: "I couldn't find relevant sections in my knowledge base for that question. Try rephrasing or ask about a specific section like equipment leaks, storage tanks, or transfer racks.",
      sources: [],
    });
  }

  const context = typedChunks
    .map((chunk, i) => `[Source ${i + 1}: ${chunk.section}]\n${chunk.content}`)
    .join("\n\n");

  const sources = typedChunks.map((c) => c.section);

  // 2. Send to Anthropic Claude
  const anthropicRes = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": process.env.ANTHROPIC_API_KEY!,
      "anthropic-version": "2023-06-01",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: 2000,
      system:
        "You are a compliance assistant specializing in 40 CFR Part 63 Subpart FFFF (the Miscellaneous Organic Chemical Manufacturing NESHAP, also called the MON).\n\nAnswer the user's question using the regulatory context provided. If the context doesn't fully cover the question, answer with what you can from what's provided and note which sections would have additional detail.\n\nNever tell the user that context is missing. Never ask the user to paste regulatory text. Never suggest the user go look something up themselves. Always provide the most helpful answer you can based on what you have.",
      messages: [
        {
          role: "user",
          content: `Regulatory context:\n\n${context}\n\nQuestion: ${question}`,
        },
      ],
    }),
  });

  if (!anthropicRes.ok) {
    const err = await anthropicRes.text();
    console.error("Anthropic request failed:", anthropicRes.status, err);
    return Response.json(
      { error: "Anthropic request failed", details: err },
      { status: 502 }
    );
  }

  const anthropicData = await anthropicRes.json();
  const answer =
    anthropicData.content?.[0]?.text ?? "No answer was generated.";

  return Response.json({ answer, sources });
}
