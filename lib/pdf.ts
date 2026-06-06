import fs from "fs";
import pdfParse from "pdf-parse";
import { insertBook, insertChapter, insertSection, insertChunk } from "./db";

export interface ParsedSection {
  chapterNumber: number;
  sectionNumber: number;
  label: string;
  title: string;
  content: string;
}

export async function extractTextFromPdf(filePath: string): Promise<string> {
  const dataBuffer = await fs.promises.readFile(filePath);
  const pdfData = await pdfParse(dataBuffer);
  return pdfData.text || "";
}

export function parseSectionsFromText(text: string): ParsedSection[] {
  const lines = text.split(/\r?\n/);
  const sections: ParsedSection[] = [];
  let current: ParsedSection | null = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      if (current) {
        current.content += "\n";
      }
      continue;
    }

    const headingMatch = line.match(/^(\d+)\.(\d+)\s+(.+)$/);
    if (headingMatch) {
      if (current) {
        sections.push(current);
      }

      const chapterNumber = Number(headingMatch[1]);
      const sectionNumber = Number(headingMatch[2]);
      const title = headingMatch[3].trim();

      current = {
        chapterNumber,
        sectionNumber,
        label: `${chapterNumber}.${sectionNumber}`,
        title,
        content: "",
      };
      continue;
    }

    if (!current) {
      current = {
        chapterNumber: 1,
        sectionNumber: 1,
        label: "1.1",
        title: "Introduction",
        content: `${line}\n`,
      };
      continue;
    }

    current.content += `${line}\n`;
  }

  if (current) {
    sections.push(current);
  }

  if (sections.length === 0) {
    sections.push({
      chapterNumber: 1,
      sectionNumber: 1,
      label: "1.1",
      title: "Document",
      content: text.trim(),
    });
  }

  return sections;
}

export function chunkText(text: string, maxChars = 1000): string[] {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return [];

  const chunks: string[] = [];
  let pointer = 0;

  while (pointer < cleaned.length) {
    const slice = cleaned.slice(pointer, pointer + maxChars);
    chunks.push(slice.trim());
    pointer += maxChars;
  }

  return chunks;
}

export async function persistBookFromPdf(filePath: string, filename: string) {
  const rawText = await extractTextFromPdf(filePath);
  const sections = parseSectionsFromText(rawText);

  const now = new Date().toISOString();
  const bookInsert = insertBook.run(filename, filename, now);
  const bookId = Number(bookInsert.lastInsertRowid);

  const chapterMap = new Map<number, { chapterId: number; order: number }>();
  let chapterOrder = 0;

  let totalChunks = 0;

  for (const section of sections) {
    let chapter = chapterMap.get(section.chapterNumber);
    if (!chapter) {
      chapterOrder += 1;
      const chapterInsert = insertChapter.run(
        bookId,
        section.chapterNumber,
        `Chapter ${section.chapterNumber}`,
        chapterOrder
      );
      chapter = {
        chapterId: Number(chapterInsert.lastInsertRowid),
        order: chapterOrder,
      };
      chapterMap.set(section.chapterNumber, chapter);
    }

    const sectionInsert = insertSection.run(
      chapter.chapterId,
      section.label,
      section.sectionNumber,
      section.title,
      section.content.trim(),
      section.sectionNumber
    );
    const sectionId = Number(sectionInsert.lastInsertRowid);

    const chunks = chunkText(section.content, 1000);
    totalChunks += chunks.length;
    chunks.forEach((chunk, index) => {
      insertChunk.run(sectionId, index + 1, chunk);
    });
  }

  return {
    bookId,
    title: filename,
    sections: sections.length,
    chunkCount: totalChunks,
  };
}
