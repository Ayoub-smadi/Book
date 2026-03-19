import { useState, FormEvent } from "react";
import { useLocation } from "wouter";
import { AppLayout } from "@/components/layout/AppLayout";
import { useCreateBook } from "@workspace/api-client-react";
import { useBookGeneration } from "@/hooks/use-book-generation";
import { calculateEstimatedTime, cn } from "@/lib/utils";
import { Loader2, BookOpen, ChevronRight, Settings, Users } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useToast } from "@/components/ui/use-toast";

const CATEGORIES = ["Fiction", "Business", "Self Development", "Romance", "Mystery", "Sci-Fi", "Non-Fiction", "Biography", "Health & Wellness", "History"];
const TONES = ["Engaging", "Emotional", "Professional", "Humorous", "Inspirational", "Academic"];
const POVS = ["First Person", "Third Person"];

export default function GenerateBook() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { mutateAsync: createBook, isPending: isCreating } = useCreateBook();
  const { generate, status: genStatus, progress, error: genError } = useBookGeneration();

  const [formData, setFormData] = useState({
    title: "",
    subtitle: "",
    authorName: "",
    category: "Fiction",
    targetAudience: "General Adults",
    toneStyle: "Engaging",
    pointOfView: "Third Person",
    numberOfChapters: 10,
    wordsPerChapter: 5500,
  });

  const isGenerating = genStatus === "generating";

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: name === "numberOfChapters" || name === "wordsPerChapter" ? Number(value) : value
    }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isGenerating) return;

    try {
      // 1. Create Book Record
      const book = await createBook({ data: formData });
      
      // 2. Start Generation Process
      try {
        await generate(book.id);
        toast({ title: "Success", description: "Book generation complete!" });
        setLocation(`/books/${book.id}`);
      } catch (genErr) {
        toast({ variant: "destructive", title: "Generation Error", description: "Failed to generate content, but the book record was saved." });
        setLocation(`/books`); // Go to books list to retry later
      }
    } catch (err: any) {
      toast({ variant: "destructive", title: "Failed to create book", description: err.message });
    }
  };

  const estimatedWords = formData.numberOfChapters * formData.wordsPerChapter;

  return (
    <AppLayout>
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        
        <AnimatePresence mode="wait">
          {!isGenerating ? (
            <motion.div
              key="form"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.3 }}
            >
              <div className="mb-10">
                <h1 className="text-4xl font-serif font-bold text-white mb-3">Create New Book</h1>
                <p className="text-muted-foreground text-lg">Define your parameters, and let AI craft your masterpiece.</p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-12">
                {/* Core Details */}
                <section className="glass-panel p-8 rounded-3xl">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="p-2 bg-primary/20 rounded-lg"><BookOpen className="text-primary w-5 h-5" /></div>
                    <h2 className="text-2xl font-serif font-semibold">Core Details</h2>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="col-span-1 md:col-span-2 space-y-2">
                      <label className="text-sm font-medium text-slate-300">Book Title *</label>
                      <input 
                        required
                        type="text" 
                        name="title"
                        value={formData.title}
                        onChange={handleChange}
                        className="w-full bg-slate-950/50 border border-border rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                        placeholder="e.g. The Silent Observer"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-slate-300">Subtitle (Optional)</label>
                      <input 
                        type="text" 
                        name="subtitle"
                        value={formData.subtitle}
                        onChange={handleChange}
                        className="w-full bg-slate-950/50 border border-border rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                        placeholder="e.g. A journey through the mind"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-slate-300">Author Name *</label>
                      <input 
                        required
                        type="text" 
                        name="authorName"
                        value={formData.authorName}
                        onChange={handleChange}
                        className="w-full bg-slate-950/50 border border-border rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                        placeholder="Your pen name"
                      />
                    </div>
                  </div>
                </section>

                {/* Target & Tone */}
                <section className="glass-panel p-8 rounded-3xl">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="p-2 bg-primary/20 rounded-lg"><Users className="text-primary w-5 h-5" /></div>
                    <h2 className="text-2xl font-serif font-semibold">Target & Style</h2>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-slate-300">Category</label>
                      <select 
                        name="category"
                        value={formData.category}
                        onChange={handleChange}
                        className="w-full bg-slate-950/50 border border-border rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-primary/50 appearance-none transition-all"
                      >
                        {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-slate-300">Target Audience</label>
                      <input 
                        required
                        type="text" 
                        name="targetAudience"
                        value={formData.targetAudience}
                        onChange={handleChange}
                        className="w-full bg-slate-950/50 border border-border rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                        placeholder="e.g. Young Adults, Entrepreneurs"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-slate-300">Tone & Style</label>
                      <select 
                        name="toneStyle"
                        value={formData.toneStyle}
                        onChange={handleChange}
                        className="w-full bg-slate-950/50 border border-border rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-primary/50 appearance-none transition-all"
                      >
                        {TONES.map(t => <option key={t} value={t}>{t}</option>)}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-slate-300">Point of View</label>
                      <select 
                        name="pointOfView"
                        value={formData.pointOfView}
                        onChange={handleChange}
                        className="w-full bg-slate-950/50 border border-border rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-primary/50 appearance-none transition-all"
                      >
                        {POVS.map(p => <option key={p} value={p}>{p}</option>)}
                      </select>
                    </div>
                  </div>
                </section>

                {/* Structure */}
                <section className="glass-panel p-8 rounded-3xl">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="p-2 bg-primary/20 rounded-lg"><Settings className="text-primary w-5 h-5" /></div>
                    <h2 className="text-2xl font-serif font-semibold">Structure & Length</h2>
                  </div>
                  
                  <div className="space-y-10">
                    <div className="space-y-4">
                      <div className="flex justify-between items-center">
                        <label className="text-sm font-medium text-slate-300">Number of Chapters</label>
                        <span className="text-xl font-bold text-primary">{formData.numberOfChapters}</span>
                      </div>
                      <input 
                        type="range" 
                        name="numberOfChapters"
                        min="3" max="20" step="1"
                        value={formData.numberOfChapters}
                        onChange={handleChange}
                        className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-primary"
                      />
                    </div>
                    
                    <div className="space-y-4">
                      <div className="flex justify-between items-center">
                        <label className="text-sm font-medium text-slate-300">Words per Chapter</label>
                        <span className="text-xl font-bold text-primary">~{formData.wordsPerChapter.toLocaleString()}</span>
                      </div>
                      <input 
                        type="range" 
                        name="wordsPerChapter"
                        min="3000" max="7000" step="500"
                        value={formData.wordsPerChapter}
                        onChange={handleChange}
                        className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-primary"
                      />
                      <div className="flex justify-between text-xs text-slate-500 mt-1">
                        <span>3,000</span><span>4,500</span><span>6,000</span><span>7,000</span>
                      </div>
                    </div>

                    <div className="p-5 bg-primary/5 border border-primary/20 rounded-2xl flex justify-between items-center">
                      <div>
                        <p className="text-sm text-slate-400">Total Estimated Length</p>
                        <p className="text-2xl font-bold text-white">~{estimatedWords.toLocaleString()} <span className="text-sm text-slate-400 font-normal">words</span></p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-slate-400">Estimated Pages (PDF)</p>
                        <p className="text-lg font-medium text-primary">~{Math.ceil(estimatedWords / 280)} pages</p>
                      </div>
                    </div>
                  </div>
                </section>

                <div className="flex justify-end pt-6 border-t border-border/50">
                  <button
                    type="submit"
                    disabled={isCreating}
                    className="flex items-center gap-2 bg-gradient-to-r from-primary to-purple-600 text-white px-8 py-4 rounded-xl font-bold text-lg hover:shadow-xl hover:shadow-primary/30 hover:-translate-y-1 transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                  >
                    {isCreating ? <Loader2 className="w-6 h-6 animate-spin" /> : <BookOpen className="w-6 h-6" />}
                    {isCreating ? "Initializing..." : "Generate Full Book"}
                    {!isCreating && <ChevronRight className="w-5 h-5 ml-1" />}
                  </button>
                </div>
              </form>
            </motion.div>
          ) : (
            <motion.div
              key="generating"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex flex-col items-center justify-center min-h-[60vh] text-center"
            >
              <div className="relative w-32 h-32 mb-12">
                <div className="absolute inset-0 border-4 border-primary/20 rounded-full"></div>
                <div className="absolute inset-0 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
                <BookOpen className="absolute inset-0 m-auto w-12 h-12 text-primary animate-pulse" />
              </div>
              
              <h2 className="text-4xl font-serif font-bold text-white mb-4">
                Writing your masterpiece
              </h2>
              
              <div className="glass-panel p-6 rounded-2xl w-full max-w-lg mt-8 relative overflow-hidden">
                <div className="absolute top-0 left-0 h-1 bg-primary animate-pulse" style={{ width: '100%' }}></div>
                <p className="text-primary font-medium text-sm mb-1 uppercase tracking-wider">{progress.step || "Preparing AI Models"}</p>
                <p className="text-xl text-slate-200">{progress.message || "Establishing connection..."}</p>
              </div>

              {genError && (
                <div className="mt-8 p-4 bg-red-500/10 border border-red-500/30 text-red-400 rounded-xl">
                  {genError}
                </div>
              )}
              
              <p className="mt-12 text-sm text-slate-500">
                Please don't close this page. This process takes a few minutes depending on length.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </AppLayout>
  );
}
