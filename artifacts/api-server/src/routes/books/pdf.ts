import PDFDocument from "pdfkit";
import type { Response } from "express";
import type { Book, Chapter } from "@workspace/db";
import { generateImageBuffer } from "@workspace/integrations-openai-ai-server/image";

async function generateChapterImage(chapter: Chapter, index: number): Promise<Buffer | null> {
  const keyword = chapter.imageKeyword ?? chapter.title.split(" ").slice(0, 3).join(" ");
  const prompt = `A high-quality, professional, cinematic illustration for a book chapter titled "${chapter.title}". Theme: ${keyword}. Dramatic lighting, rich colors, evocative and atmospheric mood. Wide aspect ratio, suitable for a book page header.`;
  try {
    const buf = await generateImageBuffer(prompt, "1024x1024");
    return buf;
  } catch {
    return null;
  }
}

export async function generatePdf(book: Book, chapters: Chapter[], res: Response): Promise<void> {
  const doc = new PDFDocument({
    size: "A4",
    margins: { top: 72, bottom: 72, left: 85, right: 85 },
    bufferPages: false,
    autoFirstPage: true,
    info: {
      Title: book.title,
      Author: book.authorName,
      Subject: book.category,
      Keywords: `${book.category}, ${book.targetAudience}`,
    },
  });

  doc.pipe(res);

  const PRIMARY = "#4F46E5";
  const ACCENT  = "#7C3AED";
  const TEXT    = "#111827";
  const MUTED   = "#6B7280";
  const LIGHT   = "#9CA3AF";
  const RULE    = "#E5E7EB";
  const DARK    = "#0F172A";

  const lm = doc.page.margins.left;
  const rm = doc.page.margins.right;
  const tm = doc.page.margins.top;
  const bm = doc.page.margins.bottom;
  const pw = doc.page.width - lm - rm;
  const ph = doc.page.height;

  let pageNum = 0;

  function header() {
    doc.save()
      .fontSize(7.5).font("Helvetica").fillColor(LIGHT)
      .text(book.title.toUpperCase(), lm, 36, { width: pw, align: "center" })
      .moveTo(lm, 48).lineTo(lm + pw, 48).strokeColor(RULE).lineWidth(0.4).stroke()
      .restore();
  }

  function footer(n: number) {
    const fy = ph - bm + 16;
    doc.save()
      .moveTo(lm, fy - 8).lineTo(lm + pw, fy - 8).strokeColor(RULE).lineWidth(0.4).stroke()
      .fontSize(8).font("Helvetica").fillColor(MUTED)
      .text(String(n), lm, fy, { width: pw, align: "center" })
      .restore();
  }

  function newPage() {
    doc.addPage();
    pageNum++;
    header();
    footer(pageNum);
    doc.y = tm;
  }

  function spaceLeft(): number {
    return ph - bm - doc.y;
  }

  function ensureSpace(needed: number) {
    if (spaceLeft() < needed) newPage();
  }

  function sectionTitle(title: string) {
    ensureSpace(80);
    doc.fontSize(26).font("Helvetica-Bold").fillColor(PRIMARY)
      .text(title, lm, undefined, { width: pw });
    doc.moveDown(0.3)
      .moveTo(lm, doc.y).lineTo(lm + pw, doc.y)
      .strokeColor(PRIMARY).lineWidth(2).stroke();
    doc.moveDown(1.4);
  }

  function writeParagraphs(text: string) {
    const paras = text.split(/\n\n+/).map(p => p.trim()).filter(p => p.length > 0);
    for (let i = 0; i < paras.length; i++) {
      const para = paras[i];
      const isDialogue = para.startsWith('"') || para.startsWith("\u201C") || para.startsWith("'");
      const estH = Math.ceil(para.split(/\s+/).length / 9) * 16 + 16;
      ensureSpace(estH + 20);
      doc.fontSize(11.5)
        .font(isDialogue ? "Helvetica-Oblique" : "Helvetica")
        .fillColor(TEXT)
        .text(para, lm, undefined, {
          width: pw,
          align: "justify",
          lineGap: 4,
          indent: isDialogue ? 0 : 22,
        });
      if (i < paras.length - 1) doc.moveDown(0.65);
    }
  }

  // Pre-generate all chapter images in parallel before building PDF
  const chapterImages: Array<Buffer | null> = await Promise.all(
    chapters.map((ch, i) => generateChapterImage(ch, i))
  );

  // ──────────────────── COVER ────────────────────
  doc.rect(0, 0, doc.page.width, ph).fill(DARK);

  // Subtle gradient bands
  for (let i = 0; i < 12; i++) {
    doc.save()
      .fillOpacity(i / 12 * 0.4)
      .rect(0, ph * (i / 12), doc.page.width, ph / 12)
      .fill(PRIMARY)
      .restore();
  }

  doc.fillOpacity(1);
  doc.rect(lm - 24, 130, 4, 320).fill(PRIMARY);
  doc.rect(lm - 24, 130, pw + 48, 4).fill(PRIMARY);

  doc.fillColor("#FFFFFF").fontSize(44).font("Helvetica-Bold")
    .text(book.title, lm, 170, { width: pw, align: "left" });

  if (book.subtitle) {
    doc.moveDown(0.3).fontSize(20).font("Helvetica").fillColor("#A5B4FC")
      .text(book.subtitle, lm, undefined, { width: pw, align: "left" });
  }

  doc.moveDown(2.5).fontSize(14).font("Helvetica").fillColor("#E2E8F0")
    .text(`by ${book.authorName}`, lm, undefined, { width: pw, align: "left" });

  doc.moveDown(0.5).fontSize(10).fillColor("#64748B")
    .text(book.category.toUpperCase(), lm, undefined, { width: pw, align: "left" });

  const totalWords = chapters.reduce((acc, ch) => acc + (ch.wordCount ?? 0), 0);
  doc.moveDown(7).fontSize(9).fillColor("#475569")
    .text(`${chapters.length} Chapters  ·  ~${totalWords.toLocaleString()} Words  ·  ~${Math.ceil(totalWords / 280)} Pages`, lm, undefined, { width: pw, align: "left" });

  // ──────────────────── DEDICATION ────────────────────
  if (book.dedication) {
    newPage();
    doc.y = tm + (ph - tm - bm) * 0.32;
    doc.fontSize(11).font("Helvetica-Oblique").fillColor(MUTED)
      .text(book.dedication, lm, undefined, { width: pw, align: "center", lineGap: 6 });
    doc.moveDown(1.5).fontSize(15).font("Helvetica-Bold").fillColor(PRIMARY)
      .text("— " + book.authorName, lm, undefined, { width: pw, align: "center" });
  }

  // ──────────────────── TABLE OF CONTENTS ────────────────────
  newPage();
  sectionTitle("Table of Contents");

  const tocItems: string[] = [];
  if (book.introduction) tocItems.push("Introduction");
  chapters.forEach((ch, i) => tocItems.push(`Chapter ${i + 1}:  ${ch.title}`));
  if (book.conclusion) tocItems.push("Conclusion");

  tocItems.forEach((item) => {
    ensureSpace(24);
    doc.fontSize(11.5).font("Helvetica").fillColor(TEXT)
      .text(item, lm, undefined, { width: pw });
    doc.moveDown(0.55);
  });

  // ──────────────────── ABOUT THIS BOOK ────────────────────
  if (book.bookDescription) {
    newPage();
    sectionTitle("About This Book");
    writeParagraphs(book.bookDescription);
  }

  // ──────────────────── INTRODUCTION ────────────────────
  if (book.introduction) {
    newPage();
    sectionTitle("Introduction");
    writeParagraphs(book.introduction);
  }

  // ──────────────────── CHAPTERS ────────────────────
  for (let i = 0; i < chapters.length; i++) {
    const chapter = chapters[i];
    if (!chapter.content) continue;

    doc.addPage();
    pageNum++;

    const imgBuf = chapterImages[i] ?? null;

    if (imgBuf) {
      // Full dark header + AI image layout
      const HEADER_H = 220;
      const IMG_H = 220;
      const IMG_TOP = HEADER_H;

      doc.rect(0, 0, doc.page.width, HEADER_H).fill(DARK);
      doc.rect(0, 0, 6, HEADER_H).fill(ACCENT);

      doc.fontSize(10).font("Helvetica").fillColor(ACCENT)
        .text(`CHAPTER ${chapter.chapterNumber}`, lm, 40, { width: pw });

      doc.fontSize(24).font("Helvetica-Bold").fillColor("#FFFFFF")
        .text(chapter.title, lm, 62, { width: pw });

      doc.moveTo(lm, 112).lineTo(lm + pw, 112).strokeColor(ACCENT).lineWidth(1.2).stroke();

      if (chapter.wordCount) {
        doc.fontSize(9).font("Helvetica").fillColor("#64748B")
          .text(`~${chapter.wordCount.toLocaleString()} words`, lm, 122, { width: pw });
      }

      try {
        doc.image(imgBuf, 0, IMG_TOP, { width: doc.page.width, height: IMG_H, cover: [doc.page.width, IMG_H] });
        // Overlay at bottom of image for readability
        doc.save()
          .fillOpacity(0.6)
          .rect(0, IMG_TOP + IMG_H - 36, doc.page.width, 36)
          .fill(DARK)
          .restore();
        doc.fillOpacity(1)
          .fontSize(7.5).font("Helvetica-Oblique").fillColor("#CBD5E1")
          .text(chapter.title, lm, IMG_TOP + IMG_H - 22, { width: pw, align: "right" });
      } catch { /* skip on error */ }

      footer(pageNum);
      doc.y = IMG_TOP + IMG_H + 20;

    } else {
      // No image — compact dark header only
      const HEADER_H = 200;
      doc.rect(0, 0, doc.page.width, HEADER_H).fill(DARK);
      doc.rect(0, 0, 6, HEADER_H).fill(ACCENT);

      doc.fontSize(10).font("Helvetica").fillColor(ACCENT)
        .text(`CHAPTER ${chapter.chapterNumber}`, lm, 50, { width: pw });

      doc.fontSize(26).font("Helvetica-Bold").fillColor("#FFFFFF")
        .text(chapter.title, lm, 74, { width: pw });

      doc.moveTo(lm, 132).lineTo(lm + pw, 132).strokeColor(ACCENT).lineWidth(1.2).stroke();

      if (chapter.wordCount) {
        doc.fontSize(9).font("Helvetica").fillColor("#64748B")
          .text(`~${chapter.wordCount.toLocaleString()} words`, lm, 144, { width: pw });
      }

      footer(pageNum);
      doc.y = HEADER_H + 20;
    }

    // Write chapter paragraphs
    const paras = chapter.content.split(/\n\n+/).map(p => p.trim()).filter(p => p.length > 0);

    for (let pi = 0; pi < paras.length; pi++) {
      const para = paras[pi];
      if (!para) continue;

      const isDialogue = para.startsWith('"') || para.startsWith("\u201C") || para.startsWith("'");
      const estH = Math.ceil(para.split(/\s+/).length / 9) * 16 + 16;

      if (spaceLeft() < estH + 20) {
        doc.addPage();
        pageNum++;
        header();
        footer(pageNum);
        doc.y = tm;
      }

      doc.fontSize(11.5)
        .font(isDialogue ? "Helvetica-Oblique" : "Helvetica")
        .fillColor(TEXT)
        .text(para, lm, undefined, {
          width: pw,
          align: "justify",
          lineGap: 4,
          indent: isDialogue ? 0 : 22,
        });

      if (pi < paras.length - 1) doc.moveDown(0.65);
    }

    // Chapter end ornament
    doc.moveDown(2);
    ensureSpace(16);
    doc.moveTo(lm + pw * 0.42, doc.y)
      .lineTo(lm + pw * 0.58, doc.y)
      .strokeColor("#D1D5DB").lineWidth(0.5).stroke();
  }

  // ──────────────────── CONCLUSION ────────────────────
  if (book.conclusion) {
    newPage();
    sectionTitle("Conclusion");
    writeParagraphs(book.conclusion);
  }

  // ──────────────────── BACK COVER ────────────────────
  doc.addPage();
  doc.rect(0, 0, doc.page.width, ph).fill(DARK);
  doc.fillColor(PRIMARY).fontSize(24).font("Helvetica-Bold")
    .text(book.title, lm, ph / 2 - 60, { width: pw, align: "center" });
  doc.moveDown(0.5).fontSize(12).font("Helvetica").fillColor("#94A3B8")
    .text(`by ${book.authorName}`, { width: pw, align: "center" });
  doc.moveDown(3).fontSize(9).fillColor("#334155")
    .text("Generated with AI Book Generator Pro", { width: pw, align: "center" });

  doc.end();
}
