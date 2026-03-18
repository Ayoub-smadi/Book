import { Link } from "wouter";
import { AppLayout } from "@/components/layout/AppLayout";
import { useGetBooks, useDeleteBook } from "@workspace/api-client-react";
import { formatDate } from "@/lib/utils";
import { Book as BookIcon, Plus, Trash2, Clock, FileText, Loader2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { getGetBooksQueryKey } from "@workspace/api-client-react";
import { useToast } from "@/components/ui/use-toast";

export default function MyBooks() {
  const { data: books, isLoading } = useGetBooks();
  const { mutateAsync: deleteBook, isPending: isDeleting } = useDeleteBook();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const handleDelete = async (e: React.MouseEvent, id: number) => {
    e.preventDefault(); // prevent triggering the link
    if (!confirm("Are you sure you want to delete this book?")) return;
    
    try {
      await deleteBook({ id });
      queryClient.invalidateQueries({ queryKey: getGetBooksQueryKey() });
      toast({ title: "Deleted", description: "Book has been removed." });
    } catch (err: any) {
      toast({ variant: "destructive", title: "Error", description: "Failed to delete book." });
    }
  };

  return (
    <AppLayout>
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-10 gap-4">
          <div>
            <h1 className="text-4xl font-serif font-bold text-white mb-2">My Library</h1>
            <p className="text-muted-foreground text-lg">Your AI-generated collection</p>
          </div>
          <Link
            href="/generate"
            className="flex items-center gap-2 bg-primary text-white px-6 py-3 rounded-xl font-semibold hover:bg-primary/90 transition-all shadow-lg shadow-primary/20 hover:shadow-primary/40 hover:-translate-y-0.5"
          >
            <Plus className="w-5 h-5" />
            New Book
          </Link>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="w-10 h-10 animate-spin text-primary" />
          </div>
        ) : books && books.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {books.map((book) => (
              <Link 
                key={book.id} 
                href={`/books/${book.id}`}
                className="group relative flex flex-col justify-between glass-panel p-6 rounded-3xl transition-all hover:border-primary/50 hover:shadow-xl hover:-translate-y-1"
              >
                <button
                  onClick={(e) => handleDelete(e, book.id)}
                  disabled={isDeleting}
                  className="absolute top-4 right-4 p-2 text-slate-500 hover:text-red-400 hover:bg-red-400/10 rounded-full transition-colors z-10"
                  aria-label="Delete book"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
                
                <div>
                  <div className="mb-4 inline-flex items-center rounded-md bg-primary/10 px-2.5 py-1 text-sm font-semibold text-primary">
                    {book.category}
                  </div>
                  <h3 className="text-xl font-serif font-bold text-white mb-1 group-hover:text-primary transition-colors line-clamp-2">
                    {book.title}
                  </h3>
                  <p className="text-slate-400 mb-6 font-medium">by {book.authorName}</p>
                </div>
                
                <div className="border-t border-border/50 pt-4 mt-4 flex items-center justify-between text-sm text-slate-500">
                  <div className="flex items-center gap-1">
                    <FileText className="w-4 h-4" />
                    {book.numberOfChapters} Ch.
                  </div>
                  <div className="flex items-center gap-1">
                    <Clock className="w-4 h-4" />
                    {formatDate(book.createdAt)}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-32 glass-panel rounded-3xl border-dashed">
            <div className="p-4 bg-slate-800/50 rounded-2xl mb-4">
              <BookIcon className="w-12 h-12 text-slate-400" />
            </div>
            <h3 className="text-2xl font-serif font-bold text-white mb-2">No books yet</h3>
            <p className="text-slate-400 mb-8 max-w-sm text-center">
              Your library is empty. Generate your first AI-written book to see it here.
            </p>
            <Link
              href="/generate"
              className="flex items-center gap-2 bg-slate-800 text-white px-6 py-3 rounded-xl font-semibold hover:bg-slate-700 transition-colors"
            >
              <Plus className="w-5 h-5" />
              Create Book
            </Link>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
