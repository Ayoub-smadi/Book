import PDFDocument from "pdfkit";
import https from "https";
import http from "http";
import type { Response } from "express";
import type { Book, Chapter } from "@workspace/db";

async function fetchImageBuffer(keyword: string, fallbackIndex: number): Promise<Buffer | null> {
  const cleanKeyword = encodeURIComponent(keyword.replace(/[^a-zA-Z0-9 ]/g, " ").trim().split(" ").slice(0, 2).join(","));

  const sources = [
    `https://loremflickr.com/800/400/${cleanKeyword}`,
    `https://picsum.photos/seed/${fallbackIndex + 10}/800/400`,
  ];

  for (const url of sources) {
    try {
      const buf = await downloadUrl(url, 10000);
      if (buf && buf.length > 5000) return buf;
    } catch {
      continue;
    }
  }
  return null;
}

function downloadUrl(url: string, timeoutMs: number, redirectCount = 0): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    if (redirectCount > 5) return reject(new Error("Too many redirects"));

    const lib = url.startsWith("https") ? https : http;
    const req = lib.get(url, { timeout: timeoutMs }, (res) => {
      if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        resolve(downloadUrl(res.headers.location, timeoutMs, redirectCount + 1));
        return;
      }
      if (!res.statusCode || res.statusCode < 200 || res.statusCode >= 300) {
        reject(new Error(`HTTP ${res.statusCode}`));
        return;
      }
      const chunks: Buffer[] = [];
      res.on("data", (chunk: Buffer) => chunks.push(chunk));
      res.on("end", () => resolve(Buffer.concat(chunks)));
      res.on("error", reject);
    });
    req.on("timeout", () => { req.destroy(); reject(new Error("Timeout")); });
    req.on("error", reject);
  });
}

function countWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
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

  const PRIMARY   = "#4F46E5";
  const ACCENT    = "#7C3AED";
  const TEXT      = "#111827";
  const MUTED     = "#6B7280";
  const LIGHT     = "#9CA3AF";
  const RULE      = "#E5E7EB";

  const lm  = doc.page.margins.left;
  const tm  = doc.page.margins.top;
  const bm  = doc.page.margins.bottom;
  const pw  = doc.page.width  - lm - doc.page.margins.right;
  const ph  = doc.page.height;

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

  // ──────────────────────────── COVER ────────────────────────────
  doc.rect(0, 0, doc.page.width, ph).fill("#0F172A");

  for (let i = 0; i < 15; i++) {
    const a = ((i / 15) * 0.45).toFixed(2);
    doc.rect(0, ph * (i / 15), doc.page.width, ph / 15).fill(`rgba(79,70,229,${a})`);
  }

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

  // ──────────────────────────── DEDICATION ────────────────────────
  if (book.dedication) {
    newPage();
    doc.y = tm + (ph - tm - bm) * 0.32;
    doc.fontSize(11).font("Helvetica-Oblique").fillColor(MUTED)
      .text(book.dedication, lm, undefined, { width: pw, align: "center", lineGap: 6 });
    doc.moveDown(1.5).fontSize(15).font("Helvetica-Bold").fillColor(PRIMARY)
      .text("— " + book.authorName, lm, undefined, { width: pw, align: "center" });
  }

  // ──────────────────────────── TABLE OF CONTENTS ─────────────────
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

  // ──────────────────────────── ABOUT THIS BOOK ───────────────────
  if (book.bookDescription) {
    newPage();
    sectionTitle("About This Book");
    writeParagraphs(book.bookDescription);
  }

  // ──────────────────────────── INTRODUCTION ──────────────────────
  if (book.introduction) {
    newPage();
    sectionTitle("Introduction");
    writeParagraphs(book.introduction);
  }

  // ──────────────────────────── CHAPTERS ──────────────────────────
  for (let i = 0; i < chapters.length; i++) {
    const chapter = chapters[i];
    if (!chapter.content) continue;

    // ── Chapter opening page ─────────────────────────────────────
    doc.addPage();
    pageNum++;

    // Full-bleed dark chapter header background (top third)
    doc.rect(0, 0, doc.page.width, 260).fill("#0F172A");

    // Accent left bar
    doc.rect(0, 0, 6, 260).fill(ACCENT);

    // Chapter number label
    doc.fontSize(10).font("Helvetica").fillColor(ACCENT)
      .text(`CHAPTER ${chapter.chapterNumber}`, lm, 44, { width: pw });

    // Chapter title
    doc.fontSize(26).font("Helvetica-Bold").fillColor("#FFFFFF")
      .text(chapter.title, lm, 66, { width: pw });

    // Thin rule
    doc.moveTo(lm, 120).lineTo(lm + pw, 120).strokeColor(ACCENT).lineWidth(1.2).stroke();

    // Word count hint
    if (chapter.wordCount) {
      doc.fontSize(9).font("Helvetica").fillColor("#64748B")
        .text(`~${chapter.wordCount.toLocaleString()} words`, lm, 130, { width: pw });
    }

    // ── Fetch & embed image ──────────────────────────────────────
    const imgKeyword = chapter.imageKeyword ?? chapter.title.split(" ").slice(0, 2).join(" ");
    let imgBuf: Buffer | null = null;
    try { imgBuf = await fetchImageBuffer(imgKeyword, i); } catch { imgBuf = null; }

    const IMG_TOP  = 160;
    const IMG_H    = 200;
    const IMG_W    = doc.page.width;

    if (imgBuf) {
      try {
        doc.image(imgBuf, 0, IMG_TOP, { width: IMG_W, height: IMG_H, cover: [IMG_W, IMG_H] });
        // Dark gradient overlay on image bottom for readability
        doc.rect(0, IMG_TOP + IMG_H - 40, IMG_W, 40).fill("rgba(15,23,42,0.55)");
        // Image caption
        doc.fontSize(7.5).font("Helvetica-Oblique").fillColor("rgba(255,255,255,0.7)")
          .text(chapter.title, lm, IMG_TOP + IMG_H - 18, { width: pw, align: "right" });
      } catch { /* skip image on error */ }
    }

    // Footer on chapter opener
    footer(pageNum);

    // ── Content starts after image block ─────────────────────────
    doc.y = IMG_TOP + IMG_H + 24;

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

  // ──────────────────────────── CONCLUSION ────────────────────────
  if (book.conclusion) {
    newPage();
    sectionTitle("Conclusion");
    writeParagraphs(book.conclusion);
  }

  // ──────────────────────────── BACK COVER ────────────────────────
  doc.addPage();
  doc.rect(0, 0, doc.page.width, ph).fill("#0F172A");
  doc.fillColor(PRIMARY).fontSize(24).font("Helvetica-Bold")
    .text(book.title, lm, ph / 2 - 60, { width: pw, align: "center" });
  doc.moveDown(0.5).fontSize(12).font("Helvetica").fillColor("#94A3B8")
    .text(`by ${book.authorName}`, { width: pw, align: "center" });
  doc.moveDown(3).fontSize(9).fillColor("#334155")
    .text("Generated with AI Book Generator Pro", { width: pw, align: "center" });

  doc.end();
}
