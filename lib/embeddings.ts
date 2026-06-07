const MODEL_ID = "Xenova/all-MiniLM-L6-v2";

type FeatureExtractionPipeline = {
  (text: string, options: { pooling: "mean"; normalize: true }): Promise<{
    tolist: () => number[];
  }>;
};

let extractor: FeatureExtractionPipeline | null = null;

async function getExtractor() {
  if (!extractor) {
    const { pipeline } = await import("@xenova/transformers");
    extractor = (await pipeline("feature-extraction", MODEL_ID)) as FeatureExtractionPipeline;
  }
  return extractor;
}

export async function embedTexts(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];

  const model = await getExtractor();
  const vectors: number[][] = [];

  for (const text of texts) {
    const output = await model(text, { pooling: "mean", normalize: true });
    vectors.push(output.tolist());
  }

  return vectors;
}

export async function embedText(text: string): Promise<number[]> {
  const [vector] = await embedTexts([text]);
  return vector;
}
