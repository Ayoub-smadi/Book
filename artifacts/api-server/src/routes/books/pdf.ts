import PDFDocument from "pdfkit";
import type { Response } from "express";
import type { Book, Chapter } from "@workspace/db";

export function generatePdf(book: Book, chapters: Chapter[], res: Response): void {
  const doc = new PDFDocument({
    size: "A4",
    margins: { top: 72, bottom: 72, left: 86, right: 86 },
    info: {
      Title: book.title,
      Author: book.authorName,
      Subject: book.category,
    },
  });

  doc.pipe(res);

  const primaryColor = "#4F46E5";
  const textColor = "#1F2937";
  const mutedColor = "#6B7280";

  const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;

  const addPageNumber = () => {
    const pageNum = doc.bufferedPageRange().count;
    doc.switchToPage(pageNum - 1);
    doc.fontSize(9).fillColor(mutedColor).text(
      `${pageNum}`,
      doc.page.margins.left,
      doc.page.height - doc.page.margins.bottom + 20,
      { width: pageWidth, align: "center" }
    );
  };

  doc.on("pageAdded", () => {
    if (doc.bufferedPageRange().count > 1) {
      addPageNumber();
    }
  });

  doc.rect(0, 0, doc.page.width, doc.page.height).fill("#0F172A");

  doc.fillColor("#FFFFFF")
    .fontSize(36)
    .font("Helvetica-Bold")
    .text(book.title, doc.page.margins.left, 180, {
      width: pageWidth,
      align: "center",
    });

  if (book.subtitle) {
    doc.moveDown(0.5)
      .fontSize(18)
      .font("Helvetica")
      .fillColor("#A5B4FC")
      .text(book.subtitle, {
        width: pageWidth,
        align: "center",
      });
  }

  doc.moveDown(2)
    .fontSize(14)
    .fillColor("#E2E8F0")
    .text(`by ${book.authorName}`, {
      width: pageWidth,
      align: "center",
    });

  doc.moveDown(1)
    .fontSize(11)
    .fillColor("#94A3B8")
    .text(book.category, {
      width: pageWidth,
      align: "center",
    });

  if (book.dedication) {
    doc.addPage();
    doc.fillColor(textColor);

    doc.moveDown(8)
      .fontSize(13)
      .font("Helvetica-Oblique")
      .fillColor(mutedColor)
      .text(book.dedication, {
        width: pageWidth,
        align: "center",
      });
  }

  doc.addPage();
  doc.fillColor(textColor);

  doc.fontSize(24)
    .font("Helvetica-Bold")
    .fillColor(primaryColor)
    .text("Table of Contents", {
      align: "center",
    });

  doc.moveDown(1)
    .moveTo(doc.page.margins.left, doc.y)
    .lineTo(doc.page.margins.left + pageWidth, doc.y)
    .strokeColor(primaryColor)
    .lineWidth(1)
    .stroke();

  doc.moveDown(1);

  if (book.introduction) {
    doc.fontSize(12)
      .font("Helvetica")
      .fillColor(textColor)
      .text("Introduction", {
        width: pageWidth - 40,
        continued: false,
      });
    doc.moveDown(0.4);
  }

  chapters.forEach((ch, idx) => {
    doc.fontSize(12)
      .font("Helvetica")
      .fillColor(textColor)
      .text(`Chapter ${idx + 1}: ${ch.title}`, {
        width: pageWidth - 40,
      });
    doc.moveDown(0.4);
  });

  if (book.conclusion) {
    doc.moveDown(0.2)
      .fontSize(12)
      .font("Helvetica")
      .fillColor(textColor)
      .text("Conclusion");
  }

  if (book.bookDescription) {
    doc.addPage();

    doc.fontSize(20)
      .font("Helvetica-Bold")
      .fillColor(primaryColor)
      .text("About This Book");

    doc.moveDown(0.5)
      .moveTo(doc.page.margins.left, doc.y)
      .lineTo(doc.page.margins.left + pageWidth, doc.y)
      .strokeColor(primaryColor)
      .lineWidth(0.5)
      .stroke();

    doc.moveDown(1)
      .fontSize(12)
      .font("Helvetica")
      .fillColor(textColor)
      .text(book.bookDescription, {
        width: pageWidth,
        align: "justify",
        lineGap: 4,
      });
  }

  if (book.introduction) {
    doc.addPage();

    doc.fontSize(24)
      .font("Helvetica-Bold")
      .fillColor(primaryColor)
      .text("Introduction");

    doc.moveDown(0.5)
      .moveTo(doc.page.margins.left, doc.y)
      .lineTo(doc.page.margins.left + pageWidth, doc.y)
      .strokeColor(primaryColor)
      .lineWidth(0.5)
      .stroke();

    doc.moveDown(1)
      .fontSize(12)
      .font("Helvetica")
      .fillColor(textColor)
      .text(book.introduction, {
        width: pageWidth,
        align: "justify",
        lineGap: 5,
      });
  }

  chapters.forEach((chapter, idx) => {
    doc.addPage();

    doc.fontSize(11)
      .font("Helvetica")
      .fillColor(mutedColor)
      .text(`Chapter ${idx + 1}`);

    doc.moveDown(0.3)
      .fontSize(22)
      .font("Helvetica-Bold")
      .fillColor(primaryColor)
      .text(chapter.title);

    doc.moveDown(0.5)
      .moveTo(doc.page.margins.left, doc.y)
      .lineTo(doc.page.margins.left + pageWidth, doc.y)
      .strokeColor(primaryColor)
      .lineWidth(0.5)
      .stroke();

    doc.moveDown(1);

    if (chapter.content) {
      const paragraphs = chapter.content.split(/\n\n+/);
      paragraphs.forEach((para, pIdx) => {
        if (para.trim()) {
          doc.fontSize(12)
            .font("Helvetica")
            .fillColor(textColor)
            .text(para.trim(), {
              width: pageWidth,
              align: "justify",
              lineGap: 5,
            });
          if (pIdx < paragraphs.length - 1) {
            doc.moveDown(0.8);
          }
        }
      });
    }
  });

  if (book.conclusion) {
    doc.addPage();

    doc.fontSize(24)
      .font("Helvetica-Bold")
      .fillColor(primaryColor)
      .text("Conclusion");

    doc.moveDown(0.5)
      .moveTo(doc.page.margins.left, doc.y)
      .lineTo(doc.page.margins.left + pageWidth, doc.y)
      .strokeColor(primaryColor)
      .lineWidth(0.5)
      .stroke();

    doc.moveDown(1)
      .fontSize(12)
      .font("Helvetica")
      .fillColor(textColor)
      .text(book.conclusion, {
        width: pageWidth,
        align: "justify",
        lineGap: 5,
      });
  }

  doc.addPage();
  doc.rect(0, 0, doc.page.width, doc.page.height).fill("#0F172A");

  doc.fillColor("#FFFFFF")
    .fontSize(16)
    .font("Helvetica-Bold")
    .text(book.title, doc.page.margins.left, 200, {
      width: pageWidth,
      align: "center",
    });

  doc.moveDown(0.5)
    .fontSize(12)
    .fillColor("#94A3B8")
    .font("Helvetica")
    .text(`by ${book.authorName}`, {
      width: pageWidth,
      align: "center",
    });

  doc.moveDown(2)
    .fontSize(10)
    .fillColor("#475569")
    .text(`Generated with AI Book Generator Pro`, {
      width: pageWidth,
      align: "center",
    });

  doc.end();
}
