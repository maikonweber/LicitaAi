import { Injectable } from '@nestjs/common';

export interface TextChunk {
  content: string;
  index: number;
  page?: number;
}

@Injectable()
export class ChunkingService {
  private readonly maxChars = 2400; // ~600 tokens
  private readonly overlapChars = 320; // ~80 tokens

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
}
