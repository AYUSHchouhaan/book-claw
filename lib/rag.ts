import { embedText } from "./embeddings";
import { searchSimilarVectors } from "./lancedb";
import { getChunkByVectorId } from "./db/queries";

export interface RetrievedChunk {
  chunkId: number;
  text: string;
  chapterId: number;
  chapterTitle: string;
  bookId: number;
  bookTitle: string;
  similarity?: number;
}

export async function retrieveTopChunks(query: string, limit = 3): Promise<RetrievedChunk[]> {
  // Embed the query
  const queryVector = await embedText(query);

  // Search in LanceDB
  const searchResults = await searchSimilarVectors(queryVector, limit);

  if (!searchResults || searchResults.length === 0) {
    return [];
  }

  // Map back to SQLite to get full metadata
  const retrievedChunks: RetrievedChunk[] = [];

  for (const result of searchResults) {
    const vectorId = result.vector_id || result.id;
    const metadata = getChunkByVectorId(vectorId);

    if (metadata) {
      retrievedChunks.push({
        chunkId: metadata.chunkId,
        text: metadata.text,
        chapterId: metadata.chapterId,
        chapterTitle: metadata.chapterTitle,
        bookId: metadata.bookId,
        bookTitle: metadata.bookTitle,
      });
    }
  }

  return retrievedChunks;
}

export async function queryLLM(query: string, context: string): Promise<string> {
  const ollamaUrl = process.env.OLLAMA_URL || "http://localhost:11434";
  const model = process.env.OLLAMA_MODEL || "mistral";

  const prompt = `You are a helpful assistant answering questions based on the following book excerpts.

CONTEXT FROM BOOK:
${context}

QUESTION: ${query}

ANSWER:`;

  try {
    const response = await fetch(`${ollamaUrl}/api/generate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        prompt,
        stream: false,
      }),
    });

    if (!response.ok) {
      throw new Error(`Ollama returned ${response.status}: ${response.statusText}`);
    }

    const data = await response.json();
    return data.response || "";
  } catch (error) {
    console.error("Ollama error:", error);
    throw error;
  }
}

export async function ragQuery(userQuery: string): Promise<{
  answer: string;
  retrievedChunks: RetrievedChunk[];
}> {
  // Retrieve top 3 relevant chunks
  const chunks = await retrieveTopChunks(userQuery, 3);

  if (chunks.length === 0) {
    return {
      answer: "I could not find any relevant information in the knowledge base to answer your question.",
      retrievedChunks: [],
    };
  }

  // Build context from chunks
  const context = chunks
    .map(
      (chunk, idx) =>
        `[From ${chunk.bookTitle} - ${chunk.chapterTitle}]\n${chunk.text}`
    )
    .join("\n\n---\n\n");

  // Query the LLM
  const answer = await queryLLM(userQuery, context);

  return {
    answer,
    retrievedChunks: chunks,
  };
}
