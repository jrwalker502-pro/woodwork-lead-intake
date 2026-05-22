"use client";

import { useEffect, useRef, useState } from "react";

type Message = { role: "user" | "assistant"; content: string };

const BUSINESS_NAME = "Quiet Works Woodworking";

const GREETING =
  `Hi — I'm helping ${BUSINESS_NAME} with quotes for custom pieces. ` +
  `What are you thinking about having built?`;

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [complete, setComplete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    if (!loading && !complete) inputRef.current?.focus();
  }, [loading, complete]);

  async function send() {
    const text = input.trim();
    if (!text || loading || complete) return;

    const next: Message[] = [...messages, { role: "user", content: text }];
    setMessages(next);
    setInput("");
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages: next }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Request failed");

      setMessages([...next, { role: "assistant", content: data.message }]);
      if (data.complete) setComplete(true);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Something went wrong. Try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center bg-stone-100 px-4 py-6 sm:py-12">
      <div className="flex w-full max-w-2xl flex-1 flex-col overflow-hidden rounded-2xl border border-stone-300 bg-white shadow-sm">
        <header className="border-b border-stone-200 bg-stone-50 px-5 py-4">
          <h1 className="text-lg font-semibold text-stone-900">
            {BUSINESS_NAME}
          </h1>
          <p className="text-sm text-stone-600">Custom furniture and millwork · Roswell, GA</p>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-6">
          <Bubble role="assistant">{GREETING}</Bubble>

          {messages.map((m, i) => (
            <Bubble key={i} role={m.role}>
              {m.content}
            </Bubble>
          ))}

          {loading && (
            <Bubble role="assistant">
              <span className="inline-flex gap-1">
                <Dot delay="0ms" />
                <Dot delay="150ms" />
                <Dot delay="300ms" />
              </span>
            </Bubble>
          )}

          {error && (
            <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          {complete && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              Your request has been sent. We'll be in touch within 1–2 business days.
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        <div className="border-t border-stone-200 bg-stone-50 px-3 py-3 sm:px-5 sm:py-4">
          <div className="flex items-end gap-2">
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              disabled={loading || complete}
              rows={1}
              placeholder={
                complete
                  ? "Conversation finished — thanks!"
                  : "Type your message..."
              }
              className="flex-1 resize-none rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-stone-500 focus:outline-none disabled:bg-stone-100"
            />
            <button
              type="button"
              onClick={send}
              disabled={loading || complete || !input.trim()}
              className="rounded-lg bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Send
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}

function Bubble({
  role,
  children,
}: {
  role: "user" | "assistant";
  children: React.ReactNode;
}) {
  const isUser = role === "user";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2 text-sm ${
          isUser
            ? "rounded-br-sm bg-stone-900 text-white"
            : "rounded-bl-sm bg-stone-100 text-stone-900"
        }`}
      >
        {children}
      </div>
    </div>
  );
}

function Dot({ delay }: { delay: string }) {
  return (
    <span
      className="inline-block h-2 w-2 animate-bounce rounded-full bg-stone-400"
      style={{ animationDelay: delay }}
    />
  );
}
