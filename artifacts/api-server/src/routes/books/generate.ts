import OpenAI from "openai";
import { db } from "@workspace/db";
import { booksTable, chaptersTable, type Book, type Chapter } from "@workspace/db";
import { eq } from "drizzle-orm";
import { generateImageBuffer } from "@workspace/integrations-openai-ai-server/image";

function getOpenAI(): OpenAI {
  return new OpenAI({
    baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
    apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  });
}

type SendEvent = (data: object) => void;

async function callAI(system: string, user: string, maxTokens = 4096): Promise<string> {
  const response = await getOpenAI().chat.completions.create({
    model: "gpt-5.2",
    max_completion_tokens: maxTokens,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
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
  const result = await callAI(
    "You are a professional book editor who creates detailed, compelling book outlines. Always return valid JSON only.",
    `Create an outline for "${book.title}"${book.subtitle ? ` (${book.subtitle})` : ""} with exactly ${book.numberOfChapters} chapters.

Category: ${book.category} | Audience: ${book.targetAudience} | Tone: ${book.toneStyle} | POV: ${book.pointOfView}

Return a JSON array with exactly ${book.numberOfChapters} objects, each with:
- "title": compelling chapter title
- "summary": 3-4 sentence chapter summary  
- "imageKeyword": single English word for a relevant photo (e.g. forest, city, ocean)

Return ONLY the JSON array, no markdown.`,
    2048
  );

  try {
    const cleaned = result.replace(/```json\n?|\n?```/g, "").trim();
    const parsed = JSON.parse(cleaned) as ChapterOutline[];
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    throw new Error("Invalid array");
  } catch {
    const match = result.match(/\[[\s\S]*\]/);
    if (match) return JSON.parse(match[0]) as ChapterOutline[];
    throw new Error("Failed to parse outline JSON");
  }
}

async function generateChapterText(book: Book, title: string, summary: string, num: number): Promise<string> {
  const target = Math.max(book.wordsPerChapter, 4000);

  return callAI(
    `You are a bestselling ${book.category} author writing in a ${book.toneStyle.toLowerCase()} tone, ${book.pointOfView.toLowerCase()} POV, for ${book.targetAudience} readers. Write rich, immersive, human-quality prose. Every chapter must be long, detailed, and fully developed — never cut short.`,
    `Write Chapter ${num} of "${book.title}".

Chapter Title: ${title}
Chapter Summary: ${summary}

Requirements:
- Write EXACTLY ${target} words of compelling, detailed prose — this is a hard minimum
- Open with a gripping, immersive first paragraph
- Use vivid sensory details: sights, sounds, smells, textures
- Vary sentence length for rhythm — short punches and longer flowing sentences
- Include natural dialogue where appropriate
- Show emotions through actions, body language, and internal thoughts
- Develop every scene and idea fully — never summarize, always expand
- Include at least 6–8 substantial paragraphs
- End with a memorable, powerful final line
- Write ONLY the chapter prose, no chapter title or heading

Target word count: ${target} words (write the full amount — do not stop early)`,
    8192
  );
}

async function generateChapterImage(title: string, keyword: string): Promise<string | null> {
  try {
    const prompt = `A high-quality, cinematic, atmospheric illustration for a book chapter titled "${title}". Theme: ${keyword}. Dramatic lighting, rich colors, evocative mood. Professional book art style.`;
    const buf = await generateImageBuffer(prompt, "1024x1024");
    return buf.toString("base64");
  } catch {
    return null;
  }
}

async function generateDescription(book: Book, outline: ChapterOutline[]): Promise<string> {
  const chapters = outline.map((c, i) => `Chapter ${i + 1}: ${c.title}`).join("\n");
  return callAI(
    "You are an expert book copywriter who writes compelling descriptions that drive sales.",
    `Write a compelling book description for "${book.title}" by ${book.authorName}.
Category: ${book.category} | Audience: ${book.targetAudience}
Chapters: ${chapters}

Requirements: 300-400 words, emotional hook, benefits, call to action. Write ONLY the description.`,
    1024
  );
}

async function generateIntroduction(book: Book): Promise<string> {
  return callAI(
    "You are a professional author writing a personal, engaging introduction for your book.",
    `Write the introduction for "${book.title}" by ${book.authorName}.
Category: ${book.category} | Tone: ${book.toneStyle} | Audience: ${book.targetAudience}

Requirements: 600-800 words, hook readers immediately, explain what they'll gain, feel personal and warm. Write ONLY the introduction.`,
    2048
  );
}

async function generateConclusion(book: Book): Promise<string> {
  return callAI(
    "You are a professional author writing an impactful conclusion for your book.",
    `Write the conclusion for "${book.title}".
Category: ${book.category} | Tone: ${book.toneStyle}

Requirements: 500-700 words, acknowledge the reader's journey, summarize key insights, strong call to action, memorable final paragraph. Write ONLY the conclusion.`,
    2048
  );
}

async function generateDedication(book: Book): Promise<string> {
  return callAI(
    "You are an author writing a heartfelt dedication page.",
    `Write a dedication for "${book.title}" by ${book.authorName}. Category: ${book.category}.
Requirements: 3-6 sentences, warm and personal. Write ONLY the dedication text.`,
    256
  );
}

export async function generateBook(book: Book, sendEvent: SendEvent): Promise<void> {
  await db.update(booksTable).set({ status: "generating" }).where(eq(booksTable.id, book.id));

  // Step 1: Generate outline
  sendEvent({ type: "progress", step: "outline", message: "Generating book outline..." });
  const outline = await generateOutline(book);

  // Step 2: Insert chapter stubs
  const chapterRecords = await db.insert(chaptersTable).values(
    outline.map((ch, i) => ({
      bookId: book.id,
      chapterNumber: i + 1,
      title: ch.title,
      summary: ch.summary,
      content: null,
      wordCount: null,
      imageKeyword: ch.imageKeyword,
      imageData: null,
    }))
  ).returning();

  // Step 3: Generate book metadata in parallel (description, intro, conclusion, dedication)
  sendEvent({ type: "progress", step: "metadata", message: "Writing introduction, description and conclusion..." });
  const [bookDescription, introduction, conclusion, dedication] = await Promise.all([
    generateDescription(book, outline),
    generateIntroduction(book),
    generateConclusion(book),
    generateDedication(book),
  ]);

  // Step 4: Generate each chapter sequentially — save immediately after each
  for (let i = 0; i < chapterRecords.length; i++) {
    const record = chapterRecords[i];
    const ch = outline[i];
    const chNum = i + 1;

    sendEvent({
      type: "progress",
      step: "chapter",
      message: `Writing Chapter ${chNum} of ${chapterRecords.length}: "${ch.title}"...`,
      chapterNumber: chNum,
      total: chapterRecords.length,
    });

    // Generate chapter text
    const content = await generateChapterText(book, ch.title, ch.summary, chNum);
    const wordCount = content.split(/\s+/).filter(Boolean).length;

    // Optionally generate chapter image
    let imageData: string | null = null;
    if (book.generateImages) {
      sendEvent({
        type: "progress",
        step: "image",
        message: `Generating image for Chapter ${chNum}...`,
        chapterNumber: chNum,
        total: chapterRecords.length,
      });
      imageData = await generateChapterImage(ch.title, ch.imageKeyword);
    }

    // Save chapter immediately
    await db.update(chaptersTable).set({
      content,
      wordCount,
      imageData,
      updatedAt: new Date(),
    }).where(eq(chaptersTable.id, record.id));

    // Notify frontend this chapter is done
    sendEvent({
      type: "chapter_saved",
      chapterNumber: chNum,
      total: chapterRecords.length,
      title: ch.title,
      wordCount,
      hasImage: imageData !== null,
    });
  }

  // Step 5: Save book metadata
  sendEvent({ type: "progress", step: "saving", message: "Finalizing your book..." });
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

  const content = await generateChapterText(book, chapter.title, chapter.summary ?? "", chapter.chapterNumber);
  const wordCount = content.split(/\s+/).filter(Boolean).length;

  let imageData: string | null = chapter.imageData ?? null;
  if (book.generateImages) {
    sendEvent({ type: "progress", step: "image", message: `Generating image for Chapter ${chapter.chapterNumber}...` });
    imageData = await generateChapterImage(chapter.title, chapter.imageKeyword ?? chapter.title);
  }

  await db.update(chaptersTable).set({
    content,
    wordCount,
    imageData,
    updatedAt: new Date(),
  }).where(eq(chaptersTable.id, chapter.id));

  sendEvent({ type: "chapter_updated", chapterId: chapter.id, content, wordCount, hasImage: imageData !== null });
}
