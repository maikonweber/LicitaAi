declare module 'pdf-parse' {
  interface PdfData {
    numpages: number;
    text: string;
  }
  interface PdfOptions {
    pagerender?: (pageData: {
      pageIndex: number;
      getTextContent: () => Promise<{ items: { str: string }[] }>;
    }) => Promise<string>;
  }
  function pdfParse(buffer: Buffer, options?: PdfOptions): Promise<PdfData>;
  export default pdfParse;
}
