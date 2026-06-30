export interface TextChunk {
  content: string;
  index: number;
  page?: number;
}

export class ChunkingService {
  private readonly maxChars = 2400;
  private readonly overlapChars = 320;

  chunk(text: string, page?: number): TextChunk[] {
    const normalized = text.replace(/\s+/g, ' ').trim();
    if (!normalized) return [];

    const chunks: TextChunk[] = [];
    let start = 0;
    let index = 0;

    while (start < normalized.length) {
      let end = Math.min(start + this.maxChars, normalized.length);

      if (end < normalized.length) {
        const lastBreak = normalized.lastIndexOf('. ', end);
        if (lastBreak > start + this.maxChars / 2) {
          end = lastBreak + 1;
        }
      }

      chunks.push({ content: normalized.slice(start, end).trim(), index: index++, page });

      if (end >= normalized.length) break;
      start = end - this.overlapChars;
    }

    return chunks;
  }

  chunkPages(pages: { page: number; text: string }[]): TextChunk[] {
    const all: TextChunk[] = [];
    let globalIndex = 0;
    for (const p of pages) {
      const pageChunks = this.chunk(p.text, p.page);
      for (const c of pageChunks) {
        all.push({ ...c, index: globalIndex++ });
      }
    }
    return all;
  }
}
