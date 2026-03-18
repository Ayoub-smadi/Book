import PDFDocument from "pdfkit";
import type { Response } from "express";
import type { Book, Chapter } from "@workspace/db";

async function fetchImageBuffer(keyword: string): Promise<Buffer | null> {
  try {
    const searchWords = encodeURIComponent(keyword.trim().toLowerCase());
    const url = `https://source.unsplash.com/featured/800x450/?${searchWords}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(url, { signal: controller.signal, redirect: "follow" });
    clearTimeout(timeout);
    if (!res.ok) return null;
    const arrayBuffer = await res.arrayBuffer();
    return Buffer.from(arrayBuffer);
  } catch {
    return null;
  }
}

function countWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

function estimatePages(text: string, wordsPerPage = 280): number {
  return Math.ceil(countWords(text) / wordsPerPage);
}

export async function generatePdf(book: Book, chapters: Chapter[], res: Response): Promise<void> {
  const doc = new PDFDocument({
    size: "A4",
    margins: { top: 80, bottom: 80, left: 90, right: 90 },
    bufferPages: true,
    autoFirstPage: true,
    info: {
      Title: book.title,
      Author: book.authorName,
      Subject: book.category,
      Keywords: `${book.category}, ${book.targetAudience}`,
    },
  });

  doc.pipe(res);

  const primaryColor = "#4F46E5";
  const accentColor = "#7C3AED";
  const textColor = "#111827";
  const mutedColor = "#6B7280";
  const lightColor = "#9CA3AF";

  const leftMargin = doc.page.margins.left;
  const topMargin = doc.page.margins.top;
  const pageWidth = doc.page.width - leftMargin - doc.page.margins.right;
  const pageHeight = doc.page.height;
  const contentHeight = pageHeight - topMargin - doc.page.margins.bottom;

  function drawHeader() {
    doc.save();
    doc.fontSize(8).fillColor(lightColor).font("Helvetica");
    doc.text(book.title.toUpperCase(), leftMargin, 40, { width: pageWidth, align: "center" });
    doc.moveTo(leftMargin, 52).lineTo(leftMargin + pageWidth, 52).strokeColor("#E5E7EB").lineWidth(0.5).stroke();
    doc.restore();
  }

  function drawFooter(pageNum: number) {
    doc.save();
    doc.fontSize(8).fillColor(mutedColor).font("Helvetica");
    const footerY = pageHeight - 50;
    doc.moveTo(leftMargin, footerY - 8).lineTo(leftMargin + pageWidth, footerY - 8).strokeColor("#E5E7EB").lineWidth(0.5).stroke();
    doc.text(`${pageNum}`, leftMargin, footerY, { width: pageWidth, align: "center" });
    doc.restore();
  }

  function addNewPage() {
    doc.addPage();
  }

  function writeParagraphs(text: string) {
    const paragraphs = text.split(/\n\n+/).map(p => p.trim()).filter(p => p.length > 0);
    paragraphs.forEach((para, idx) => {
      const isDialogue = para.startsWith('"') || para.startsWith("'") || para.startsWith("\u201C");
      doc.fontSize(12)
        .font(isDialogue ? "Helvetica-Oblique" : "Helvetica")
        .fillColor(textColor)
        .text(para, {
          width: pageWidth,
          align: "justify",
          lineGap: 5,
          paragraphGap: 0,
          indent: isDialogue ? 0 : 24,
        });
      if (idx < paragraphs.length - 1) {
        doc.moveDown(0.7);
      }
    });
  }

  function spaceAvailable(): number {
    return pageHeight - doc.page.margins.bottom - doc.y;
  }

  function ensureSpace(needed: number) {
    if (spaceAvailable() < needed) {
      addNewPage();
    }
  }

  let pageCounter = 0;

  // ─── COVER PAGE ────────────────────────────────────────────────────────────
  doc.rect(0, 0, doc.page.width, doc.page.height).fill("#0F172A");

  const coverGradientSteps = 12;
  for (let i = 0; i < coverGradientSteps; i++) {
    const alpha = (i / coverGradientSteps) * 0.4;
    doc.rect(0, doc.page.height * (i / coverGradientSteps), doc.page.width, doc.page.height / coverGradientSteps)
      .fill(`rgba(79, 70, 229, ${alpha})`);
  }

  doc.rect(leftMargin - 20, 140, 4, 300).fill(primaryColor);
  doc.rect(leftMargin - 20, 140, pageWidth + 40, 4).fill(primaryColor);

  doc.fillColor("#FFFFFF")
    .fontSize(42)
    .font("Helvetica-Bold")
    .text(book.title, leftMargin, 180, { width: pageWidth, align: "left" });

  if (book.subtitle) {
    doc.moveDown(0.3)
      .fontSize(20)
      .font("Helvetica")
      .fillColor("#A5B4FC")
      .text(book.subtitle, leftMargin, undefined, { width: pageWidth, align: "left" });
  }

  doc.moveDown(2.5)
    .fontSize(14)
    .font("Helvetica")
    .fillColor("#E2E8F0")
    .text(`by ${book.authorName}`, leftMargin, undefined, { width: pageWidth, align: "left" });

  doc.moveDown(0.5)
    .fontSize(10)
    .fillColor("#64748B")
    .text(book.category.toUpperCase(), leftMargin, undefined, { width: pageWidth, align: "left" });

  const totalWords = chapters.reduce((acc, ch) => acc + (ch.wordCount ?? 0), 0);
  doc.moveDown(6)
    .fontSize(9)
    .fillColor("#475569")
    .text(`${chapters.length} Chapters  ·  ~${totalWords.toLocaleString()} Words`, leftMargin, undefined, {
      width: pageWidth,
      align: "left",
    });

  pageCounter = 0;

  // ─── DEDICATION ────────────────────────────────────────────────────────────
  if (book.dedication) {
    addNewPage();
    pageCounter++;
    drawHeader();
    drawFooter(pageCounter);

    doc.y = topMargin + contentHeight * 0.35;
    doc.fontSize(11)
      .font("Helvetica-Oblique")
      .fillColor(mutedColor)
      .text(book.dedication, leftMargin, undefined, {
        width: pageWidth,
        align: "center",
        lineGap: 6,
      });

    doc.moveDown(1.5)
      .fontSize(16)
      .font("Helvetica-Bold")
      .fillColor(primaryColor)
      .text("— " + book.authorName, leftMargin, undefined, { width: pageWidth, align: "center" });
  }

  // ─── TABLE OF CONTENTS ─────────────────────────────────────────────────────
  addNewPage();
  pageCounter++;
  drawHeader();
  drawFooter(pageCounter);

  doc.y = topMargin;
  doc.fontSize(26)
    .font("Helvetica-Bold")
    .fillColor(primaryColor)
    .text("Table of Contents", leftMargin, topMargin, { width: pageWidth });

  doc.moveDown(0.4)
    .moveTo(leftMargin, doc.y)
    .lineTo(leftMargin + pageWidth, doc.y)
    .strokeColor(primaryColor).lineWidth(2).stroke();

  doc.moveDown(1.2);

  const tocEntries: { label: string; isSub?: boolean }[] = [];
  if (book.introduction) tocEntries.push({ label: "Introduction" });
  chapters.forEach((ch, idx) => tocEntries.push({ label: `Chapter ${idx + 1}: ${ch.title}` }));
  if (book.conclusion) tocEntries.push({ label: "Conclusion" });

  tocEntries.forEach((entry) => {
    ensureSpace(28);
    if (entry.isSub) {
      doc.fontSize(10).font("Helvetica-Oblique").fillColor(mutedColor)
        .text(`    ${entry.label}`, leftMargin + 20, undefined, { width: pageWidth - 20 });
    } else {
      doc.fontSize(12).font("Helvetica").fillColor(textColor)
        .text(entry.label, leftMargin, undefined, { width: pageWidth });
    }
    doc.moveDown(0.6);
  });

  // ─── ABOUT THIS BOOK ───────────────────────────────────────────────────────
  if (book.bookDescription) {
    addNewPage();
    pageCounter++;
    drawHeader();
    drawFooter(pageCounter);

    doc.y = topMargin;
    doc.fontSize(26).font("Helvetica-Bold").fillColor(primaryColor)
      .text("About This Book", leftMargin, topMargin, { width: pageWidth });

    doc.moveDown(0.4)
      .moveTo(leftMargin, doc.y)
      .lineTo(leftMargin + pageWidth, doc.y)
      .strokeColor(primaryColor).lineWidth(2).stroke();

    doc.moveDown(1.5);
    writeParagraphs(book.bookDescription);
  }

  // ─── INTRODUCTION ──────────────────────────────────────────────────────────
  if (book.introduction) {
    addNewPage();
    pageCounter++;
    drawHeader();
    drawFooter(pageCounter);

    doc.y = topMargin;
    doc.fontSize(26).font("Helvetica-Bold").fillColor(primaryColor)
      .text("Introduction", leftMargin, topMargin, { width: pageWidth });

    doc.moveDown(0.4)
      .moveTo(leftMargin, doc.y)
      .lineTo(leftMargin + pageWidth, doc.y)
      .strokeColor(primaryColor).lineWidth(2).stroke();

    doc.moveDown(1.5);
    writeParagraphs(book.introduction);

    const introPages = estimatePages(book.introduction);
    for (let i = 1; i < introPages; i++) {
      pageCounter++;
    }
  }

  // ─── CHAPTERS ──────────────────────────────────────────────────────────────
  for (let i = 0; i < chapters.length; i++) {
    const chapter = chapters[i];
    if (!chapter.content) continue;

    addNewPage();
    pageCounter++;
    drawHeader();

    doc.y = topMargin;

    doc.fontSize(10)
      .font("Helvetica")
      .fillColor(accentColor)
      .text(`CHAPTER ${chapter.chapterNumber}`, leftMargin, topMargin, { width: pageWidth });

    doc.moveDown(0.3)
      .fontSize(24)
      .font("Helvetica-Bold")
      .fillColor(primaryColor)
      .text(chapter.title, leftMargin, undefined, { width: pageWidth });

    doc.moveDown(0.3)
      .moveTo(leftMargin, doc.y)
      .lineTo(leftMargin + pageWidth, doc.y)
      .strokeColor(primaryColor).lineWidth(1.5).stroke();

    doc.moveDown(1.2);

    if (chapter.wordCount) {
      doc.fontSize(9).font("Helvetica").fillColor(lightColor)
        .text(`~${chapter.wordCount.toLocaleString()} words`, leftMargin, undefined, { width: pageWidth });
      doc.moveDown(1);
    }

    const imageKeyword = chapter.imageKeyword ?? chapter.title.split(" ").slice(0, 2).join(" ");
    let imageBuffer: Buffer | null = null;
    try {
      imageBuffer = await fetchImageBuffer(imageKeyword);
    } catch {
      imageBuffer = null;
    }

    if (imageBuffer) {
      const imgWidth = pageWidth;
      const imgHeight = 200;
      ensureSpace(imgHeight + 20);
      try {
        doc.image(imageBuffer, leftMargin, doc.y, {
          width: imgWidth,
          height: imgHeight,
          cover: [imgWidth, imgHeight],
        });
        doc.y += imgHeight + 4;

        doc.fontSize(8).font("Helvetica-Oblique").fillColor(lightColor)
          .text(chapter.title, leftMargin, undefined, { width: pageWidth, align: "right" });
        doc.moveDown(1.2);
      } catch {
        // If image embedding fails, continue without image
      }
    }

    drawFooter(pageCounter);

    const paragraphs = chapter.content.split(/\n\n+/).map(p => p.trim()).filter(p => p.length > 0);

    for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
      const para = paragraphs[pIdx];
      if (!para) continue;

      const isDialogue = para.startsWith('"') || para.startsWith("'") || para.startsWith("\u201C");
      const estimatedHeight = Math.ceil(para.split(/\s+/).length / 10) * 18 + 20;

      if (spaceAvailable() < estimatedHeight + 30) {
        addNewPage();
        pageCounter++;
        drawHeader();
        drawFooter(pageCounter);
        doc.y = topMargin;
      }

      doc.fontSize(12)
        .font(isDialogue ? "Helvetica-Oblique" : "Helvetica")
        .fillColor(textColor)
        .text(para, leftMargin, undefined, {
          width: pageWidth,
          align: "justify",
          lineGap: 5,
          indent: isDialogue ? 0 : 24,
        });

      if (pIdx < paragraphs.length - 1) {
        doc.moveDown(0.7);
      }
    }

    doc.moveDown(2);
    ensureSpace(20);
    doc.moveTo(leftMargin + pageWidth * 0.4, doc.y)
      .lineTo(leftMargin + pageWidth * 0.6, doc.y)
      .strokeColor("#D1D5DB").lineWidth(0.5).stroke();
  }

  // ─── CONCLUSION ────────────────────────────────────────────────────────────
  if (book.conclusion) {
    addNewPage();
    pageCounter++;
    drawHeader();
    drawFooter(pageCounter);

    doc.y = topMargin;
    doc.fontSize(26).font("Helvetica-Bold").fillColor(primaryColor)
      .text("Conclusion", leftMargin, topMargin, { width: pageWidth });

    doc.moveDown(0.4)
      .moveTo(leftMargin, doc.y)
      .lineTo(leftMargin + pageWidth, doc.y)
      .strokeColor(primaryColor).lineWidth(2).stroke();

    doc.moveDown(1.5);
    writeParagraphs(book.conclusion);

    const concPages = estimatePages(book.conclusion);
    for (let i = 1; i < concPages; i++) {
      pageCounter++;
    }
  }

  // ─── BACK COVER ────────────────────────────────────────────────────────────
  addNewPage();
  doc.rect(0, 0, doc.page.width, doc.page.height).fill("#0F172A");

  doc.fillColor(primaryColor)
    .fontSize(24)
    .font("Helvetica-Bold")
    .text(book.title, leftMargin, doc.page.height / 2 - 60, { width: pageWidth, align: "center" });

  doc.moveDown(0.5)
    .fontSize(12)
    .font("Helvetica")
    .fillColor("#94A3B8")
    .text(`by ${book.authorName}`, { width: pageWidth, align: "center" });

  doc.moveDown(2)
    .fontSize(9)
    .fillColor("#334155")
    .text("Generated with AI Book Generator Pro", { width: pageWidth, align: "center" });

  doc.end();
}
