import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const books = sqliteTable("books", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
});

export const chapters = sqliteTable("chapters", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  bookId: integer("book_id")
    .notNull()
    .references(() => books.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
});

export const chunks = sqliteTable("chunks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  chapterId: integer("chapter_id")
    .notNull()
    .references(() => chapters.id, { onDelete: "cascade" }),
  text: text("text").notNull(),
});

export const chunkEmbeddings = sqliteTable("chunk_embeddings", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  chunkId: integer("chunk_id")
    .notNull()
    .references(() => chunks.id, { onDelete: "cascade" })
    .unique(),
  vectorId: text("vector_id").notNull(),
});
