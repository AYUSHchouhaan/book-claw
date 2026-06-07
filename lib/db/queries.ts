import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "./index";
import { books, chapters, chunks, chunkEmbeddings } from "./schema";

export const MAX_CHUNK_LENGTH = 1000;

export function getBooks() {
  return db.select().from(books).orderBy(asc(books.id)).all();
}

export function getBookById(bookId: number) {
  return db.select().from(books).where(eq(books.id, bookId)).get();
}

export function getChaptersByBook(bookId: number) {
  return db
    .select()
    .from(chapters)
    .where(eq(chapters.bookId, bookId))
    .orderBy(asc(chapters.id))
    .all();
}

export function getBookStructure(bookId: number) {
  return getChaptersByBook(bookId);
}

export function getChunksByBook(bookId: number) {
  return db
    .select({
      id: chunks.id,
      chapterId: chunks.chapterId,
      text: chunks.text,
    })
    .from(chunks)
    .innerJoin(chapters, eq(chunks.chapterId, chapters.id))
    .where(eq(chapters.bookId, bookId))
    .orderBy(asc(chunks.id))
    .all();
}

export function getUnembeddedChunksByBook(bookId: number) {
  return db
    .select({
      id: chunks.id,
      text: chunks.text,
    })
    .from(chunks)
    .innerJoin(chapters, eq(chunks.chapterId, chapters.id))
    .leftJoin(chunkEmbeddings, eq(chunkEmbeddings.chunkId, chunks.id))
    .where(and(eq(chapters.bookId, bookId), isNull(chunkEmbeddings.id)))
    .orderBy(asc(chunks.id))
    .all();
}

export function getEmbeddedChunkCount(bookId: number) {
  const result = db
    .select({ count: sql<number>`count(*)` })
    .from(chunkEmbeddings)
    .innerJoin(chunks, eq(chunkEmbeddings.chunkId, chunks.id))
    .innerJoin(chapters, eq(chunks.chapterId, chapters.id))
    .where(eq(chapters.bookId, bookId))
    .get();

  return result?.count ?? 0;
}

export function insertChunkEmbedding(chunkId: number, vectorId: string) {
  return db.insert(chunkEmbeddings).values({ chunkId, vectorId }).run();
}

export function getChunkByVectorId(vectorId: string) {
  return db
    .select({
      chunkId: chunks.id,
      text: chunks.text,
      chapterId: chunks.chapterId,
      chapterTitle: chapters.title,
      bookId: chapters.bookId,
      bookTitle: books.title,
    })
    .from(chunkEmbeddings)
    .innerJoin(chunks, eq(chunkEmbeddings.chunkId, chunks.id))
    .innerJoin(chapters, eq(chunks.chapterId, chapters.id))
    .innerJoin(books, eq(chapters.bookId, books.id))
    .where(eq(chunkEmbeddings.vectorId, vectorId))
    .get();
}

export function getChunkById(chunkId: number) {
  return db.select().from(chunks).where(eq(chunks.id, chunkId)).get();
}

export function getChunksByIds(chunkIds: number[]) {
  if (chunkIds.length === 0) return [];
  return db.select().from(chunks).where(inArray(chunks.id, chunkIds)).all();
}
