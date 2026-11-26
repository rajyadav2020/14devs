import { useState, useEffect, useRef, useCallback } from "react";
import Editor from "@monaco-editor/react";
import { NavLink, useParams } from "react-router";
import { ChevronLeft, Play, RotateCcw, ChevronUp, ChevronDown, Eye } from "lucide-react";
import axiosClient, { errorMessage } from "../utils/axiosClient";
import SubmissionHistory from "../components/SubmissionHistory";
import ChatAi from "../components/ChatAi";
import BookmarkButton from "../components/BookmarkButton";
import useBookmarks from "../utils/useBookmarks";
import Editorial from "../components/Editorial";
import { DifficultyTag, TagChip, Spinner, Notice, UserMenu, Logo } from "../components/ui";

const LANGS = [
  { id: "javascript", label: "JavaScript", monaco: "javascript" },
  { id: "java", label: "Java", monaco: "java" },
  { id: "cpp", label: "C++", monaco: "cpp" },
];

const labelOf = (id) => LANGS.find((l) => l.id === id)?.label;
const draftKey = (pid, lang) => `14dev:draft:${pid}:${lang}`;
const storage = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage unavailable */ } },
  del: (k) => { try { localStorage.removeItem(k); } catch { /* storage unavailable */ } },
};

const starterFor = (problem, lang) =>
  problem?.startCode?.find((sc) => sc.language?.toLowerCase() === labelOf(lang)?.toLowerCase())?.initialCode ?? "";

function defineTheme(monaco) {
  monaco.editor.defineTheme("14dev", {
    base: "vs",
    inherit: true,
    rules: [
      { token: "keyword", foreground: "4453D6" },
      { token: "string", foreground: "0E8A62" },
      { token: "number", foreground: "A86508" },
      { token: "comment", foreground: "8A93A8", fontStyle: "italic" },
      { token: "type", foreground: "A86508" },
    ],
    colors: {
      "editor.background": "#FFFFFF",
      "editor.lineHighlightBackground": "#F3F5F9",
      "editor.lineHighlightBorder": "#00000000",
      "editorLineNumber.foreground": "#B8C0D0",
      "editorLineNumber.activeForeground": "#566079",
      "editor.selectionBackground": "#4453D628",
      "editorCursor.foreground": "#4453D6",
      "editorIndentGuide.background1": "#EEF1F6",
      "editorWidget.background": "#FFFFFF",
      "editorWidget.border": "#E1E5EE",
    },
  });
}

// Simple drag handle used for both the vertical and horizontal splits
function useDrag(onMove) {
  return useCallback((e) => {
    e.preventDefault();
    const move = (ev) => onMove(ev);
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
    document.body.style.userSelect = "none";
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }, [onMove]);
}

function Tabs({ tabs, active, onChange, className = "" }) {
  return (
    <div role="tablist" className={`flex items-center gap-1 border-b border-line px-2 overflow-x-auto ${className}`}>
      {tabs.map(([id, label]) => (
        <button key={id} role="tab" aria-selected={active === id} className="tab shrink-0" onClick={() => onChange(id)}>
          {label}
        </button>
      ))}
    </div>
  );
}

function Block({ label, children, tone }) {
  return (
    <div>
      <p className="text-xs text-faint mb-1">{label}</p>
      <pre className={`font-mono text-[13px] rounded-lg bg-well border border-line px-3 py-2 whitespace-pre-wrap break-words ${tone || "text-fg"}`}>
        {children === null || children === undefined || children === "" ? <span className="text-faint">(empty)</span> : children}
      </pre>
    </div>
  );
}

const VERDICT = {
  accepted: { title: "Accepted", tone: "text-easy" },
  wrong: { title: "Wrong answer", tone: "text-hard" },
  error: { title: "Error", tone: "text-hard" },
};

function Description({ problem }) {
  return (
    <article className="max-w-[68ch]">
      <h1 className="font-display text-2xl font-bold tracking-tight">{problem.title}</h1>
      <div className="flex items-center gap-3 mt-3">
        <DifficultyTag difficulty={problem.difficulty} />
        <TagChip tag={problem.tags} />
      </div>
      <div className="mt-6 whitespace-pre-wrap leading-relaxed text-fg/90">{problem.description}</div>
      <div className="mt-8 space-y-5">
        {problem.visibleTestCases?.map((ex, i) => (
          <section key={i}>
            <h2 className="font-display font-semibold mb-2">Example {i + 1}</h2>
            <div className="grid sm:grid-cols-2 gap-3">
              <Block label="Input">{ex.input}</Block>
              <Block label="Output">{ex.output}</Block>
            </div>
            {ex.explanation && <p className="text-sm text-muted mt-2.5"><span className="text-fg">Explanation:</span> {ex.explanation}</p>}
          </section>
        ))}
      </div>
    </article>
  );
}

function Solutions({ problem }) {
  const [revealed, setRevealed] = useState(false);
  const [lang, setLang] = useState(0);
  const sols = problem.referenceSolution || [];
  if (!sols.length) return <p className="text-muted">No reference solutions for this problem yet.</p>;
  if (!revealed) {
    return (
      <div className="surface p-6 max-w-md">
        <p className="font-display text-lg font-semibold">Give it a real try first?</p>
        <p className="text-sm text-muted mt-1.5">
          Reading the answer early makes the problem much less useful as practice. The tutor can give you a hint instead.
        </p>
        <button className="btn btn-quiet btn-sm mt-4" onClick={() => setRevealed(true)}><Eye size={14} /> Show solutions</button>
      </div>
    );
  }
  return (
    <div>
      <div className="flex gap-1 mb-3">
        {sols.map((s, i) => (
          <button key={i} onClick={() => setLang(i)}
            className={`btn btn-sm ${i === lang ? "btn-quiet text-fg" : "btn-ghost"}`}>{s.language}</button>
        ))}
      </div>
      <pre className="font-mono text-[13px] leading-6 rounded-lg bg-well border border-line p-4 overflow-x-auto">
        <code>{sols[lang]?.completeCode}</code>
      </pre>
    </div>
  );
}

function RunPanel({ problem, runResult, running }) {
  const [caseIdx, setCaseIdx] = useState(0);
  useEffect(() => setCaseIdx(0), [runResult]);

  if (running) return <div className="p-6 flex items-center gap-2 text-muted"><Spinner className="text-accent" /> Running against the examples</div>;

  const cases = runResult?.testCases?.length ? runResult.testCases : problem.visibleTestCases.map((t) => ({ stdin: t.input, expected_output: t.output }));
  const tc = cases[caseIdx] || {};
  const ran = !!runResult?.testCases;

  return (
    <div className="p-4 space-y-4">
      {runResult?.error && !runResult.testCases && <Notice>{runResult.error}</Notice>}
      {ran && (
        <p className={`font-display text-xl font-bold ${runResult.success ? "text-easy" : "text-hard"}`}>
          {runResult.success ? "All examples pass" : VERDICT[runResult.status]?.title || "Some examples fail"}
          <span className="font-sans text-sm font-normal text-muted ml-3">
            {runResult.testCases.filter((t) => t.status_id === 3).length} of {runResult.testCases.length} passed, {runResult.runtime} s
          </span>
        </p>
      )}
      <div className="flex flex-wrap gap-1.5">
        {cases.map((c, i) => (
          <button key={i} onClick={() => setCaseIdx(i)}
            className={`btn btn-sm ${i === caseIdx ? "btn-quiet text-fg" : "btn-ghost"}`}>
            {ran && <span className={`size-1.5 rounded-full ${c.status_id === 3 ? "bg-easy" : "bg-hard"}`} />}
            Case {i + 1}
          </button>
        ))}
      </div>
      <div className="grid gap-3">
        <Block label="Input">{tc.stdin}</Block>
        <Block label="Expected output">{tc.expected_output}</Block>
        {ran && <Block label="Your output" tone={tc.status_id === 3 ? "text-easy" : "text-hard"}>{tc.stdout}</Block>}
        {ran && tc.error && <Block label={tc.status || "Error"} tone="text-hard">{tc.error}</Block>}
      </div>
      {!ran && <p className="text-xs text-faint">Run your code to check it against these examples.</p>}
    </div>
  );
}

function SubmitPanel({ submitResult, submitting }) {
  if (submitting) return <div className="p-6 flex items-center gap-2 text-muted"><Spinner className="text-accent" /> Judging against hidden tests</div>;
  if (!submitResult) return <p className="p-6 text-muted text-sm">Submit to judge your code against the hidden tests. Accepted submissions mark the problem solved.</p>;
  if (submitResult.requestError) return <div className="p-4"><Notice>{submitResult.requestError}</Notice></div>;

  const v = VERDICT[submitResult.status] || (submitResult.accepted ? VERDICT.accepted : VERDICT.wrong);
  const total = submitResult.totalTestCases || 0;
  const passed = submitResult.passedTestCases || 0;
  return (
    <div className="p-5 space-y-5">
      <div>
        <p className={`font-display text-3xl font-bold tracking-tight ${v.tone}`}>{v.title}</p>
        <p className="text-sm text-muted mt-1">{passed} of {total} hidden tests passed</p>
        <div className="flex gap-1 mt-3 max-w-md" aria-hidden="true">
          {Array.from({ length: total }).map((_, i) => (
            <span key={i} className={`h-1.5 flex-1 rounded-full ${i < passed ? "bg-easy" : "bg-hard/60"}`} />
          ))}
        </div>
      </div>
      <dl className="flex gap-10 text-sm">
        <div><dt className="text-faint text-xs">Runtime</dt><dd className="font-mono">{submitResult.runtime} s</dd></div>
        <div><dt className="text-faint text-xs">Memory</dt><dd className="font-mono">{(submitResult.memory / 1024).toFixed(1)} MB</dd></div>
      </dl>
      {submitResult.error && <Block label="Details" tone="text-hard">{submitResult.error}</Block>}
    </div>
  );
}

const ProblemPage = () => {
  const { problemId } = useParams();
  const [problem, setProblem] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [lang, setLang] = useState(() => storage.get("14dev:lang") || "javascript");
  const [code, setCode] = useState("");
  const [running, setRunning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [runResult, setRunResult] = useState(null);
  const [submitResult, setSubmitResult] = useState(null);
  const [leftTab, setLeftTab] = useState("description");
  const [consoleTab, setConsoleTab] = useState("cases");
  const [consoleOpen, setConsoleOpen] = useState(true);
  const [historyKey, setHistoryKey] = useState(0);
  const [leftWidth, setLeftWidth] = useState(44);
  const [consoleHeight, setConsoleHeight] = useState(38);
  const splitRef = useRef(null);
  const rightRef = useRef(null);
  const actions = useRef({});
  const { saved, toggle: toggleSaved } = useBookmarks();

  useEffect(() => {
    let cancelled = false;
    setProblem(null);
    setLoadError(null);
    setRunResult(null);
    setSubmitResult(null);
    axiosClient.get(`/problem/problemById/${problemId}`)
      .then(({ data }) => { if (!cancelled) setProblem(data); })
      .catch((e) => { if (!cancelled) setLoadError(errorMessage(e, "Couldn't load this problem.")); });
    return () => { cancelled = true; };
  }, [problemId]);

  // Load the saved draft for this problem + language, or the starter code
  useEffect(() => {
    if (!problem) return;
    setCode(storage.get(draftKey(problemId, lang)) ?? starterFor(problem, lang));
    storage.set("14dev:lang", lang);
  }, [problem, lang, problemId]);

  const onCodeChange = (value = "") => {
    setCode(value);
    storage.set(draftKey(problemId, lang), value);
  };

  const resetCode = () => {
    if (!window.confirm("Replace your code with the starter code?")) return;
    storage.del(draftKey(problemId, lang));
    setCode(starterFor(problem, lang));
  };

  const busy = running || submitting;

  const handleRun = async () => {
    if (busy || !code.trim()) return;
    setRunning(true);
    setConsoleOpen(true);
    setConsoleTab("cases");
    try {
      const { data } = await axiosClient.post(`/submission/run/${problemId}`, { code, language: lang });
      setRunResult(data);
    } catch (e) {
      setRunResult({ success: false, error: errorMessage(e, "Couldn't run your code.") });
    } finally {
      setRunning(false);
    }
  };

  const handleSubmit = async () => {
    if (busy || !code.trim()) return;
    setSubmitting(true);
    setConsoleOpen(true);
    setConsoleTab("result");
    try {
      const { data } = await axiosClient.post(`/submission/submit/${problemId}`, { code, language: lang });
      setSubmitResult(data);
    } catch (e) {
      setSubmitResult({ requestError: errorMessage(e, "Couldn't submit your code.") });
    } finally {
      setSubmitting(false);
      setHistoryKey((k) => k + 1);
    }
  };

  actions.current = { handleRun, handleSubmit };

  const onMount = (editor, monaco) => {
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => actions.current.handleRun());
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.Enter, () => actions.current.handleSubmit());
  };

  const dragX = useDrag(useCallback((ev) => {
    const r = splitRef.current?.getBoundingClientRect();
    if (r) setLeftWidth(Math.min(70, Math.max(25, ((ev.clientX - r.left) / r.width) * 100)));
  }, []));
  const dragY = useDrag(useCallback((ev) => {
    const r = rightRef.current?.getBoundingClientRect();
    if (r) setConsoleHeight(Math.min(75, Math.max(15, ((r.bottom - ev.clientY) / r.height) * 100)));
  }, []));

  if (loadError) {
    return (
      <div className="min-h-screen grid place-items-center p-6">
        <div className="text-center max-w-sm">
          <p className="font-display text-2xl font-bold">This problem didn't load</p>
          <p className="text-muted mt-2">{loadError}</p>
          <NavLink to="/" className="btn btn-quiet mt-6">Back to problems</NavLink>
        </div>
      </div>
    );
  }

  if (!problem) return <div className="h-screen grid place-items-center text-accent"><Spinner className="size-6" /></div>;

  const isMac = typeof navigator !== "undefined" && /Mac/.test(navigator.platform);
  const mod = isMac ? "⌘" : "Ctrl";

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-panel">
      {/* Top bar */}
      <header className="h-12 shrink-0 border-b border-line flex items-center gap-3 px-3">
        <Logo className="[&>span]:hidden" />
        <NavLink to="/" className="btn btn-ghost btn-sm"><ChevronLeft size={15} /> Problems</NavLink>
        <span className="hidden md:block text-sm text-muted truncate">{problem.title}</span>
        <BookmarkButton saved={saved.has(problemId)} onToggle={() => toggleSaved(problemId)} title={problem.title} />
        <div className="ml-auto flex items-center gap-2">
          <button className="btn btn-quiet btn-sm" onClick={handleRun} disabled={busy} title={`Run (${mod} Enter)`}>
            {running ? <Spinner /> : <Play size={14} />} Run
          </button>
          <button className="btn btn-go btn-sm" onClick={handleSubmit} disabled={busy} title={`Submit (${mod} Shift Enter)`}>
            {submitting && <Spinner />} Submit
          </button>
          <span className="w-px h-6 bg-line mx-1" />
          <UserMenu />
        </div>
      </header>

      <div ref={splitRef} className="flex-1 min-h-0 flex flex-col lg:flex-row">
        {/* Left: problem */}
        <section className="min-h-0 flex flex-col lg:w-[var(--lw)] h-1/2 lg:h-auto" style={{ "--lw": `${leftWidth}%` }}>
          <Tabs active={leftTab} onChange={setLeftTab} tabs={[
            ["description", "Description"], ["editorial", "Editorial"], ["solutions", "Solutions"],
            ["submissions", "Submissions"], ["tutor", "Tutor"],
          ]} />
          <div className={`flex-1 min-h-0 ${leftTab === "tutor" ? "" : "overflow-y-auto p-6"}`}>
            {leftTab === "description" && <Description problem={problem} />}
            {leftTab === "editorial" && <Editorial secureUrl={problem.secureUrl} thumbnailUrl={problem.thumbnailUrl} duration={problem.duration} />}
            {leftTab === "solutions" && <Solutions problem={problem} />}
            {leftTab === "submissions" && <SubmissionHistory key={historyKey} problemId={problemId} />}
            {/* Keep the tutor mounted so the conversation survives tab switches */}
            <div className={leftTab === "tutor" ? "h-full" : "hidden"}><ChatAi problem={problem} code={code} language={labelOf(lang)} /></div>
          </div>
        </section>

        <div onPointerDown={dragX} role="separator" aria-orientation="vertical"
          className="hidden lg:block w-1.5 shrink-0 cursor-col-resize bg-line/60 hover:bg-accent/60 transition-colors" />

        {/* Right: editor + console */}
        <section ref={rightRef} className="flex-1 min-h-0 min-w-0 flex flex-col border-t lg:border-t-0 border-line">
          <div className="h-10 shrink-0 flex items-center gap-1 px-2 border-b border-line">
            {LANGS.map((l) => (
              <button key={l.id} onClick={() => setLang(l.id)} aria-pressed={lang === l.id}
                className={`btn btn-sm ${lang === l.id ? "btn-quiet text-fg" : "btn-ghost"}`}>{l.label}</button>
            ))}
            <button className="btn btn-ghost btn-sm ml-auto" onClick={resetCode} title="Reset to starter code">
              <RotateCcw size={14} /> <span className="hidden sm:inline">Reset</span>
            </button>
          </div>

          <div className="flex-1 min-h-0">
            <Editor
              height="100%"
              language={LANGS.find((l) => l.id === lang)?.monaco}
              value={code}
              onChange={onCodeChange}
              beforeMount={defineTheme}
              onMount={onMount}
              theme="14dev"
              loading={<Spinner className="text-accent" />}
              options={{
                fontSize: 14,
                fontFamily: "'JetBrains Mono', ui-monospace, monospace",
                fontLigatures: true,
                minimap: { enabled: false },
                scrollBeyondLastLine: false,
                automaticLayout: true,
                tabSize: 2,
                padding: { top: 14 },
                renderLineHighlight: "line",
                smoothScrolling: true,
                cursorBlinking: "smooth",
              }}
            />
          </div>

          {consoleOpen && (
            <div onPointerDown={dragY} role="separator" aria-orientation="horizontal"
              className="h-1.5 shrink-0 cursor-row-resize bg-line/60 hover:bg-accent/60 transition-colors" />
          )}
          <div className="shrink-0 flex flex-col min-h-0 bg-panel" style={consoleOpen ? { height: `${consoleHeight}%` } : undefined}>
            <div className="flex items-center pr-2 border-b border-line">
              <Tabs className="border-b-0 flex-1" active={consoleTab}
                onChange={(t) => { setConsoleTab(t); setConsoleOpen(true); }}
                tabs={[["cases", "Test cases"], ["result", "Result"]]} />
              <button className="btn btn-ghost btn-sm" onClick={() => setConsoleOpen((o) => !o)}
                aria-label={consoleOpen ? "Collapse console" : "Expand console"}>
                {consoleOpen ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
              </button>
            </div>
            {consoleOpen && (
              <div className="flex-1 min-h-0 overflow-y-auto">
                {consoleTab === "cases"
                  ? <RunPanel problem={problem} runResult={runResult} running={running} />
                  : <SubmitPanel submitResult={submitResult} submitting={submitting} />}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};

export default ProblemPage;
