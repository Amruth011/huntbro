/** Browser-only resume text reading. pdf.js is imported on demand so SSR never loads it. */

export function canReadText(fileName: string | null | undefined, mime?: string | null): "pdf" | "text" | null {
  const name = (fileName ?? "").toLowerCase();
  if (mime === "application/pdf" || name.endsWith(".pdf")) return "pdf";
  if (mime?.startsWith("text/") || name.endsWith(".txt") || name.endsWith(".md")) return "text";
  return null;
}

/** Collapses the ragged spacing pdf.js produces while keeping line and paragraph breaks. */
export function cleanExtractedText(raw: string): string {
  return raw
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function extractResumeText(file: Blob, fileName: string | null | undefined): Promise<string> {
  const kind = canReadText(fileName, file.type);
  if (kind === "text") return cleanExtractedText(await file.text());
  if (kind !== "pdf") throw new Error("Only PDF or plain-text files can be read automatically");
  const pdfjs = await import("pdfjs-dist");
  const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const doc = await task.promise;
  try {
    const pages: string[] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const content = await (await doc.getPage(i)).getTextContent();
      pages.push(content.items.map((it) => ("str" in it ? it.str + (it.hasEOL ? "\n" : " ") : "")).join(""));
    }
    const text = cleanExtractedText(pages.join("\n\n"));
    if (!text) throw new Error("This PDF has no selectable text (it may be a scanned image). Paste the text instead.");
    return text;
  } finally {
    await task.destroy();
  }
}
