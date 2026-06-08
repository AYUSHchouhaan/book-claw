import { NextResponse } from "next/server";
import { ragQuery } from "@/lib/rag";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const body = await request.json();
  const { query } = body;

  if (!query || typeof query !== "string") {
    return NextResponse.json({ error: "Query is required." }, { status: 400 });
  }

  if (query.trim().length === 0) {
    return NextResponse.json({ error: "Query cannot be empty." }, { status: 400 });
  }

  try {
    const result = await ragQuery(query);
    return NextResponse.json(result);
  } catch (error) {
    console.error("RAG query error:", error);
    const message = error instanceof Error ? error.message : "Failed to process query.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
