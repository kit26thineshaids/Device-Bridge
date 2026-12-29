"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Bot, Send, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/Button";

interface ChatTurn {
  role: "user" | "assistant";
  text: string;
  suggestedLaptopIds?: string[];
}

export function StudentChatbot() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatTurn[]>([
    {
      role: "assistant",
      text: "Hi! I am the Device Bridge AI Assistant. Ask me about available laptops, lending rules, E2EE handover security, or safety policies.",
    },
  ]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;

    setMessages((prev) => [...prev, { role: "user", text: trimmed }]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed }),
      });
      const data = (await res.json()) as {
        reply?: string;
        error?: string;
        suggestedLaptopIds?: string[];
      };

      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            text: data.error ?? "Your message could not be processed.",
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            text: data.reply ?? "How else can I help?",
            suggestedLaptopIds: data.suggestedLaptopIds,
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", text: "Network error reaching the AI assistant." },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-4 right-4 z-40 sm:bottom-5 sm:right-5">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.95 }}
            className="mb-3 flex h-[min(440px,68dvh)] w-[calc(100vw-2rem)] max-w-[380px] flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl"
          >
            <div className="flex items-center justify-between gradient-brand px-4 py-3 text-white">
              <div className="flex items-center gap-2">
                <Bot className="h-5 w-5" />
                <div>
                  <p className="text-sm font-semibold">Bridge AI Assistant</p>
                  <p className="text-[11px] text-white/80">
                    Grounded in catalog &amp; safety policy
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close chatbot"
                className="rounded-lg p-1 hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-3.5 text-sm">
              {messages.map((m, i) => (
                <div
                  key={i}
                  className={`flex flex-col ${
                    m.role === "user" ? "items-end" : "items-start"
                  }`}
                >
                  <div
                    className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      m.role === "user"
                        ? "bg-brand-600 text-white"
                        : "bg-surface-elevated text-foreground"
                    }`}
                  >
                    {m.text}
                  </div>
                  {m.suggestedLaptopIds && m.suggestedLaptopIds.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {m.suggestedLaptopIds.map((id) => (
                        <Link
                          key={id}
                          href={`/marketplace/${id}`}
                          className="rounded-full bg-accent-100 px-2.5 py-0.5 text-[11px] font-medium text-accent-800 hover:underline dark:bg-accent-950 dark:text-accent-300"
                        >
                          View matched laptop →
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              {loading && (
                <p className="text-xs text-muted">Thinking...</p>
              )}
            </div>

            <form
              onSubmit={send}
              className="flex items-center gap-2 border-t border-slate-200 p-2.5 dark:border-slate-800"
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about laptops or rules..."
                className="h-9 flex-1 rounded-xl border border-slate-300 bg-background px-3 text-xs text-foreground focus:border-brand-500 focus:outline-none dark:border-slate-700"
              />
              <Button size="sm" type="submit" disabled={loading || !input.trim()}>
                <Send className="h-3.5 w-3.5" />
              </Button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      <Button
        onClick={() => setOpen((p) => !p)}
        variant="purple"
        size="lg"
        className="rounded-full shadow-glow"
        leftIcon={<Sparkles className="h-4 w-4" />}
      >
        {open ? "Hide AI Help" : "AI Assistant"}
      </Button>
    </div>
  );
}
