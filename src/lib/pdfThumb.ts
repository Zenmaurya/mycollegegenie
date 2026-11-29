const loadPdfjs = async () => {
  const [pdfjs, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default; // same worker setup as FlipbookPage
  return pdfjs;
};

/** Text of the first six pages (study material prints the subject there), line by line. '' for a scanned PDF with no text layer. */
export async function readPdfText(file: File): Promise<string> {
  const pdfjs = await loadPdfjs();
  const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  try {
    let text = '';
    for (let n = 1; n <= Math.min(6, pdf.numPages); n++) {
      const { items } = await (await pdf.getPage(n)).getTextContent();
      let end: number | null = null;
      for (const item of items as { str?: string; hasEOL?: boolean; width: number; transform: number[] }[]) {
        if (item.str === undefined) continue;
        // some PDFs place words apart without a space character
        if (end !== null && item.transform[4] - end > 1.5 && !text.endsWith(' ') && !item.str.startsWith(' ')) text += ' ';
        text += item.str;
        end = item.transform[4] + item.width;
        if (item.hasEOL) { text += '\n'; end = null; }
      }
      text += '\n';
    }
    return text;
  } finally {
    void pdf.destroy();
  }
}

/** Renders page 1 of a PDF to a WebP (<= 400 px wide) in the browser. pdfjs is imported lazily so it stays out of the main bundle. */
export async function renderPdfThumb(file: File): Promise<{ blob: Blob; pageCount: number }> {
  const pdfjs = await loadPdfjs();
  const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  try {
    const page = await pdf.getPage(1);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: Math.min(1, 400 / base.width) });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    await page.render({ canvasContext: ctx, viewport, canvas }).promise;
    // Safari ignores 'image/webp' and returns a PNG; the caller uploads blob.type as-is.
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/webp', 0.8));
    if (!blob) throw new Error('Could not encode thumbnail');
    return { blob, pageCount: pdf.numPages };
  } finally {
    void pdf.destroy();
  }
}
