import OpenAI from "openai";
import { db } from "@workspace/db";
import { booksTable, chaptersTable, type Book, type Chapter } from "@workspace/db";
import { eq } from "drizzle-orm";

const openai = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
});

type SendEvent = (data: object) => void;

async function callOpenAI(systemPrompt: string, userPrompt: string): Promise<string> {
  const response = await openai.chat.completions.create({
    model: "gpt-5.2",
    max_completion_tokens: 8192,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
  });
  return response.choices[0]?.message?.content ?? "";
}

interface ChapterOutline {
  title: string;
  summary: string;
}

async function generateOutline(book: Book): Promise<ChapterOutline[]> {
  const prompt = `Create a detailed outline for a book titled "${book.title}"${book.subtitle ? ` (Subtitle: ${book.subtitle})` : ""}, with exactly ${book.numberOfChapters} chapters.

Book Details:
- Category: ${book.category}
- Target Audience: ${book.targetAudience}
- Tone & Style: ${book.toneStyle}
- Point of View: ${book.pointOfView}
- Author: ${book.authorName}

For each chapter, provide:
1. A compelling chapter title
2. A 2-3 sentence summary of what the chapter covers

Return your response as a JSON array with exactly ${book.numberOfChapters} objects, each having "title" and "summary" fields. Return ONLY the JSON array, no other text.`;

  const result = await callOpenAI(
    "You are a professional book editor and author who creates compelling, well-structured book outlines.",
    prompt
  );

  const cleaned = result.replace(/```json\n?|\n?```/g, "").trim();
  const parsed = JSON.parse(cleaned) as ChapterOutline[];
  return parsed;
}

async function generateChapterContent(
  book: Book,
  chapterTitle: string,
  chapterSummary: string,
  chapterNumber: number
): Promise<string> {
  const prompt = `Write a full chapter for a book titled "${book.title}".

Chapter ${chapterNumber}: ${chapterTitle}
Chapter summary: ${chapterSummary}

Requirements:
- Write approximately ${book.wordsPerChapter} words
- Category: ${book.category}
- Target Audience: ${book.targetAudience}
- Tone & Style: ${book.toneStyle}
- Point of View: ${book.pointOfView}
- Use natural, human-like writing style
- Avoid robotic or AI-like tone
- Use storytelling, emotions, and realistic examples
- Vary sentence structure — mix short punchy sentences with longer, more complex ones
- Add dialogue where appropriate
- Make the reader feel engaged and want to continue reading
- Do NOT repeat ideas from the summary verbatim — expand on them with depth and detail
- Make this chapter unique and valuable on its own
- Use rich, evocative vocabulary
- Write as if you are a professional author writing a best-selling ${book.category} book

Write ONLY the chapter content. Do not include the chapter number or title at the beginning. Just the flowing prose.`;

  return callOpenAI(
    `You are a bestselling ${book.category} author known for your engaging, human-like prose that connects deeply with ${book.targetAudience} readers. Your writing style is ${book.toneStyle.toLowerCase()}, written in ${book.pointOfView.toLowerCase()}.`,
    prompt
  );
}

async function generateBookDescription(book: Book, outline: ChapterOutline[]): Promise<string> {
  const chapterList = outline.map((c, i) => `Chapter ${i + 1}: ${c.title}`).join("\n");
  const prompt = `Write a compelling Amazon KDP book description for:

Title: "${book.title}"${book.subtitle ? `\nSubtitle: "${book.subtitle}"` : ""}
Author: ${book.authorName}
Category: ${book.category}
Target Audience: ${book.targetAudience}

Chapter Overview:
${chapterList}

Requirements:
- Hook the reader emotionally in the first sentence
- Create a sense of urgency and desire to read the book
- Highlight the key benefits and transformations readers will experience
- Use compelling copywriting techniques
- 200-300 words
- Write in present tense
- End with a strong call to action

Write ONLY the description text.`;

  return callOpenAI(
    "You are an expert Amazon KDP copywriter who writes compelling book descriptions that drive sales.",
    prompt
  );
}

async function generateIntroduction(book: Book): Promise<string> {
  const prompt = `Write a captivating introduction for a book titled "${book.title}"${book.subtitle ? ` (${book.subtitle})` : ""}.

Category: ${book.category}
Target Audience: ${book.targetAudience}
Tone: ${book.toneStyle}
Author: ${book.authorName}

Requirements:
- 300-500 words
- Hook the reader from the very first sentence
- Explain why this book was written and why it matters NOW
- Tell the reader what they will gain from reading this book
- Create excitement and anticipation
- Feel personal and authentic
- Write in ${book.pointOfView.toLowerCase()}

Write ONLY the introduction text.`;

  return callOpenAI(
    "You are a professional author writing the introduction for your book. Make it personal, engaging, and set the tone for what follows.",
    prompt
  );
}

async function generateConclusion(book: Book): Promise<string> {
  const prompt = `Write a powerful conclusion for a book titled "${book.title}"${book.subtitle ? ` (${book.subtitle})` : ""}.

Category: ${book.category}
Target Audience: ${book.targetAudience}
Tone: ${book.toneStyle}

Requirements:
- 200-400 words
- Summarize the key insights and transformations from the book
- Leave the reader feeling inspired and empowered
- Provide a clear call to action — what should the reader do next?
- End on a memorable, emotionally resonant note
- Write in ${book.pointOfView.toLowerCase()}

Write ONLY the conclusion text.`;

  return callOpenAI(
    "You are a professional author writing the conclusion for your book. Make it memorable and leave a lasting impression.",
    prompt
  );
}

async function generateDedication(book: Book): Promise<string> {
  const prompt = `Write a heartfelt and elegant dedication page for a book titled "${book.title}" by ${book.authorName}.
Category: ${book.category}

Requirements:
- Keep it short (2-5 sentences)
- Make it personal and touching
- Can be to family, friends, or the readers themselves
- Feel authentic and warm

Write ONLY the dedication text.`;

  return callOpenAI(
    "You are an author writing a personal dedication for your book.",
    prompt
  );
}

export async function generateBook(book: Book, sendEvent: SendEvent): Promise<void> {
  await db.update(booksTable).set({ status: "generating" }).where(eq(booksTable.id, book.id));

  sendEvent({ type: "progress", step: "outline", message: "Generating book outline..." });
  const outline = await generateOutline(book);

  const chapterRecords = await db.insert(chaptersTable).values(
    outline.map((ch, i) => ({
      bookId: book.id,
      chapterNumber: i + 1,
      title: ch.title,
      summary: ch.summary,
      content: null,
      wordCount: null,
    }))
  ).returning();

  for (let i = 0; i < chapterRecords.length; i++) {
    const ch = outline[i];
    const record = chapterRecords[i];
    sendEvent({
      type: "progress",
      step: `chapter_${i + 1}`,
      message: `Writing Chapter ${i + 1} of ${chapterRecords.length}: "${ch.title}"...`,
    });

    const content = await generateChapterContent(book, ch.title, ch.summary, i + 1);
    const wordCount = content.split(/\s+/).filter(Boolean).length;

    await db.update(chaptersTable).set({
      content,
      wordCount,
      updatedAt: new Date(),
    }).where(eq(chaptersTable.id, record.id));
  }

  sendEvent({ type: "progress", step: "description", message: "Writing book description..." });
  const bookDescription = await generateBookDescription(book, outline);

  sendEvent({ type: "progress", step: "introduction", message: "Writing introduction..." });
  const introduction = await generateIntroduction(book);

  sendEvent({ type: "progress", step: "conclusion", message: "Writing conclusion..." });
  const conclusion = await generateConclusion(book);

  sendEvent({ type: "progress", step: "dedication", message: "Writing dedication page..." });
  const dedication = await generateDedication(book);

  sendEvent({ type: "progress", step: "finalizing", message: "Finalizing your book..." });
  await db.update(booksTable).set({
    status: "complete",
    bookDescription,
    introduction,
    conclusion,
    dedication,
    updatedAt: new Date(),
  }).where(eq(booksTable.id, book.id));
}

export async function regenerateChapter(book: Book, chapter: Chapter, sendEvent: SendEvent): Promise<void> {
  sendEvent({
    type: "progress",
    step: "regenerating",
    message: `Regenerating Chapter ${chapter.chapterNumber}: "${chapter.title}"...`,
  });

  const content = await generateChapterContent(
    book,
    chapter.title,
    chapter.summary ?? "",
    chapter.chapterNumber
  );
  const wordCount = content.split(/\s+/).filter(Boolean).length;

  await db.update(chaptersTable).set({
    content,
    wordCount,
    updatedAt: new Date(),
  }).where(eq(chaptersTable.id, chapter.id));

  sendEvent({
    type: "chapter_updated",
    chapterId: chapter.id,
    content,
    wordCount,
  });
}
