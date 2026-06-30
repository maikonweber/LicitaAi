import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { createWorker, Worker } from 'tesseract.js';
import { pdf } from 'pdf-to-img';
import { ExtractedPage } from './pdf-extractor.service';

@Injectable()
export class OcrService implements OnModuleDestroy {
  private readonly logger = new Logger(OcrService.name);
  private worker: Worker | null = null;
  private workerInit: Promise<Worker> | null = null;

  async onModuleDestroy() {
    if (this.worker) {
      await this.worker.terminate();
    }
  }

  async extractFromPdf(buffer: Buffer, maxPages = 20): Promise<ExtractedPage[]> {
    const pages: ExtractedPage[] = [];
    const worker = await this.getWorker();

    try {
      const document = await pdf(buffer, { scale: 2 });
      let pageNum = 0;

      for await (const image of document) {
        pageNum += 1;
        if (pageNum > maxPages) {
          this.logger.warn(`OCR limitado a ${maxPages} páginas`);
          break;
        }

        const result = await worker.recognize(image);
        const text = result.data.text.replace(/\s+/g, ' ').trim();
        if (text) {
          pages.push({ page: pageNum, text });
        }
        this.logger.debug(`OCR página ${pageNum}: ${text.length} chars`);
      }
    } catch (err) {
      this.logger.error(`OCR falhou: ${(err as Error).message}`);
      throw err;
    }

    return pages;
  }

  private async getWorker(): Promise<Worker> {
    if (this.worker) return this.worker;
    if (!this.workerInit) {
      this.workerInit = (async () => {
        this.logger.log('Inicializando Tesseract (por)...');
        const w = await createWorker('por');
        await w.setParameters({ preserve_interword_spaces: '1' });
        this.worker = w;
        return w;
      })();
    }
    return this.workerInit;
  }
}
