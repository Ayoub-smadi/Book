import { useState } from "react";

export function usePdfDownload() {
  const [isDownloading, setIsDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const downloadPdf = async (bookId: number, title: string) => {
    setIsDownloading(true);
    setError(null);
    try {
      const response = await fetch(`/api/books/${bookId}/pdf`, {
        method: "GET",
      });

      if (!response.ok) {
        throw new Error("Failed to generate PDF. The document might not be ready.");
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${title.replace(/[^a-z0-9]/gi, '_').toLowerCase() || 'book'}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err.message || "Failed to download PDF");
    } finally {
      setIsDownloading(false);
    }
  };

  return { downloadPdf, isDownloading, error };
}
