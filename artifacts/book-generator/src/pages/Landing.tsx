import { Link } from "wouter";
import { AppLayout } from "@/components/layout/AppLayout";
import { motion } from "framer-motion";
import { BookOpen, Sparkles, Zap, Download } from "lucide-react";

export default function Landing() {
  const features = [
    {
      title: "Intelligent Structuring",
      description: "Our AI crafts a cohesive narrative arc and chapter outline before writing a single word.",
      icon: Sparkles
    },
    {
      title: "Complete Control",
      description: "Dictate tone, POV, target audience, and length to ensure the book sounds exactly like you.",
      icon: Zap
    },
    {
      title: "One-Click Publishing",
      description: "Download beautifully formatted PDFs ready for Amazon KDP or sharing with your audience.",
      icon: Download
    }
  ];

  return (
    <AppLayout>
      <div className="relative isolate overflow-hidden">
        {/* Background Image */}
        <div className="absolute inset-0 -z-10 h-full w-full">
          <img
            src={`${import.meta.env.BASE_URL}images/hero-bg.png`}
            alt="Hero Background"
            className="h-full w-full object-cover opacity-30"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/80 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-r from-background via-background/50 to-transparent" />
        </div>

        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-24 pb-32 sm:pt-32 sm:pb-40 lg:flex lg:items-center lg:gap-x-10 lg:pt-40 lg:pb-48">
          <div className="mx-auto max-w-2xl lg:mx-0 lg:max-w-3xl lg:flex-shrink-0">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              <div className="mt-10 flex items-center gap-x-4">
                <span className="rounded-full bg-primary/10 px-4 py-1.5 text-sm font-semibold leading-6 text-primary ring-1 ring-inset ring-primary/20">
                  AI Book Generator Pro 2.0
                </span>
              </div>
              <h1 className="mt-8 text-5xl font-serif tracking-tight text-white sm:text-7xl">
                Write Your Masterpiece <span className="text-gradient">in Minutes.</span>
              </h1>
              <p className="mt-6 text-lg leading-8 text-muted-foreground">
                Transform your brilliant idea into a fully-fleshed, 20-chapter book complete with table of contents, introduction, and beautiful formatting. Just provide the topic, and let our advanced AI do the heavy lifting.
              </p>
              <div className="mt-10 flex items-center gap-x-6">
                <Link
                  href="/generate"
                  className="group flex items-center justify-center gap-2 rounded-xl bg-primary px-8 py-4 text-base font-semibold text-white shadow-lg shadow-primary/25 transition-all hover:-translate-y-1 hover:shadow-xl hover:shadow-primary/40 active:translate-y-0"
                >
                  <BookOpen className="h-5 w-5 transition-transform group-hover:scale-110" />
                  Start Writing Now
                </Link>
                <Link
                  href="/books"
                  className="text-base font-semibold leading-6 text-white hover:text-primary transition-colors"
                >
                  View Library <span aria-hidden="true">→</span>
                </Link>
              </div>
            </motion.div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-24 sm:py-32">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-serif font-bold tracking-tight text-white sm:text-4xl">Everything you need to become an author</h2>
          <p className="mt-4 text-lg leading-8 text-muted-foreground">
            A premium end-to-step experience designed specifically for long-form book generation.
          </p>
        </div>
        <div className="mx-auto mt-16 max-w-2xl sm:mt-20 lg:mt-24 lg:max-w-none">
          <dl className="grid max-w-xl grid-cols-1 gap-x-8 gap-y-16 lg:max-w-none lg:grid-cols-3">
            {features.map((feature, idx) => (
              <motion.div 
                key={feature.title} 
                className="flex flex-col glass-panel p-8 rounded-3xl transition-transform hover:-translate-y-2"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: idx * 0.1 }}
              >
                <dt className="flex items-center gap-x-3 text-xl font-serif font-semibold leading-7 text-white">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/20 text-primary">
                    <feature.icon className="h-6 w-6" aria-hidden="true" />
                  </div>
                  {feature.title}
                </dt>
                <dd className="mt-6 flex flex-auto flex-col text-base leading-7 text-muted-foreground">
                  <p className="flex-auto">{feature.description}</p>
                </dd>
              </motion.div>
            ))}
          </dl>
        </div>
      </div>
    </AppLayout>
  );
}
