import { NextResponse } from "next/server";
import { getBooks } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  const books = getBooks();
  return NextResponse.json({ books });
}
