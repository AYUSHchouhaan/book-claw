import { NextResponse } from "next/server";
import path from "path";
import fs from "fs";
import { persistBookFromPdf } from "@/lib/pdf";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const formData = await request.formData();
  const file = formData.get("pdf");

  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: "No PDF file provided." }, { status: 400 });
  }

  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
    return NextResponse.json({ error: "Invalid file type. Please upload a PDF." }, { status: 400 });
  }

  const uploadDir = path.join(process.cwd(), "data", "uploads");
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }

  const normalizedFilename = file.name.replace(/[^a-zA-Z0-9.\-_]/g, "_");
  const filePath = path.join(uploadDir, `${Date.now()}-${normalizedFilename}`);
  const arrayBuffer = await file.arrayBuffer();
  await fs.promises.writeFile(filePath, Buffer.from(arrayBuffer));

  try {
    const result = await persistBookFromPdf(filePath, file.name);
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error("PDF extraction error:", error);
    return NextResponse.json({ error: "Failed to process PDF." }, { status: 500 });
  }
}
