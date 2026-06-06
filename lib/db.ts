import fs from "fs";
import path from "path";
import Database from "better-sqlite3";

const databaseDir = path.join(process.cwd(), "data");
if (!fs.existsSync(databaseDir)) {
  fs.mkdirSync(databaseDir, { recursive: true });
}

const dbPath = path.join(databaseDir, "book-claw.db");
const db = new Database(dbPath);

db.pragma("journal_mode = WAL");

db.exec(`
CREATE TABLE IF NOT EXISTS books (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  filename TEXT NOT NULL,
  uploaded_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS chapters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  book_id INTEGER NOT NULL,
  chapter_number INTEGER NOT NULL,
  title TEXT NOT NULL,
  order_index INTEGER NOT NULL,
  FOREIGN KEY(book_id) REFERENCES books(id)
);

CREATE TABLE IF NOT EXISTS sections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chapter_id INTEGER NOT NULL,
  label TEXT NOT NULL,
  section_number INTEGER NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  order_index INTEGER NOT NULL,
  FOREIGN KEY(chapter_id) REFERENCES chapters(id)
);

CREATE TABLE IF NOT EXISTS chunks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  section_id INTEGER NOT NULL,
  chunk_index INTEGER NOT NULL,
  text TEXT NOT NULL,
  FOREIGN KEY(section_id) REFERENCES sections(id)
);
`);

export interface BookRow {
  id: number;
  title: string;
  filename: string;
  uploaded_at: string;
}

export interface ChapterRow {
  id: number;
  book_id: number;
  chapter_number: number;
  title: string;
  order_index: number;
}

export interface SectionRow {
  id: number;
  chapter_id: number;
  label: string;
  section_number: number;
  title: string;
  content: string;
  order_index: number;
}

export interface ChunkRow {
  id: number;
  section_id: number;
  chunk_index: number;
  text: string;
}

export const insertBook = db.prepare(
  "INSERT INTO books (title, filename, uploaded_at) VALUES (?, ?, ?)"
);
export const insertChapter = db.prepare(
  "INSERT INTO chapters (book_id, chapter_number, title, order_index) VALUES (?, ?, ?, ?)"
);
export const insertSection = db.prepare(
  "INSERT INTO sections (chapter_id, label, section_number, title, content, order_index) VALUES (?, ?, ?, ?, ?, ?)"
);
export const insertChunk = db.prepare(
  "INSERT INTO chunks (section_id, chunk_index, text) VALUES (?, ?, ? )"
);

export function getBooks(): BookRow[] {
  return db
    .prepare("SELECT * FROM books ORDER BY uploaded_at DESC")
    .all() as BookRow[];
}

export function getBookById(bookId: number): BookRow | undefined {
  return db.prepare("SELECT * FROM books WHERE id = ?").get(bookId) as BookRow | undefined;
}

export function getChaptersByBook(bookId: number): ChapterRow[] {
  return db
    .prepare("SELECT * FROM chapters WHERE book_id = ? ORDER BY order_index ASC")
    .all(bookId) as ChapterRow[];
}

export function getSectionsByChapter(chapterId: number): SectionRow[] {
  return db
    .prepare("SELECT * FROM sections WHERE chapter_id = ? ORDER BY order_index ASC")
    .all(chapterId) as SectionRow[];
}

export function getBookStructure(bookId: number) {
  const chapters = getChaptersByBook(bookId);
  return chapters.map((chapter) => ({
    ...chapter,
    sections: getSectionsByChapter(chapter.id),
  }));
}
