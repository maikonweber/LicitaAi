import { Injectable, Logger } from '@nestjs/common';
import pdfParse from 'pdf-parse';
import { OcrService } from './ocr.service';

export interface ExtractedPage {
  page: number;
  text: string;
}

@Injectable()
export class PdfExtractorService {
  private readonly logger = new Logger(PdfExtractorService.name);
  private readonly minTextLength = 40;

  constructor(private readonly ocr: OcrService) {}

  async extract(buffer: Buffer): Promise<{ pages: ExtractedPage[]; usedOcr: boolean }> {
    const native = await this.extractNativeText(buffer);
    const totalChars = native.reduce((s, p) => s + p.text.length, 0);

    if (totalChars >= this.minTextLength) {
      return { pages: native, usedOcr: false };
    }

    this.logger.log(
      `Texto nativo insuficiente (${totalChars} chars) — iniciando OCR Tesseract`,
    );

    try {
      const ocrPages = await this.ocr.extractFromPdf(buffer);
      const ocrChars = ocrPages.reduce((s, p) => s + p.text.length, 0);

      if (ocrChars >= this.minTextLength) {
        return { pages: ocrPages, usedOcr: true };
      }

      this.logger.warn(`OCR retornou pouco texto (${ocrChars} chars)`);
      return {
        pages: ocrPages.length
          ? ocrPages
          : [{ page: 1, text: native.map((p) => p.text).join('\n') || '[sem texto]' }],
        usedOcr: true,
      };
    } catch (err) {
      this.logger.error(`OCR indisponível: ${(err as Error).message}`);
      if (native.length) return { pages: native, usedOcr: false };
      return { pages: [{ page: 1, text: '[falha na extração do PDF]' }], usedOcr: false };
    }
  }

  private async extractNativeText(buffer: Buffer): Promise<ExtractedPage[]> {
    const pageTexts: ExtractedPage[] = [];

    try {
      await pdfParse(buffer, {
        pagerender: async (pageData) => {
          const content = await pageData.getTextContent();
          const text = content.items.map((item) => item.str).join(' ').trim();
          if (text) pageTexts.push({ page: pageData.pageIndex + 1, text });
          return text;
        },
      });
    } catch {
      // fallback abaixo
    }

    if (pageTexts.length) return pageTexts;

    const data = await pdfParse(buffer);
    if (data.text.trim()) {
      return [{ page: 1, text: data.text.trim() }];
    }
    return [];
  }
}
