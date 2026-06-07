import fs from "fs";
import pdfParse from "pdf-parse";
import { RecursiveCharacterTextSplitter } from "langchain/text_splitter";
import { db } from "./db";
import { books, chapters, chunks } from "./db/schema";

interface ParsedChapter {
  number: number;
  title: string;
  content: string;
}

export async function extractTextFromPdf(filePath: string): Promise<string> {
  const dataBuffer = await fs.promises.readFile(filePath);
  const pdfData = await pdfParse(dataBuffer);
  return pdfData.text || "";
}

export function parseChaptersFromText(text: string): ParsedChapter[] {
  // Match patterns like "Chapter 1", "CHAPTER 1", "Chapter 1: Title", etc.
  const chapterPattern = /(?:^|\n)(?:chapter|ch\.?|part)\s+(\d+)(?:\s*[:\-\.]?\s*(.+?))?(?=\n|chapter|ch\.?|part|\Z)/gim;
  
  const chapters: ParsedChapter[] = [];
  let lastIndex = 0;
  let match;
  const regex = new RegExp(chapterPattern);

  while ((match = regex.exec(text)) !== null) {
    const chapterNumber = Number(match[1]);
    const chapterTitle = (match[2] || `Chapter ${chapterNumber}`).trim();
    const startIndex = match.index;

    // Get content from this chapter up to the next chapter (or end of text)
    let endIndex = text.length;
    const nextMatch = regex.exec(text);
    if (nextMatch) {
      endIndex = nextMatch.index;
      regex.lastIndex = match.index; // Reset for next iteration
    }

    const content = text.substring(startIndex + match[0].length, endIndex).trim();

    if (content) {
      chapters.push({
        number: chapterNumber,
        title: chapterTitle,
        content,
      });
    }

    lastIndex = endIndex;
  }

  // If no chapters found, treat entire text as one chapter
  if (chapters.length === 0) {
    chapters.push({
      number: 1,
      title: "Chapter 1",
      content: text.trim(),
    });
  }

  return chapters;
}

export async function chunkText(text: string, chunkSize = 1000): Promise<string[]> {
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize,
    chunkOverlap: 200,
    separators: ["\n\n", "\n", " ", ""],
  });

  const docs = await splitter.createDocuments([text]);
  return docs.map((doc) => doc.pageContent);
}

export async function persistBookFromPdf(filePath: string, filename: string) {
  const rawText = await extractTextFromPdf(filePath);
  const parsedChapters = parseChaptersFromText(rawText);

  const title = filename.replace(/\.pdf$/i, "");
  const bookInsert = db.insert(books).values({ title }).run();
  const bookId = Number(bookInsert.lastInsertRowid);

  let totalChunks = 0;

  for (const chapter of parsedChapters) {
    const chapterInsert = db
      .insert(chapters)
      .values({
        bookId,
        title: chapter.title,
      })
      .run();
    const chapterId = Number(chapterInsert.lastInsertRowid);

    const textChunks = await chunkText(chapter.content, 1000);

    for (const chunkText of textChunks) {
      db.insert(chunks)
        .values({
          chapterId,
          text: chunkText,
        })
        .run();
      totalChunks += 1;
    }
  }

  return {
    bookId,
    title,
    chapterCount: parsedChapters.length,
    chunkCount: totalChunks,
  };
}
