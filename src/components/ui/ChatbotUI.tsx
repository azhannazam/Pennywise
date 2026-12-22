"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Sparkles, Bot, Loader2 } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { PageHeader, Panel } from "@/components/layout/Page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const prompts = [
  "Track my monthly expenses",
  "Set a budget for my food & transport",
  "How to save more with my income",
  "Smart ways to invest with little money",
  "Why is my savings goal not progressing?",
  "How much emergency fund do I need?"
];

export default function FinanceAssistant() {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState("");
  const [error, setError] = useState("");

  const askBot = async (question: string) => {
    if (!question.trim() || loading) return;
    setQuery(question);
    setError("");
    setLoading(true);
    setResponse("");

    try {
      // Replace this with your actual backend call
      const res = await fetch("/api/chatbot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question })
      });

      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setError("Your session has expired. Please sign in again.");
      } else if (!res.ok || !data.answer) {
        setError(data.error || "Sorry, I couldn't get an answer. Please try again.");
      } else {
        setResponse(data.answer);
      }
    } catch {
      setError("Network error. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    askBot(query);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
    >
      <PageHeader
        title={
          <span className="flex items-center gap-2">
            <Bot className="h-7 w-7 text-primary" />
            AI Chatbot
          </span>
        }
        description="Ask anything about budgeting, saving or investing."
      />

      <Panel>
        <p className="mb-3 text-sm font-medium text-muted-foreground">Try one of these</p>
        <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {prompts.map((item, i) => (
            <button
              key={i}
              type="button"
              className="flex items-start gap-2 rounded-lg border bg-background/40 p-3 text-left text-sm transition-colors hover:border-primary/60 hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
              disabled={loading}
              onClick={() => askBot(item)}
            >
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              {item}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <label htmlFor="chat-question" className="sr-only">
            Your question
          </label>
          <Input
            id="chat-question"
            maxLength={1000}
            className="flex-1 min-w-0"
            placeholder="Enter your financial question..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <Button type="submit" disabled={loading || !query.trim()}>
            Ask
          </Button>
        </form>

        {loading && (
          <div className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin text-primary" />
            Thinking...
          </div>
        )}

        {!loading && response && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="mt-6 rounded-lg border bg-background/40 p-4"
          >
            <h2 className="mb-2 text-sm font-semibold text-primary">Answer</h2>
            {/* Gemini answers in Markdown: render headings, lists and bold text properly. */}
            <div className="space-y-2 overflow-x-auto text-sm leading-relaxed text-foreground/90 [&_h1]:text-lg [&_h1]:font-semibold [&_h2]:text-base [&_h2]:font-semibold [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_strong]:text-foreground [&_table]:w-full [&_td]:border [&_td]:px-2 [&_th]:border [&_th]:px-2">
              <ReactMarkdown>{response}</ReactMarkdown>
            </div>
          </motion.div>
        )}

        {!loading && error && (
          <div className="mt-6 rounded-lg border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-400" role="alert">
            {error}
          </div>
        )}
      </Panel>

      <p className="mt-4 text-center text-xs text-muted-foreground">
        Content is generated by AI and is for reference only.
      </p>
    </motion.div>
  );
}
