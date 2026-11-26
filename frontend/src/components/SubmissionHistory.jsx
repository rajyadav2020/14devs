import { useState, useEffect } from "react";
import { X } from "lucide-react";
import axiosClient, { errorMessage } from "../utils/axiosClient";
import { Spinner, Notice } from "./ui";

const STATUS = {
  accepted: { label: "Accepted", tone: "text-easy", dot: "bg-easy" },
  wrong: { label: "Wrong answer", tone: "text-hard", dot: "bg-hard" },
  error: { label: "Error", tone: "text-medium", dot: "bg-medium" },
  pending: { label: "Pending", tone: "text-muted", dot: "bg-muted" },
};

const LANG = { javascript: "JavaScript", java: "Java", "c++": "C++" };

const formatMemory = (kb = 0) => (kb < 1024 ? `${kb} KB` : `${(kb / 1024).toFixed(1)} MB`);

const relative = (date) => {
  const diff = (Date.now() - new Date(date).getTime()) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} h ago`;
  return new Date(date).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
};

const SubmissionHistory = ({ problemId }) => {
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data } = await axiosClient.get(`/problem/submittedProblem/${problemId}`);
        if (!cancelled) setSubmissions(data);
      } catch (err) {
        if (!cancelled) setError(errorMessage(err, "Couldn't load your submissions."));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [problemId]);

  useEffect(() => {
    if (!selected) return;
    const esc = (e) => e.key === "Escape" && setSelected(null);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [selected]);

  if (loading) return <div className="py-16 grid place-items-center text-accent"><Spinner className="size-5" /></div>;
  if (error) return <Notice>{error}</Notice>;
  if (submissions.length === 0) {
    return (
      <div className="py-12 text-center">
        <p className="font-display text-lg font-semibold">No submissions yet</p>
        <p className="text-sm text-muted mt-1.5">Your submissions for this problem will show up here.</p>
      </div>
    );
  }

  return (
    <>
      <div className="surface overflow-hidden">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-faint border-b border-line">
            <tr>
              <th className="font-medium px-4 py-2.5">Result</th>
              <th className="font-medium px-4 py-2.5">Language</th>
              <th className="font-medium px-4 py-2.5 hidden sm:table-cell">Runtime</th>
              <th className="font-medium px-4 py-2.5 hidden sm:table-cell">Memory</th>
              <th className="font-medium px-4 py-2.5 text-right">When</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {submissions.map((sub) => {
              const s = STATUS[sub.status] || STATUS.pending;
              return (
                <tr key={sub._id} onClick={() => setSelected(sub)} className="cursor-pointer hover:bg-raised/60">
                  <td className="px-4 py-3">
                    <button className={`font-medium ${s.tone} text-left`} onClick={() => setSelected(sub)}>{s.label}</button>
                    <p className="text-xs text-faint">{sub.testCasesPassed}/{sub.testCasesTotal} tests</p>
                  </td>
                  <td className="px-4 py-3 text-muted">{LANG[sub.language] || sub.language}</td>
                  <td className="px-4 py-3 font-mono text-[13px] hidden sm:table-cell">{sub.runtime} s</td>
                  <td className="px-4 py-3 font-mono text-[13px] hidden sm:table-cell">{formatMemory(sub.memory)}</td>
                  <td className="px-4 py-3 text-right text-muted whitespace-nowrap" title={new Date(sub.createdAt).toLocaleString()}>
                    {relative(sub.createdAt)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 grid place-items-center p-4 bg-[#161E33]/35 backdrop-blur-sm" onClick={() => setSelected(null)}>
          <div role="dialog" aria-modal="true" aria-label="Submission details" onClick={(e) => e.stopPropagation()}
            className="surface w-full max-w-3xl max-h-[85vh] flex flex-col shadow-2xl">
            <div className="flex items-start gap-4 p-5 border-b border-line">
              <div>
                <p className={`font-display text-xl font-bold ${(STATUS[selected.status] || STATUS.pending).tone}`}>
                  {(STATUS[selected.status] || STATUS.pending).label}
                </p>
                <p className="text-sm text-muted mt-0.5">
                  {LANG[selected.language] || selected.language}, {selected.testCasesPassed}/{selected.testCasesTotal} tests,{" "}
                  {selected.runtime} s, {formatMemory(selected.memory)}
                </p>
              </div>
              <button className="btn btn-ghost btn-sm ml-auto px-2" onClick={() => setSelected(null)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="overflow-y-auto p-5 space-y-4">
              {selected.errorMessage && (
                <pre className="font-mono text-[13px] rounded-lg border border-hard/30 bg-hard/10 text-hard p-3 whitespace-pre-wrap">{selected.errorMessage}</pre>
              )}
              <pre className="font-mono text-[13px] leading-6 rounded-lg bg-well border border-line p-4 overflow-x-auto"><code>{selected.code}</code></pre>
            </div>
            <div className="p-4 border-t border-line flex justify-end gap-2">
              <button className="btn btn-quiet btn-sm" onClick={() => navigator.clipboard?.writeText(selected.code)}>Copy code</button>
              <button className="btn btn-primary btn-sm" onClick={() => setSelected(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default SubmissionHistory;
