"use client";

import { useEffect, useRef, useState } from "react";

type TextPart = { type: "text"; text: string };
type ImagePart = {
  type: "image";
  source: { type: "base64"; media_type: string; data: string };
};
type MessageContent = string | Array<TextPart | ImagePart>;
type Message = { role: "user" | "assistant"; content: MessageContent };

const BUSINESS_NAME = "Quiet Works Woodworking";

const GREETING =
  `Hi — I'm helping ${BUSINESS_NAME} with quotes for custom pieces. ` +
  `What are you thinking about having built? Feel free to share a reference photo if you have one.`;

const MAX_IMAGES = 3;
const MAX_INPUT_BYTES = 15 * 1024 * 1024;
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [pendingImages, setPendingImages] = useState<ImagePart[]>([]);
  const [loading, setLoading] = useState(false);
  const [complete, setComplete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    if (!loading && !complete) inputRef.current?.focus();
  }, [loading, complete]);

  async function send() {
    const text = input.trim();
    if ((!text && pendingImages.length === 0) || loading || complete) return;

    const content: MessageContent =
      pendingImages.length === 0
        ? text
        : text
          ? [...pendingImages, { type: "text", text }]
          : pendingImages;

    const next: Message[] = [...messages, { role: "user", content }];
    setMessages(next);
    setInput("");
    setPendingImages([]);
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

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setError(null);

    const slots = MAX_IMAGES - pendingImages.length;
    if (slots <= 0) {
      setError(`You can attach up to ${MAX_IMAGES} photos at a time.`);
      return;
    }

    const incoming = Array.from(files).slice(0, slots);
    const converted: ImagePart[] = [];

    for (const file of incoming) {
      if (!ACCEPTED_TYPES.includes(file.type)) {
        setError("Photos must be JPG, PNG, WebP, or GIF.");
        continue;
      }
      if (file.size > MAX_INPUT_BYTES) {
        setError("Each photo must be 15 MB or smaller.");
        continue;
      }
      try {
        const part = await fileToResizedImagePart(file);
        converted.push(part);
      } catch {
        setError("Couldn't read that photo — try a different one.");
      }
    }

    if (converted.length > 0) {
      setPendingImages((prev) => [...prev, ...converted]);
    }

    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function removeImage(idx: number) {
    setPendingImages((prev) => prev.filter((_, i) => i !== idx));
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  }

  const canSend =
    !loading && !complete && (input.trim() !== "" || pendingImages.length > 0);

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
              <MessageBody content={m.content} />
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
          {pendingImages.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-2">
              {pendingImages.map((img, i) => (
                <div key={i} className="relative">
                  <img
                    src={`data:${img.source.media_type};base64,${img.source.data}`}
                    alt=""
                    className="h-14 w-14 rounded-lg border border-stone-300 object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => removeImage(i)}
                    className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-stone-900 text-xs leading-none text-white shadow hover:bg-stone-700"
                    aria-label="Remove photo"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-end gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              hidden
              onChange={(e) => handleFiles(e.target.files)}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={
                loading || complete || pendingImages.length >= MAX_IMAGES
              }
              className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg border border-stone-300 bg-white text-stone-600 hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="Attach a photo"
              title="Attach a photo"
            >
              <PaperclipIcon />
            </button>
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
              disabled={!canSend}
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

function MessageBody({ content }: { content: MessageContent }) {
  if (typeof content === "string") return <>{content}</>;
  return (
    <div className="space-y-2">
      {content.map((part, i) => {
        if (part.type === "text") return <div key={i}>{part.text}</div>;
        return (
          <img
            key={i}
            src={`data:${part.source.media_type};base64,${part.source.data}`}
            alt="Reference photo"
            className="max-h-64 rounded-lg"
          />
        );
      })}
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

function PaperclipIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 17.98 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" />
    </svg>
  );
}

async function fileToResizedImagePart(file: File): Promise<ImagePart> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("decode failed"));
      el.src = url;
    });

    const MAX_DIM = 1600;
    let { width, height } = img;
    if (width > MAX_DIM || height > MAX_DIM) {
      const scale = Math.min(MAX_DIM / width, MAX_DIM / height);
      width = Math.round(width * scale);
      height = Math.round(height * scale);
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas not supported");
    ctx.drawImage(img, 0, 0, width, height);

    const outputType = file.type === "image/png" ? "image/png" : "image/jpeg";
    const dataUrl = canvas.toDataURL(outputType, 0.85);
    const base64 = dataUrl.split(",")[1];
    if (!base64) throw new Error("encode failed");

    return {
      type: "image",
      source: { type: "base64", media_type: outputType, data: base64 },
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}
