# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Full-stack AI Book Generator Pro application.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **Frontend**: React + Vite + Tailwind CSS (dark mode)
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **AI**: OpenAI via Replit AI Integrations (gpt-5.2)
- **PDF Generation**: pdfkit
- **Build**: esbuild (CJS bundle)

## Application: AI Book Generator Pro

A full-stack web application that generates complete, publish-ready books using AI.

### Features
- Book generation form (title, author, category, chapters, words per chapter, etc.)
- AI-powered generation: outline → chapters → description → intro → conclusion → dedication
- Real-time progress via Server-Sent Events (SSE)
- Chapter editing inline
- Per-chapter regeneration
- PDF download (professional formatting with pdfkit)
- PostgreSQL persistence of books and chapters
- Dark mode UI with deep navy/purple aesthetic

## Structure

```text
artifacts-monorepo/
├── artifacts/
│   ├── api-server/         # Express API server
│   │   └── src/routes/books/   # Book CRUD, generation, PDF routes
│   └── book-generator/     # React + Vite frontend (previewPath: /)
│       └── src/
│           ├── pages/      # Landing, GenerateBook, MyBooks, BookView
│           ├── components/ # UI components (shadcn)
│           └── hooks/      # use-book-generation, use-pdf-download, use-toast
├── lib/
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   ├── db/                 # Drizzle ORM schema + DB connection
│   │   └── src/schema/books.ts  # books + chapters tables
│   ├── integrations-openai-ai-server/  # OpenAI server integration
│   └── integrations-openai-ai-react/   # OpenAI React hooks
└── scripts/                # Utility scripts
```

## API Routes

- `GET /api/books` — list all books
- `POST /api/books` — create a book record
- `GET /api/books/:id` — get book with chapters
- `DELETE /api/books/:id` — delete a book
- `PATCH /api/books/:id/chapters/:chapterId` — edit chapter content/title
- `POST /api/books/:id/generate` — SSE stream: generate book with AI
- `POST /api/books/:id/chapters/:chapterId/regenerate` — SSE stream: regenerate a chapter
- `GET /api/books/:id/pdf` — download book as PDF

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` which sets `composite: true`. The root `tsconfig.json` lists all packages as project references.

## Root Scripts

- `pnpm run build` — runs `typecheck` first, then recursively runs `build` in all packages that define it
- `pnpm run typecheck` — runs `tsc --build --emitDeclarationOnly` using project references

## Development Notes

- Book generation uses SSE (Server-Sent Events) for real-time progress
- AI uses Replit AI Integrations (no user API key needed)
- PDFs are generated server-side with pdfkit and streamed to the client
- Database schema: `books` table + `chapters` table with cascade delete
- Run `pnpm --filter @workspace/api-spec run codegen` after OpenAPI spec changes
- Run `pnpm --filter @workspace/db run push` after schema changes
