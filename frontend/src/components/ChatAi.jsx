import { useState, useRef, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ArrowUp, RotateCcw } from "lucide-react";
import axiosClient, { errorMessage } from "../utils/axiosClient";
import { Spinner } from "./ui";

const greeting = (title) => ({
  role: "model",
  parts: [{ text: `I'm your tutor for **${title}**. I can see the problem and the code in your editor. Ask for a hint, a review, or a walkthrough of an approach.` }],
});

const suggestions = [
  "Give me a hint, not the answer",
  "Review the code in my editor",
  "What's the time complexity of my approach?",
  "Which edge cases should I test?",
];

function ChatAi({ problem, code, language }) {
  const [messages, setMessages] = useState(() => [greeting(problem.title)]);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);
  const endRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages, pending]);

  const send = async (text) => {
    const content = text.trim();
    if (!content || pending) return;

    // Build the next history *including* the new message and send that,
    // instead of the stale state from before this message was added.
    const next = [...messages, { role: "user", parts: [{ text: content }] }];
    setMessages(next);
    setInput("");
    setError(null);
    setPending(true);

    try {
      const { data } = await axiosClient.post("/ai/chat", {
        messages: next.slice(1), // drop the local greeting
        title: problem.title,
        description: problem.description,
        testCases: problem.visibleTestCases,
        startCode: problem.startCode,
        code,
        language,
      });
      setMessages((prev) => [...prev, { role: "model", parts: [{ text: data.message }] }]);
    } catch (e) {
      // Roll back so the user can retry without a dangling question
      setMessages((prev) => prev.slice(0, -1));
      setInput(content);
      setError(errorMessage(e, "The tutor didn't respond."));
    } finally {
      setPending(false);
      inputRef.current?.focus();
    }
  };

  const onKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send(input);
    }
  };

  return (
    <div className="h-full flex flex-col">
      <div className="flex-1 min-h-0 overflow-y-auto px-5 py-6 space-y-5">
        {messages.map((m, i) =>
          m.role === "user" ? (
            <div key={i} className="flex justify-end">
              <div className="max-w-[85%] rounded-2xl rounded-br-md bg-accent/8 border border-accent/20 px-3.5 py-2 text-sm whitespace-pre-wrap">
                {m.parts[0].text}
              </div>
            </div>
          ) : (
            <div key={i} className="flex gap-3">
              <span className="mt-0.5 size-6 shrink-0 grid place-items-center rounded-md bg-raised border border-line text-[11px] font-semibold text-accent">14</span>
              <div className="md min-w-0 flex-1 text-fg/90">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.parts[0].text}</ReactMarkdown>
              </div>
            </div>
          )
        )}

        {pending && (
          <div className="flex gap-3 items-center text-muted text-sm">
            <span className="size-6 grid place-items-center"><Spinner className="text-accent" /></span>
            Thinking it through
          </div>
        )}

        {messages.length === 1 && !pending && (
          <div className="flex flex-wrap gap-2 pl-9">
            {suggestions.map((s) => (
              <button key={s} onClick={() => send(s)}
                className="rounded-full border border-line px-3 h-8 text-[13px] text-muted hover:text-fg hover:border-line-strong transition-colors">
                {s}
              </button>
            ))}
          </div>
        )}
        <div ref={endRef} />
      </div>

      <div className="border-t border-line p-3">
        {error && <p className="text-hard text-xs mb-2 px-1" role="alert">{error}</p>}
        <form onSubmit={(e) => { e.preventDefault(); send(input); }}
          className="flex items-end gap-2 rounded-xl border border-line bg-panel px-3 py-2 focus-within:border-accent transition-colors">
          <textarea ref={inputRef} rows={1} value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={onKeyDown}
            placeholder="Ask about this problem" aria-label="Message the tutor"
            className="flex-1 resize-none bg-transparent text-sm outline-none max-h-32 py-1 placeholder:text-faint"
            style={{ fieldSizing: "content" }} />
          {messages.length > 1 && (
            <button type="button" className="btn btn-ghost btn-sm px-2" title="Start over"
              onClick={() => { setMessages([greeting(problem.title)]); setError(null); }}>
              <RotateCcw size={14} />
            </button>
          )}
          <button type="submit" disabled={!input.trim() || pending} aria-label="Send"
            className="grid place-items-center size-8 rounded-lg bg-accent text-accent-ink disabled:opacity-40">
            <ArrowUp size={16} />
          </button>
        </form>
      </div>
    </div>
  );
}

export default ChatAi;
