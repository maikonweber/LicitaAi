export interface SparseVector {
  indices: number[];
  values: number[];
}

const STOPWORDS = new Set([
  'a', 'o', 'e', 'de', 'da', 'do', 'em', 'um', 'uma', 'os', 'as', 'dos', 'das',
  'para', 'com', 'por', 'que', 'na', 'no', 'se', 'ao', 'aos', 'à', 'às', 'ou',
  'ser', 'é', 'são', 'foi', 'como', 'mais', 'mas', 'seu', 'sua', 'seus', 'suas',
]);

export class Bm25Encoder {
  private readonly vocabSize = 1 << 18; // 262144 buckets

  encode(text: string): SparseVector {
    const tokens = this.tokenize(text);
    if (!tokens.length) return { indices: [], values: [] };

    const tf = new Map<number, number>();
    for (const token of tokens) {
      const idx = this.hashToken(token);
      tf.set(idx, (tf.get(idx) ?? 0) + 1);
    }

    const docLen = tokens.length;
    const avgDl = 300;
    const k1 = 1.2;
    const b = 0.75;

    const indices: number[] = [];
    const values: number[] = [];

    for (const [idx, freq] of tf) {
      const idf = Math.log(1 + (10000 - freq + 0.5) / (freq + 0.5));
      const tfNorm = (freq * (k1 + 1)) / (freq + k1 * (1 - b + b * (docLen / avgDl)));
      const weight = idf * tfNorm;
      if (weight > 0) {
        indices.push(idx);
        values.push(weight);
      }
    }

    return { indices, values };
  }

  encodeQuery(query: string): SparseVector {
    return this.encode(query);
  }

  private tokenize(text: string): string[] {
    return text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length > 2 && !STOPWORDS.has(t));
  }

  private hashToken(token: string): number {
    let hash = 0;
    for (let i = 0; i < token.length; i++) {
      hash = (hash * 31 + token.charCodeAt(i)) >>> 0;
    }
    return hash % this.vocabSize;
  }
}
