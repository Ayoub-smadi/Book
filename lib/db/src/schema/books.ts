import { pgTable, text, serial, integer, timestamp, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const booksTable = pgTable("books", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  subtitle: text("subtitle"),
  authorName: text("author_name").notNull(),
  category: text("category").notNull(),
  targetAudience: text("target_audience").notNull(),
  toneStyle: text("tone_style").notNull(),
  pointOfView: text("point_of_view").notNull(),
  numberOfChapters: integer("number_of_chapters").notNull(),
  wordsPerChapter: integer("words_per_chapter").notNull(),
  generateImages: boolean("generate_images").notNull().default(false),
  status: text("status").notNull().default("pending"),
  bookDescription: text("book_description"),
  introduction: text("introduction"),
  conclusion: text("conclusion"),
  dedication: text("dedication"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const chaptersTable = pgTable("chapters", {
  id: serial("id").primaryKey(),
  bookId: integer("book_id").notNull().references(() => booksTable.id, { onDelete: "cascade" }),
  chapterNumber: integer("chapter_number").notNull(),
  title: text("title").notNull(),
  summary: text("summary"),
  content: text("content"),
  wordCount: integer("word_count"),
  imageKeyword: text("image_keyword"),
  imageData: text("image_data"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertBookSchema = createInsertSchema(booksTable).omit({ id: true, createdAt: true, updatedAt: true });
export const insertChapterSchema = createInsertSchema(chaptersTable).omit({ id: true, createdAt: true, updatedAt: true });

export type InsertBook = z.infer<typeof insertBookSchema>;
export type Book = typeof booksTable.$inferSelect;
export type InsertChapter = z.infer<typeof insertChapterSchema>;
export type Chapter = typeof chaptersTable.$inferSelect;
