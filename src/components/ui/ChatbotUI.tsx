"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Sparkles, Bot, Loader2, RotateCcw, SendHorizontal } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { useSession } from "next-auth/react";
import { PageHeader, Panel } from "@/components/layout/Page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const prompts = [
  "Track my monthly expenses",
  "Set a budget for my food & transport",
  "How to save more with my income",
  "Smart ways to invest with little money",
  "Why is my savings goal not progressing?",
  "How much emergency fund do I need?",
];

type Message = { role: "user" | "assistant"; text: string };

// How many earlier messages go with each question, so follow-ups make sense.
const CONTEXT_MESSAGES = 6;

// Gemini answers in Markdown: render headings, lists and bold text properly.
const markdownClasses =
  "space-y-2 overflow-x-auto text-sm leading-relaxed text-foreground/90 [&_h1]:text-lg [&_h1]:font-semibold [&_h2]:text-base [&_h2]:font-semibold [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_strong]:text-foreground [&_table]:w-full [&_td]:border [&_td]:px-2 [&_th]:border [&_th]:px-2";

export default function FinanceAssistant() {
  const { data: session } = useSession();
  // The conversation is kept for this browser tab only, per user, so going to
  // another page and back doesn't lose it.
  const storageKey = session?.user?._id ? `pennywise-chat-${session.user._id}` : null;

  const [messages, setMessages] = useState<Message[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [restored, setRestored] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Load the saved conversation once we know who is signed in.
  useEffect(() => {
    if (!storageKey || restored) return;
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) || "[]");
      if (Array.isArray(saved)) {
        const valid: Message[] = saved.filter(
          (m: any) => (m?.role === "user" || m?.role === "assistant") && typeof m?.text === "string"
        );
        // A question saved without its answer (the page was left while waiting) is dropped.
        while (valid.length > 0 && valid[valid.length - 1].role === "user") valid.pop();
        setMessages(valid);
      }
    } catch {
      // A broken saved value just starts a new conversation.
    }
    setRestored(true);
  }, [storageKey, restored]);

  // Save it after every change.
  useEffect(() => {
    if (!storageKey || !restored) return;
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(messages));
    } catch {
      // Storage full or blocked: the chat still works, it just won't be kept.
    }
  }, [messages, storageKey, restored]);

  // Keep the newest message in view.
  useEffect(() => {
    if (messages.length > 0 || loading) {
      endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [messages, loading]);

  const askBot = async (question: string) => {
    const text = question.trim();
    if (!text || loading) return;
    const history = messages.slice(-CONTEXT_MESSAGES);
    setMessages((prev) => [...prev, { role: "user", text }]);
    setQuery("");
    setError("");
    setLoading(true);

    let failure = "";
    try {
      const res = await fetch("/api/chatbot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: text, history }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        failure = "Your session has expired. Please sign in again.";
      } else if (!res.ok || !data.answer) {
        failure = data.error || "Sorry, I couldn't get an answer. Please try again.";
      } else {
        setMessages((prev) => [...prev, { role: "assistant", text: data.answer }]);
      }
    } catch {
      failure = "Network error. Check your connection and try again.";
    }

    if (failure) {
      // Take the unanswered question back out and put it in the box, ready to resend.
      setMessages((prev) => prev.slice(0, -1));
      setQuery(text);
      setError(failure);
    }
    setLoading(false);
    inputRef.current?.focus();
  };

  const newChat = () => {
    setMessages([]);
    setError("");
    setQuery("");
    inputRef.current?.focus();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    askBot(query);
  };

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
      <PageHeader
        title={
          <span className="flex items-center gap-2">
            <Bot className="h-7 w-7 text-primary" />
            AI Chatbot
          </span>
        }
        description="Ask anything about budgeting, saving or investing. Follow-up questions are fine."
        actions={
          messages.length > 0 && (
            <Button variant="outline" size="sm" onClick={newChat} disabled={loading}>
              <RotateCcw className="mr-2 h-4 w-4" />
              New chat
            </Button>
          )
        }
      />

      <Panel>
        {messages.length === 0 && !loading ? (
          <>
            <p className="mb-3 text-sm font-medium text-muted-foreground">Try one of these</p>
            <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {prompts.map((item) => (
                <button
                  key={item}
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
          </>
        ) : (
          <div className="mb-6 space-y-4" aria-live="polite">
            {messages.map((m, i) =>
              m.role === "user" ? (
                <div key={i} className="flex justify-end">
                  <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-sm bg-primary px-4 py-2 text-sm text-primary-foreground">
                    {m.text}
                  </p>
                </div>
              ) : (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25 }}
                  className="flex gap-3"
                >
                  <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
                    <Bot className="h-4 w-4" />
                  </span>
                  <div className={`min-w-0 max-w-[85%] rounded-2xl rounded-tl-sm border bg-background/40 px-4 py-3 ${markdownClasses}`}>
                    <ReactMarkdown>{m.text}</ReactMarkdown>
                  </div>
                </motion.div>
              )
            )}
            {loading && (
              <div className="flex items-center gap-3 text-sm text-muted-foreground" role="status">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/15 text-primary">
                  <Loader2 className="h-4 w-4 animate-spin" />
                </span>
                Thinking...
              </div>
            )}
            <div ref={endRef} />
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-400" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <label htmlFor="chat-question" className="sr-only">
            Your question
          </label>
          <Input
            id="chat-question"
            ref={inputRef}
            maxLength={1000}
            className="min-w-0 flex-1"
            placeholder={messages.length > 0 ? "Ask a follow-up question..." : "Enter your financial question..."}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <Button type="submit" disabled={loading || !query.trim()} aria-label="Ask">
            <SendHorizontal className="h-4 w-4 sm:mr-2" />
            <span className="hidden sm:inline">Ask</span>
          </Button>
        </form>
      </Panel>

      <p className="mt-4 text-center text-xs text-muted-foreground">
        Content is generated by AI and is for reference only.
      </p>
    </motion.div>
  );
}
