import { useState, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getGetBookQueryKey, getGetBooksQueryKey } from "@workspace/api-client-react";

export type GenerationStatus = "idle" | "generating" | "complete" | "error";

interface ProgressEvent {
  step: string;
  message: string;
}

export function useBookGeneration() {
  const [status, setStatus] = useState<GenerationStatus>("idle");
  const [progress, setProgress] = useState<ProgressEvent>({ step: "", message: "" });
  const [error, setError] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const generate = useCallback(async (bookId: number) => {
    setStatus("generating");
    setProgress({ step: "Starting...", message: "Initializing AI models" });
    setError(null);

    try {
      const response = await fetch(`/api/books/${bookId}/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });

      if (!response.ok) {
        throw new Error(`Failed to start generation: ${response.statusText}`);
      }

      if (!response.body) {
        throw new Error("No response body from generation endpoint");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));
              
              if (data.type === "progress") {
                setProgress({ step: data.step, message: data.message });
              } else if (data.type === "complete") {
                setStatus("complete");
                // Invalidate relevant queries when complete
                queryClient.invalidateQueries({ queryKey: getGetBookQueryKey(bookId) });
                queryClient.invalidateQueries({ queryKey: getGetBooksQueryKey() });
                return;
              } else if (data.type === "error") {
                throw new Error(data.message || "Generation error occurred");
              }
            } catch (e) {
              console.warn("Error parsing SSE data", e);
            }
          }
        }
      }
      
      // Fallback completion if stream ends without complete event
      setStatus("complete");
      queryClient.invalidateQueries({ queryKey: getGetBookQueryKey(bookId) });
      
    } catch (err: any) {
      console.error("Generation failed", err);
      setStatus("error");
      setError(err.message || "An unknown error occurred during generation");
    }
  }, [queryClient]);

  return { generate, status, progress, error, reset: () => setStatus("idle") };
}
