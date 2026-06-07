import { NextResponse } from "next/server";
import { getBookStructure } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ bookId: string }> }
) {
  const { bookId } = await context.params;
  const id = Number(bookId);
  if (Number.isNaN(id) || id < 1) {
    return NextResponse.json({ error: "Invalid book ID." }, { status: 400 });
  }

  const structure = getBookStructure(id);
  return NextResponse.json({ structure });
}
