import fs from "fs";
import path from "path";
import * as lancedb from "@lancedb/lancedb";

const LANCEDB_DIR = path.join(process.cwd(), "data", "lancedb");
const TABLE_NAME = "chunk_vectors";

export type LanceChunkVector = Record<string, unknown> & {
  vector_id: string;
  vector: number[];
  text: string;
};

let dbPromise: Promise<lancedb.Connection> | null = null;

function ensureLanceDir() {
  if (!fs.existsSync(LANCEDB_DIR)) {
    fs.mkdirSync(LANCEDB_DIR, { recursive: true });
  }
}

async function getConnection() {
  if (!dbPromise) {
    ensureLanceDir();
    dbPromise = lancedb.connect(LANCEDB_DIR);
  }
  return dbPromise;
}

export async function addVectorsToLance(rows: LanceChunkVector[]) {
  if (rows.length === 0) return;

  const connection = await getConnection();
  const tables = await connection.tableNames();

  if (tables.includes(TABLE_NAME)) {
    const table = await connection.openTable(TABLE_NAME);
    await table.add(rows);
    return;
  }

  await connection.createTable(TABLE_NAME, rows);
}

export async function searchSimilarVectors(queryVector: number[], limit = 10) {
  const connection = await getConnection();
  const tables = await connection.tableNames();
  if (!tables.includes(TABLE_NAME)) return [];

  const table = await connection.openTable(TABLE_NAME);
  return table.vectorSearch(queryVector).limit(limit).toArray();
}
