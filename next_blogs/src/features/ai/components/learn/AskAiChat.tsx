"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, Bot, Loader2 } from "lucide-react";
import { askLearnLessonAi } from "@/features/ai/services";
import MarkdownRenderer from "@/shared/components/MarkdownRenderer";

interface ChatMsg {
  id: string;
  role: "user" | "assistant";
  content: string;
}

interface AskAiChatProps {
  lessonId: string;
  lessonTitle: string;
}

export default function AskAiChat({ lessonId, lessonTitle }: AskAiChatProps) {
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMessages([]);
    setInput("");
    setIsSending(false);
  }, [lessonId]);

  useEffect(() => {
    if (messages.length === 0 && !isSending) return;
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    }
  }, [messages, isSending]);

  const handleSend = async () => {
    const trimmed = input.trim();
    if (!trimmed || isSending) return;

    const userMsg: ChatMsg = {
      id: `u_${Date.now()}`,
      role: "user",
      content: trimmed,
    };

    const historyPayload = messages.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsSending(true);

    try {
      const res = await askLearnLessonAi(lessonId, {
        question: trimmed,
        history: historyPayload,
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: "assistant",
          content: res.answer,
        },
      ]);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "Failed to reach AI assistant";
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: "assistant",
          content: `Error: ${errMsg}`,
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="flex flex-col h-full w-full min-w-0">
      <div
        ref={scrollContainerRef}
        className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden p-4 space-y-4"
        data-lenis-prevent
      >
        {/* Lesson AI Tutor Hero Header */}
        <div className="text-center pt-3 pb-2 px-2 space-y-2">
          <div className="w-12 h-12 rounded-full mx-auto bg-gradient-to-br from-indigo-500/20 to-violet-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-500 dark:text-indigo-300 shadow-sm">
            <Bot className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-[var(--foreground)]">
            Lesson AI Tutor
          </h3>
          <p className="text-xs opacity-65 leading-relaxed max-w-[260px] mx-auto">
            Your interactive learning assistant. Ask me anything about{" "}
            <span className="font-semibold opacity-95">{lessonTitle}</span>.
          </p>
        </div>

        {/* Starter welcome bubble if empty */}
        {messages.length === 0 ? (
          <div className="w-full text-left rounded-2xl px-4 py-3 text-xs sm:text-sm leading-relaxed bg-[var(--foreground)]/[0.05] border border-[#5c5d5e] opacity-85">
            Hello! I&apos;m your Lesson AI Tutor. Ask me anything about{" "}
            <span className="font-semibold">{lessonTitle}</span> and I&apos;ll help explain concepts or examples from this lesson.
          </div>
        ) : (
          messages.map((msg) => (
            <div key={msg.id} className="w-full flex min-w-0">
              <div
                className={`rounded-2xl px-4 py-2.5 text-xs sm:text-sm leading-relaxed min-w-0 break-words text-left ${
                  msg.role === "user"
                    ? "ml-auto max-w-[85%] bg-indigo-600 text-white rounded-br-sm"
                    : "mr-auto w-full max-w-full bg-[var(--foreground)]/[0.05] border border-[#5c5d5e] rounded-bl-sm prose prose-sm dark:prose-invert prose-code:before:content-none prose-code:after:content-none overflow-hidden [&_pre]:max-w-full [&_pre]:overflow-x-auto [&_code]:break-words [&_table]:block [&_table]:max-w-full [&_table]:overflow-x-auto"
                }`}
              >
                {msg.role === "user" ? (
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                ) : (
                  <MarkdownRenderer content={msg.content} />
                )}
              </div>
            </div>
          ))
        )}

        {isSending && (
          <div className="w-full flex items-center gap-2 text-xs opacity-70 px-1 text-left">
            <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />
            <span>Thinking...</span>
          </div>
        )}
      </div>

      {/* Floating Pill Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="p-3"
      >
        <div className="flex items-center gap-2 rounded-full border border-[#5c5d5e] bg-[var(--foreground)]/[0.04] pl-4 pr-1.5 py-1.5 focus-within:border-indigo-500 transition-colors">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about this lesson..."
            disabled={isSending}
            className="flex-1 bg-transparent text-xs sm:text-sm focus:outline-none min-w-0"
          />
          <button
            type="submit"
            disabled={!input.trim() || isSending}
            className="px-4 py-1.5 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold disabled:opacity-40 transition flex items-center gap-1 shrink-0"
          >
            <span>Send</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </form>
    </div>
  );
}
