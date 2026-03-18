import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { booksTable, chaptersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { CreateBookBody, UpdateChapterBody } from "@workspace/api-zod";
import { generateBook } from "./generate.js";
import { generatePdf } from "./pdf.js";

const router: IRouter = Router();

router.get("/books", async (_req, res) => {
  const books = await db.select().from(booksTable).orderBy(booksTable.createdAt);
  res.json(books);
});

router.post("/books", async (req, res) => {
  const parsed = CreateBookBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }
  const data = parsed.data;
  const [book] = await db.insert(booksTable).values({
    title: data.title,
    subtitle: data.subtitle ?? null,
    authorName: data.authorName,
    category: data.category,
    targetAudience: data.targetAudience,
    toneStyle: data.toneStyle,
    pointOfView: data.pointOfView,
    numberOfChapters: data.numberOfChapters,
    wordsPerChapter: data.wordsPerChapter,
    status: "pending",
  }).returning();
  res.status(201).json(book);
});

router.get("/books/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid book ID" });
    return;
  }
  const [book] = await db.select().from(booksTable).where(eq(booksTable.id, id));
  if (!book) {
    res.status(404).json({ error: "Book not found" });
    return;
  }
  const chapters = await db.select().from(chaptersTable)
    .where(eq(chaptersTable.bookId, id))
    .orderBy(chaptersTable.chapterNumber);
  res.json({ ...book, chapters });
});

router.delete("/books/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid book ID" });
    return;
  }
  await db.delete(booksTable).where(eq(booksTable.id, id));
  res.status(204).send();
});

router.patch("/books/:id/chapters/:chapterId", async (req, res) => {
  const id = parseInt(req.params.id);
  const chapterId = parseInt(req.params.chapterId);
  if (isNaN(id) || isNaN(chapterId)) {
    res.status(400).json({ error: "Invalid IDs" });
    return;
  }
  const parsed = UpdateChapterBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }
  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (parsed.data.content !== undefined) updates.content = parsed.data.content;
  if (parsed.data.title !== undefined) updates.title = parsed.data.title;

  const [chapter] = await db.update(chaptersTable)
    .set(updates)
    .where(eq(chaptersTable.id, chapterId))
    .returning();
  res.json(chapter);
});

router.post("/books/:id/generate", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid book ID" });
    return;
  }
  const [book] = await db.select().from(booksTable).where(eq(booksTable.id, id));
  if (!book) {
    res.status(404).json({ error: "Book not found" });
    return;
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  const sendEvent = (data: object) => {
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  try {
    await generateBook(book, sendEvent);
    sendEvent({ type: "complete" });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Generation failed";
    sendEvent({ type: "error", message });
  } finally {
    res.end();
  }
});

router.post("/books/:id/chapters/:chapterId/regenerate", async (req, res) => {
  const id = parseInt(req.params.id);
  const chapterId = parseInt(req.params.chapterId);
  if (isNaN(id) || isNaN(chapterId)) {
    res.status(400).json({ error: "Invalid IDs" });
    return;
  }

  const [book] = await db.select().from(booksTable).where(eq(booksTable.id, id));
  const [chapter] = await db.select().from(chaptersTable).where(eq(chaptersTable.id, chapterId));
  if (!book || !chapter) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  const sendEvent = (data: object) => {
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  try {
    const { regenerateChapter } = await import("./generate.js");
    await regenerateChapter(book, chapter, sendEvent);
    sendEvent({ type: "complete" });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Regeneration failed";
    sendEvent({ type: "error", message });
  } finally {
    res.end();
  }
});

router.get("/books/:id/pdf", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid book ID" });
    return;
  }
  const [book] = await db.select().from(booksTable).where(eq(booksTable.id, id));
  if (!book) {
    res.status(404).json({ error: "Book not found" });
    return;
  }
  const chapters = await db.select().from(chaptersTable)
    .where(eq(chaptersTable.bookId, id))
    .orderBy(chaptersTable.chapterNumber);

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="${book.title.replace(/[^a-z0-9]/gi, "_")}.pdf"`);
  await generatePdf(book, chapters, res);
});

export default router;
