import OpenAI from "openai";
import { db } from "@workspace/db";
import { booksTable, chaptersTable, type Book, type Chapter } from "@workspace/db";
import { eq } from "drizzle-orm";

const openai = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
});

type SendEvent = (data: object) => void;

async function callOpenAI(systemPrompt: string, userPrompt: string, maxTokens = 8192): Promise<string> {
  const response = await openai.chat.completions.create({
    model: "gpt-5.2",
    max_completion_tokens: maxTokens,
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
  imageKeyword: string;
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
2. A detailed 3-4 sentence summary of what the chapter covers (be very specific and detailed)
3. A single English keyword for finding a relevant photo (e.g. "forest", "city", "ocean", "office", "mountains")

Return your response as a JSON array with exactly ${book.numberOfChapters} objects, each having "title", "summary", and "imageKeyword" fields.
Return ONLY the JSON array, no other text, no markdown code blocks.`;

  const result = await callOpenAI(
    "You are a professional book editor and author who creates compelling, well-structured book outlines.",
    prompt
  );

  try {
    const cleaned = result.replace(/```json\n?|\n?```/g, "").trim();
    const parsed = JSON.parse(cleaned) as ChapterOutline[];
    return parsed;
  } catch {
    const jsonMatch = result.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]) as ChapterOutline[];
    }
    throw new Error("Failed to parse outline JSON");
  }
}

async function generateChapterPart(
  book: Book,
  chapterTitle: string,
  chapterSummary: string,
  chapterNumber: number,
  part: "first" | "second",
  previousContent?: string
): Promise<string> {
  const targetWords = Math.max(book.wordsPerChapter, 3500);
  const halfTarget = Math.floor(targetWords / 2);

  const systemPrompt = `You are a bestselling ${book.category} author known for your rich, immersive prose that connects deeply with ${book.targetAudience} readers. Your writing is ${book.toneStyle.toLowerCase()}, written in ${book.pointOfView.toLowerCase()}. You write like a human — with emotion, rhythm, detail, and depth.`;

  let userPrompt: string;

  if (part === "first") {
    userPrompt = `Write the FIRST HALF of Chapter ${chapterNumber} for the book "${book.title}".

Chapter Title: ${chapterTitle}
Chapter Summary: ${chapterSummary}

IMPORTANT REQUIREMENTS:
- Write EXACTLY ${halfTarget} words — count carefully and do not stop early
- Start the chapter with a gripping opening paragraph that immediately draws the reader in
- Use rich, sensory details — what characters see, hear, smell, feel
- Include vivid scene-setting and atmosphere
- Use varied sentence lengths: short punchy sentences AND long flowing ones
- Include dialogue where natural
- Show emotions through actions and internal thoughts, not just statements
- Develop ideas FULLY — never summarize, always expand and explore
- Every paragraph must add something new — no repetition
- Write in ${book.pointOfView.toLowerCase()}
- Tone: ${book.toneStyle}
- Category: ${book.category}, Target Audience: ${book.targetAudience}

Write ONLY the chapter prose. No chapter number or title heading. Begin directly with the story/content.
Remember: write approximately ${halfTarget} words. DO NOT end with a cliffhanger — this is only the first half.`;
  } else {
    userPrompt = `Write the SECOND HALF and conclusion of Chapter ${chapterNumber} for the book "${book.title}".

Chapter Title: ${chapterTitle}
Chapter Summary: ${chapterSummary}

Here is what was written in the first half (continue seamlessly from this):
---
${previousContent?.slice(-800) ?? ""}
---

IMPORTANT REQUIREMENTS:
- Write EXACTLY ${halfTarget} words — this must reach the target
- Continue the narrative or discussion SEAMLESSLY from where the first half ended
- Develop all remaining themes and ideas from the chapter summary
- Include powerful moments, revelations, or turning points
- Build to a satisfying chapter ending that leaves the reader eager for more
- Use rich language, metaphors, and vivid details throughout
- Every paragraph must be substantive — no filler, no repetition
- End the chapter with impact — a memorable final line or scene
- Write in ${book.pointOfView.toLowerCase()}
- Tone: ${book.toneStyle}

Write ONLY the continuation prose. No headers or labels.
Remember: write approximately ${halfTarget} words.`;
  }

  return callOpenAI(systemPrompt, userPrompt, 8192);
}

async function generateChapterContent(
  book: Book,
  chapterTitle: string,
  chapterSummary: string,
  chapterNumber: number
): Promise<string> {
  const targetWords = Math.max(book.wordsPerChapter, 3500);

  if (targetWords >= 3000) {
    const firstHalf = await generateChapterPart(book, chapterTitle, chapterSummary, chapterNumber, "first");
    const secondHalf = await generateChapterPart(book, chapterTitle, chapterSummary, chapterNumber, "second", firstHalf);
    return firstHalf.trim() + "\n\n" + secondHalf.trim();
  }

  const systemPrompt = `You are a bestselling ${book.category} author known for rich, immersive prose that connects deeply with ${book.targetAudience} readers. Your writing is ${book.toneStyle.toLowerCase()}, written in ${book.pointOfView.toLowerCase()}.`;

  const userPrompt = `Write a COMPLETE chapter for the book "${book.title}".

Chapter ${chapterNumber}: ${chapterTitle}
Summary: ${chapterSummary}

REQUIREMENTS:
- Write EXACTLY ${targetWords} words — count carefully
- Rich, human-like writing — no AI tone
- Varied sentence structure, emotions, dialogue, vivid details
- Every paragraph adds something new
- End with a memorable line
- Point of View: ${book.pointOfView}, Tone: ${book.toneStyle}

Write ONLY the chapter prose. No title heading.`;

  return callOpenAI(systemPrompt, userPrompt, 8192);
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
- 300-400 words
- Highlight key benefits and transformations readers will experience
- Use powerful copywriting techniques — urgency, social proof, transformation
- End with a strong call to action
- Write in present tense

Write ONLY the description text.`;

  return callOpenAI(
    "You are an expert Amazon KDP copywriter who writes compelling book descriptions that drive sales.",
    prompt
  );
}

async function generateIntroduction(book: Book): Promise<string> {
  const prompt = `Write a captivating, FULL introduction for the book "${book.title}"${book.subtitle ? ` (${book.subtitle})` : ""}.

Category: ${book.category}
Target Audience: ${book.targetAudience}
Tone: ${book.toneStyle}
Author: ${book.authorName}

Requirements:
- Write 600-800 words — be thorough and complete
- Hook the reader in the very first sentence with a bold statement or story
- Share WHY this book was written — make it personal and authentic
- Explain what the reader will gain, chapter by chapter briefly
- Create genuine excitement and anticipation
- Feel personal, warm, and direct — speak to the reader
- Write in ${book.pointOfView.toLowerCase()}
- Include a specific anecdote or scene to make it memorable
- End with an inspiring, forward-looking paragraph

Write ONLY the introduction text, fully developed.`;

  return callOpenAI(
    "You are a professional author writing the introduction for your book. Make it deeply personal and engaging.",
    prompt,
    4096
  );
}

async function generateConclusion(book: Book): Promise<string> {
  const prompt = `Write a powerful, complete conclusion for the book "${book.title}"${book.subtitle ? ` (${book.subtitle})` : ""}.

Category: ${book.category}
Target Audience: ${book.targetAudience}
Tone: ${book.toneStyle}

Requirements:
- Write 500-700 words — be thorough and impactful
- Open by acknowledging the journey the reader has been on
- Summarize the key insights and transformations powerfully
- Provide a clear call to action — what should the reader do TODAY?
- Address any lingering doubts or questions
- End on an incredibly memorable, emotionally resonant final paragraph
- Write in ${book.pointOfView.toLowerCase()}
- Make the reader feel empowered and ready to take action

Write ONLY the conclusion text, fully developed.`;

  return callOpenAI(
    "You are a professional author writing the conclusion for your book. Make it unforgettable.",
    prompt,
    4096
  );
}

async function generateDedication(book: Book): Promise<string> {
  const prompt = `Write a heartfelt and elegant dedication page for a book titled "${book.title}" by ${book.authorName}.
Category: ${book.category}

Requirements:
- 3-6 sentences — warm, personal, touching
- Can be to family, friends, mentors, or the readers themselves
- Feel authentic and moving

Write ONLY the dedication text.`;

  return callOpenAI(
    "You are an author writing a personal dedication for your book.",
    prompt,
    512
  );
}

export async function generateBook(book: Book, sendEvent: SendEvent): Promise<void> {
  await db.update(booksTable).set({ status: "generating" }).where(eq(booksTable.id, book.id));

  sendEvent({ type: "progress", step: "outline", message: "Generating book outline and structure..." });
  const outline = await generateOutline(book);

  const chapterRecords = await db.insert(chaptersTable).values(
    outline.map((ch, i) => ({
      bookId: book.id,
      chapterNumber: i + 1,
      title: ch.title,
      summary: ch.summary,
      content: null,
      wordCount: null,
      imageKeyword: ch.imageKeyword,
    }))
  ).returning();

  for (let i = 0; i < chapterRecords.length; i++) {
    const ch = outline[i];
    const record = chapterRecords[i];
    const targetWords = Math.max(book.wordsPerChapter, 3500);
    sendEvent({
      type: "progress",
      step: `chapter_${i + 1}`,
      message: `Writing Chapter ${i + 1} of ${chapterRecords.length}: "${ch.title}" (~${targetWords} words)...`,
    });

    const content = await generateChapterContent(book, ch.title, ch.summary, i + 1);
    const wordCount = content.split(/\s+/).filter(Boolean).length;

    await db.update(chaptersTable).set({
      content,
      wordCount,
      imageKeyword: ch.imageKeyword,
      updatedAt: new Date(),
    }).where(eq(chaptersTable.id, record.id));
  }

  sendEvent({ type: "progress", step: "description", message: "Writing Amazon KDP book description..." });
  const bookDescription = await generateBookDescription(book, outline);

  sendEvent({ type: "progress", step: "introduction", message: "Writing introduction..." });
  const introduction = await generateIntroduction(book);

  sendEvent({ type: "progress", step: "conclusion", message: "Writing conclusion..." });
  const conclusion = await generateConclusion(book);

  sendEvent({ type: "progress", step: "dedication", message: "Writing dedication page..." });
  const dedication = await generateDedication(book);

  sendEvent({ type: "progress", step: "finalizing", message: "Finalizing and saving your book..." });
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
