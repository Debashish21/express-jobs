"use client";

export interface ParsedResumeFile {
  text: string;
  fileName: string;
  fileType: "pdf" | "docx" | "txt";
  pageCount?: number;
}

export async function parseResumeFileClient(file: File): Promise<ParsedResumeFile> {
  const lowerName = file.name.toLowerCase();

  if (lowerName.endsWith(".txt") || lowerName.endsWith(".md")) {
    const text = await file.text();
    return {
      text: text.trim(),
      fileName: file.name,
      fileType: "txt",
    };
  }

  if (lowerName.endsWith(".docx")) {
    const arrayBuffer = await file.arrayBuffer();
    const mammoth = await import("mammoth");
    const result = await mammoth.extractRawText({ arrayBuffer });
    const cleaned = result.value.replace(/\n{3,}/g, "\n\n").trim();
    if (!cleaned) {
      throw new Error(
        "No readable text was found inside this DOCX file. Paste your resume text directly instead.",
      );
    }
    return {
      text: cleaned,
      fileName: file.name,
      fileType: "docx",
    };
  }

  if (lowerName.endsWith(".pdf")) {
    const arrayBuffer = await file.arrayBuffer();
    const pdfjs = await import("pdfjs-dist");

    // Bundle-local worker URL so PDF parsing stays 100% offline/client-side
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/build/pdf.worker.min.mjs",
      import.meta.url,
    ).toString();

    const loadingTask = pdfjs.getDocument({ data: new Uint8Array(arrayBuffer) });
    const pdf = await loadingTask.promise;

    const pages: string[] = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      let lastY: number | null = null;
      let pageLines = "";

      for (const item of content.items) {
        if (!("str" in item)) continue;
        const y = Array.isArray(item.transform) ? Math.round(item.transform[5]) : null;
        if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
          pageLines += "\n";
        } else if (pageLines && !pageLines.endsWith("\n") && !pageLines.endsWith(" ")) {
          pageLines += " ";
        }
        pageLines += item.str;
        lastY = y;
      }

      pages.push(pageLines.trim());
    }

    const fullText = pages.join("\n\n").replace(/\n{3,}/g, "\n\n").trim();
    if (!fullText) {
      throw new Error(
        "This PDF appears to be a scanned image with no selectable text. Export your resume as text-based PDF/DOCX or paste the text directly.",
      );
    }

    return {
      text: fullText,
      fileName: file.name,
      fileType: "pdf",
      pageCount: pdf.numPages,
    };
  }

  throw new Error("Unsupported file type. Upload a .pdf, .docx, or .txt resume.");
}
