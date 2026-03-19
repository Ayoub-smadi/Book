import { useState } from "react";
import { useRoute } from "wouter";
import { AppLayout } from "@/components/layout/AppLayout";
import { useGetBook, useUpdateChapter } from "@workspace/api-client-react";
import { usePdfDownload } from "@/hooks/use-pdf-download";
import { Loader2, Download, BookOpen, Edit2, Check, X, RefreshCw } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { getGetBookQueryKey } from "@workspace/api-client-react";
import { useToast } from "@/components/ui/use-toast";
import { cn } from "@/lib/utils";
import type { Chapter } from "@workspace/api-client-react";

export default function BookView() {
  const [, params] = useRoute("/books/:id");
  const bookId = Number(params?.id);
  
  const { data: book, isLoading, error } = useGetBook(bookId);
  const { downloadPdf, isDownloading } = usePdfDownload();
  const { toast } = useToast();

  const handleDownload = () => {
    if (book) downloadPdf(book.id, book.title);
  };

  if (isLoading) {
    return (
      <AppLayout>
        <div className="flex h-[80vh] items-center justify-center">
          <Loader2 className="h-12 w-12 animate-spin text-primary" />
        </div>
      </AppLayout>
    );
  }

  if (error || !book) {
    return (
      <AppLayout>
        <div className="flex h-[80vh] flex-col items-center justify-center">
          <div className="text-red-400 mb-4 bg-red-400/10 p-4 rounded-xl">Book not found or error loading book.</div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="flex flex-col lg:flex-row min-h-screen">
        
        {/* Sidebar TOC */}
        <aside className="lg:w-72 border-r border-border/50 bg-background/50 backdrop-blur-md lg:sticky lg:top-16 lg:h-[calc(100vh-4rem)] overflow-y-auto">
          <div className="p-6">
            <h3 className="font-bold text-sm uppercase tracking-wider text-slate-500 mb-4">Table of Contents</h3>
            <nav className="space-y-1">
              <a href="#cover" className="block py-2 text-sm text-slate-300 hover:text-primary transition-colors">Cover</a>
              {book.introduction && <a href="#intro" className="block py-2 text-sm text-slate-300 hover:text-primary transition-colors">Introduction</a>}
              {book.chapters.map(ch => (
                <a key={ch.id} href={`#chapter-${ch.id}`} className="block py-2 text-sm text-slate-300 hover:text-primary transition-colors truncate">
                  {ch.chapterNumber}. {ch.title}
                </a>
              ))}
              {book.conclusion && <a href="#conclusion" className="block py-2 text-sm text-slate-300 hover:text-primary transition-colors">Conclusion</a>}
            </nav>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 px-4 py-12 sm:px-10 lg:px-16 max-w-4xl mx-auto w-full">
          
          {/* Top Actions */}
          <div className="flex justify-end mb-12 sticky top-20 z-10">
            <button
              onClick={handleDownload}
              disabled={isDownloading}
              className="flex items-center gap-2 bg-primary text-white px-5 py-2.5 rounded-xl font-medium hover:bg-primary/90 transition-all shadow-lg shadow-primary/20"
            >
              {isDownloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              {isDownloading ? "Generating PDF..." : "Download PDF"}
            </button>
          </div>

          {/* Cover & Meta */}
          <div id="cover" className="mb-24 text-center border-b border-border/50 pb-16">
            <div className="inline-flex items-center justify-center p-4 bg-primary/10 rounded-2xl mb-8">
              <BookOpen className="w-12 h-12 text-primary" />
            </div>
            <h1 className="text-5xl sm:text-6xl font-serif font-bold text-white mb-6 leading-tight">{book.title}</h1>
            {book.subtitle && <h2 className="text-2xl text-slate-400 font-serif italic mb-8">{book.subtitle}</h2>}
            <p className="text-xl text-slate-300">by <span className="font-semibold text-white">{book.authorName}</span></p>
            
            <div className="flex flex-wrap justify-center gap-3 mt-10">
              <span className="px-3 py-1 bg-slate-800 rounded-full text-sm text-slate-300 border border-slate-700">{book.category}</span>
              <span className="px-3 py-1 bg-slate-800 rounded-full text-sm text-slate-300 border border-slate-700">{book.toneStyle} Tone</span>
              <span className="px-3 py-1 bg-slate-800 rounded-full text-sm text-slate-300 border border-slate-700">{book.pointOfView}</span>
            </div>
          </div>

          {/* Introduction */}
          {book.introduction && (
            <section id="intro" className="mb-20 prose prose-invert prose-lg prose-slate max-w-none">
              <h2 className="font-serif text-3xl font-bold text-white border-b border-border/50 pb-4 mb-8">Introduction</h2>
              <div className="whitespace-pre-wrap font-serif text-slate-300 leading-relaxed text-lg">{book.introduction}</div>
            </section>
          )}

          {/* Chapters */}
          <div className="space-y-24">
            {book.chapters.map(chapter => (
              <ChapterEditor key={chapter.id} bookId={book.id} chapter={chapter} />
            ))}
          </div>

          {/* Conclusion */}
          {book.conclusion && (
            <section id="conclusion" className="mt-24 mb-20 prose prose-invert prose-lg prose-slate max-w-none">
              <h2 className="font-serif text-3xl font-bold text-white border-b border-border/50 pb-4 mb-8">Conclusion</h2>
              <div className="whitespace-pre-wrap font-serif text-slate-300 leading-relaxed text-lg">{book.conclusion}</div>
            </section>
          )}

          {/* Bottom Actions */}
          <div className="mt-20 border-t border-border/50 pt-10 flex justify-center pb-20">
            <button
              onClick={handleDownload}
              disabled={isDownloading}
              className="flex items-center gap-2 bg-white text-slate-900 px-8 py-4 rounded-xl font-bold text-lg hover:bg-slate-200 transition-all shadow-xl"
            >
              {isDownloading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Download className="w-5 h-5" />}
              {isDownloading ? "Generating Document..." : "Download Complete Book"}
            </button>
          </div>

        </main>
      </div>
    </AppLayout>
  );
}

// Separate component for chapter to manage edit state isolatedly
function ChapterEditor({ bookId, chapter }: { bookId: number; chapter: Chapter }) {
  const [isEditing, setIsEditing] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [content, setContent] = useState(chapter.content || "");
  const { mutateAsync: update, isPending } = useUpdateChapter();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const handleSave = async () => {
    try {
      await update({ id: bookId, chapterId: chapter.id, data: { content } });
      queryClient.invalidateQueries({ queryKey: getGetBookQueryKey(bookId) });
      setIsEditing(false);
      toast({ title: "Saved", description: "Chapter content updated." });
    } catch (err) {
      toast({ variant: "destructive", title: "Error", description: "Failed to save chapter." });
    }
  };

  const handleRegenerate = async () => {
    setIsRegenerating(true);
    toast({ title: "Regenerating...", description: `Rewriting Chapter ${chapter.chapterNumber}. This may take a minute.` });
    try {
      const response = await fetch(`/api/books/${bookId}/chapters/${chapter.id}/regenerate`, {
        method: "POST",
      });
      if (!response.ok || !response.body) throw new Error("Failed to start regeneration");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split("\n\n");
        buf = lines.pop() || "";
        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const data = JSON.parse(line.slice(6));
            if (data.type === "chapter_updated") {
              setContent(data.content ?? "");
            }
          }
        }
      }

      queryClient.invalidateQueries({ queryKey: getGetBookQueryKey(bookId) });
      toast({ title: "Done", description: `Chapter ${chapter.chapterNumber} has been rewritten.` });
    } catch (err: any) {
      toast({ variant: "destructive", title: "Regeneration Failed", description: err.message });
    } finally {
      setIsRegenerating(false);
    }
  };

  return (
    <article id={`chapter-${chapter.id}`} className="scroll-mt-24 group relative">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-border/50 pb-4 mb-8">
        <div>
          <span className="text-primary font-bold tracking-wider uppercase text-sm mb-1 block">Chapter {chapter.chapterNumber}</span>
          <h2 className="font-serif text-3xl font-bold text-white">{chapter.title}</h2>
        </div>
        
        {!isEditing && (
          <div className="opacity-0 group-hover:opacity-100 transition-opacity flex gap-2 mt-4 sm:mt-0">
             <button 
              onClick={handleRegenerate}
              disabled={isRegenerating}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-sm font-medium hover:bg-slate-700 hover:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isRegenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
              {isRegenerating ? "Regenerating..." : "Regenerate"}
            </button>
            <button 
              onClick={() => setIsEditing(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/20 text-primary text-sm font-medium hover:bg-primary/30 transition-colors"
            >
              <Edit2 className="w-4 h-4" /> Edit
            </button>
          </div>
        )}
      </div>

      {isEditing ? (
        <div className="space-y-4">
          <textarea
            value={content}
            onChange={e => setContent(e.target.value)}
            className="w-full min-h-[500px] bg-slate-900/50 border border-primary/30 rounded-xl p-6 text-lg font-serif text-slate-200 leading-relaxed focus:outline-none focus:ring-2 focus:ring-primary/50 resize-y"
          />
          <div className="flex justify-end gap-3">
            <button 
              onClick={() => {
                setContent(chapter.content || "");
                setIsEditing(false);
              }}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 transition-colors"
            >
              <X className="w-4 h-4" /> Cancel
            </button>
            <button 
              onClick={handleSave}
              disabled={isPending}
              className="flex items-center gap-2 px-6 py-2 rounded-lg bg-primary text-white font-medium hover:bg-primary/90 transition-colors shadow-lg"
            >
              {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              Save Changes
            </button>
          </div>
        </div>
      ) : (
        <div className="prose prose-invert prose-lg prose-slate max-w-none">
          <div className="whitespace-pre-wrap font-serif text-slate-300 leading-relaxed text-lg">
            {chapter.content || <span className="text-slate-600 italic">No content generated yet.</span>}
          </div>
        </div>
      )}
    </article>
  );
}
