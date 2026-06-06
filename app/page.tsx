"use client";

import { useEffect, useState } from "react";

interface Book {
  id: number;
  title: string;
  filename: string;
  uploaded_at: string;
}

interface Section {
  id: number;
  label: string;
  title: string;
  content: string;
}

interface Chapter {
  id: number;
  chapter_number: number;
  title: string;
  sections: Section[];
}

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [books, setBooks] = useState<Book[]>([]);
  const [structure, setStructure] = useState<Chapter[]>([]);
  const [selectedBookId, setSelectedBookId] = useState<number | null>(null);
  const [status, setStatus] = useState("Ready to upload a PDF.");

  useEffect(() => {
    fetchBooks();
  }, []);

  async function fetchBooks() {
    const response = await fetch("/api/books");
    if (!response.ok) {
      setStatus("Unable to load books.");
      return;
    }

    const data = await response.json();
    setBooks(data.books ?? []);
  }

  async function loadBook(bookId: number) {
    setStatus("Loading book structure...");
    const response = await fetch(`/api/books/${bookId}/sections`);
    if (!response.ok) {
      setStatus("Unable to load structure.");
      return;
    }

    const data = await response.json();
    setSelectedBookId(bookId);
    setStructure(data.structure ?? []);
    setStatus("Structure loaded.");
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!file) {
      setStatus("Please choose a PDF file.");
      return;
    }

    setStatus("Uploading and extracting PDF...");
    const formData = new FormData();
    formData.append("pdf", file);

    const response = await fetch("/api/upload", {
      method: "POST",
      body: formData,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => null);
      setStatus(error?.error || "Failed to upload PDF.");
      return;
    }

    const result = await response.json();
    setStatus(`PDF extracted: ${result.sections} sections, ${result.chunkCount} chunks stored.`);
    setFile(null);
    await fetchBooks();
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 px-4 py-8">
      <div className="mx-auto max-w-5xl space-y-8">
        <section className="rounded-3xl border border-slate-800 bg-slate-900/95 p-8 shadow-xl">
          <h1 className="text-4xl font-bold">BookClaw RAG</h1>
          <p className="mt-3 text-slate-400">Upload a PDF and extract chapters, sections, and chunks into SQLite.</p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-4">
            <input
              type="file"
              accept="application/pdf"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              className="w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3 text-slate-100"
            />
            <button
              type="submit"
              disabled={!file}
              className="rounded-2xl bg-sky-500 px-5 py-3 font-semibold text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Upload PDF
            </button>
          </form>

          <p className="mt-4 text-sm text-slate-400">{status}</p>
        </section>

        <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
          <section className="rounded-3xl border border-slate-800 bg-slate-900/95 p-6">
            <h2 className="text-2xl font-semibold">Uploaded Books</h2>
            {books.length === 0 ? (
              <p className="mt-4 text-slate-500">No books uploaded yet.</p>
            ) : (
              <ul className="mt-5 space-y-4">
                {books.map((book) => (
                  <li key={book.id} className="rounded-2xl border border-slate-800 bg-slate-950/50 p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="font-semibold">{book.title}</p>
                        <p className="mt-1 text-sm text-slate-500">{book.filename}</p>
                        <p className="text-xs text-slate-500">{new Date(book.uploaded_at).toLocaleString()}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => loadBook(book.id)}
                        className="rounded-full bg-slate-800 px-4 py-2 text-sm text-white transition hover:bg-slate-700"
                      >
                        View structure
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-3xl border border-slate-800 bg-slate-900/95 p-6">
            <h2 className="text-2xl font-semibold">Book Structure</h2>
            {selectedBookId === null ? (
              <p className="mt-4 text-slate-500">Choose a book to preview chapter/section layout.</p>
            ) : structure.length === 0 ? (
              <p className="mt-4 text-slate-500">No structure available for this book.</p>
            ) : (
              <div className="mt-5 space-y-5">
                {structure.map((chapter) => (
                  <div key={chapter.id} className="rounded-2xl border border-slate-800 bg-slate-950/50 p-4">
                    <h3 className="font-semibold">Chapter {chapter.chapter_number}</h3>
                    <p className="mt-1 text-sm text-slate-400">{chapter.title}</p>
                    <div className="mt-4 space-y-3">
                      {chapter.sections.map((section) => (
                        <div key={section.id} className="rounded-2xl border border-slate-800 bg-slate-900 p-3">
                          <p className="font-medium text-slate-100">{section.label}: {section.title}</p>
                          <p className="mt-2 text-sm leading-6 text-slate-400 whitespace-pre-wrap">{section.content.slice(0, 250)}{section.content.length > 250 ? "..." : ""}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
