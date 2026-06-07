import { NextResponse } from "next/server";
import { embedTexts } from "@/lib/embeddings";
import { addVectorsToLance } from "@/lib/lancedb";
import {
  getBookById,
  getUnembeddedChunksByBook,
  insertChunkEmbedding,
} from "@/lib/db";

export const runtime = "nodejs";
export const maxDuration = 300;

const BATCH_SIZE = 16;

export async function POST(
  _request: Request,
  context: { params: Promise<{ bookId: string }> }
) {
  const { bookId } = await context.params;
  const id = Number(bookId);

  if (Number.isNaN(id) || id < 1) {
    return NextResponse.json({ error: "Invalid book ID." }, { status: 400 });
  }

  const book = getBookById(id);
  if (!book) {
    return NextResponse.json({ error: "Book not found." }, { status: 404 });
  }

  const pendingChunks = getUnembeddedChunksByBook(id);
  if (pendingChunks.length === 0) {
    return NextResponse.json({
      success: true,
      bookId: id,
      embedded: 0,
      message: "All chunks are already embedded.",
    });
  }

  let embeddedCount = 0;

  try {
    for (let index = 0; index < pendingChunks.length; index += BATCH_SIZE) {
      const batch = pendingChunks.slice(index, index + BATCH_SIZE);
      const vectors = await embedTexts(batch.map((chunk) => chunk.text));

      const lanceRows = batch.map((chunk, batchIndex) => ({
        vector_id: crypto.randomUUID(),
        vector: vectors[batchIndex],
        text: chunk.text,
      }));

      await addVectorsToLance(lanceRows);

      for (let rowIndex = 0; rowIndex < batch.length; rowIndex += 1) {
        insertChunkEmbedding(batch[rowIndex].id, lanceRows[rowIndex].vector_id);
        embeddedCount += 1;
      }
    }

    return NextResponse.json({
      success: true,
      bookId: id,
      embedded: embeddedCount,
      message: `Embedded ${embeddedCount} chunks into LanceDB.`,
    });
  } catch (error) {
    console.error("Embedding error:", error);
    return NextResponse.json(
      {
        error: "Failed to embed chunks.",
        embedded: embeddedCount,
      },
      { status: 500 }
    );
  }
}
