import { useEffect, useMemo, useState } from "react";
import { NavLink, useNavigate } from "react-router";
import { useSelector } from "react-redux";
import { Search, CheckCircle2, Circle, PlayCircle, X } from "lucide-react";
import axiosClient, { errorMessage } from "../utils/axiosClient";
import useBookmarks from "../utils/useBookmarks";
import BookmarkButton from "../components/BookmarkButton";
import { PageShell, DifficultyTag, TagChip, TAGS, DIFFICULTY, Notice, EmptyState, Spinner } from "../components/ui";

const order = { easy: 0, medium: 1, hard: 2 };

// One square per problem: the shape of the whole problem set at a glance.
function Board({ problems, solved }) {
  const navigate = useNavigate();
  const sorted = [...problems].sort((a, b) => order[a.difficulty] - order[b.difficulty]);
  return (
    <div className="flex flex-wrap gap-2" role="list" aria-label="Problem board">
      {sorted.map((p) => {
        const d = DIFFICULTY[p.difficulty];
        const done = solved.has(p._id);
        return (
          <button key={p._id} role="listitem" onClick={() => navigate(`/problem/${p._id}`)}
            title={`${p.title} (${d?.label}${done ? ", solved" : ""})`}
            className={`size-6 rounded-md transition-transform hover:scale-125 focus-visible:scale-125 ${
              done ? d?.bg : `border ${d?.text} border-current opacity-45 hover:opacity-100`
            }`} />
        );
      })}
    </div>
  );
}

function Breakdown({ problems, solved }) {
  return (
    <dl className="grid grid-cols-3 gap-6 max-w-lg">
      {["easy", "medium", "hard"].map((k) => {
        const total = problems.filter((p) => p.difficulty === k).length;
        const done = problems.filter((p) => p.difficulty === k && solved.has(p._id)).length;
        const pct = total ? (done / total) * 100 : 0;
        return (
          <div key={k}>
            <dt className={`text-[13px] font-medium ${DIFFICULTY[k].text}`}>{DIFFICULTY[k].label}</dt>
            <dd className="mt-1">
              <span className="font-mono text-fg">{done}</span>
              <span className="font-mono text-faint">/{total}</span>
              <div className="h-1 mt-2 rounded-full bg-raised overflow-hidden">
                <div className={`h-full ${DIFFICULTY[k].bg} transition-[width] duration-700`} style={{ width: `${pct}%` }} />
              </div>
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

function Segmented({ value, onChange, options, label }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-lg border border-line bg-panel p-0.5">
      {options.map(([v, text]) => (
        <button key={v} role="radio" aria-checked={value === v} onClick={() => onChange(v)}
          className={`h-8 px-3 rounded-md text-[13px] font-medium transition-colors ${
            value === v ? "bg-raised text-fg" : "text-muted hover:text-fg"
          }`}>
          {text}
        </button>
      ))}
    </div>
  );
}

function Homepage() {
  const { user } = useSelector((s) => s.auth);
  const [problems, setProblems] = useState([]);
  const [solvedList, setSolvedList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState({ status: "all", difficulty: "all", tag: "all" });
  const { saved, toggle: toggleSaved, error: savedError } = useBookmarks();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [all, solved] = await Promise.all([
          axiosClient.get("/problem/getAllProblem"),
          axiosClient.get("/problem/problemSolvedByUser"),
        ]);
        if (cancelled) return;
        setProblems(all.data);
        setSolvedList(solved.data);
      } catch (e) {
        if (!cancelled) setError(errorMessage(e, "Couldn't load problems."));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const solved = useMemo(() => new Set(solvedList.map((p) => p._id)), [solvedList]);

  const filtered = problems.filter((p) => {
    if (filters.difficulty !== "all" && p.difficulty !== filters.difficulty) return false;
    if (filters.tag !== "all" && p.tags !== filters.tag) return false;
    if (filters.status === "solved" && !solved.has(p._id)) return false;
    if (filters.status === "unsolved" && solved.has(p._id)) return false;
    if (filters.status === "saved" && !saved.has(p._id)) return false;
    if (query && !p.title.toLowerCase().includes(query.toLowerCase())) return false;
    return true;
  });

  const hasFilters = query || filters.status !== "all" || filters.difficulty !== "all" || filters.tag !== "all";
  const reset = () => { setQuery(""); setFilters({ status: "all", difficulty: "all", tag: "all" }); };
  const solvedCount = problems.filter((p) => solved.has(p._id)).length;

  return (
    <PageShell nav={<><NavLink to="/" className="btn btn-ghost btn-sm text-fg">Problems</NavLink><NavLink to="/profile" className="btn btn-ghost btn-sm">Profile</NavLink></>}>
      {/* Progress */}
      <section className="grid lg:grid-cols-[1fr_auto] gap-10 items-end pb-10 border-b border-line">
        <div>
          <p className="text-muted">Welcome back, {user?.firstName}.</p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight mt-2">
            {loading ? "Loading your progress" :
              problems.length === 0 ? "No problems yet" :
              solvedCount === problems.length ? "You've solved every problem." :
              <>You've solved {solvedCount} of {problems.length}.</>}
          </h1>
          {!loading && problems.length > 0 && <div className="mt-7"><Breakdown problems={problems} solved={solved} /></div>}
        </div>
        {!loading && problems.length > 0 && (
          <div className="lg:max-w-sm">
            <Board problems={problems} solved={solved} />
            <p className="text-xs text-faint mt-3">Filled squares are solved. Pick any square to open it.</p>
          </div>
        )}
      </section>

      {/* Toolbar */}
      <section className="pt-8">
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <div className="relative flex-1 min-w-56">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search problems"
              aria-label="Search problems" className="field pl-9" />
          </div>
          <Segmented label="Status" value={filters.status} onChange={(status) => setFilters({ ...filters, status })}
            options={[["all", "All"], ["unsolved", "To do"], ["solved", "Solved"], ["saved", `Saved${saved.size ? ` ${saved.size}` : ""}`]]} />
          <select aria-label="Difficulty" className="field w-auto pr-8" value={filters.difficulty}
            onChange={(e) => setFilters({ ...filters, difficulty: e.target.value })}>
            <option value="all">Any difficulty</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
          <select aria-label="Topic" className="field w-auto pr-8" value={filters.tag}
            onChange={(e) => setFilters({ ...filters, tag: e.target.value })}>
            <option value="all">Any topic</option>
            {Object.entries(TAGS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          {hasFilters && (
            <button className="btn btn-ghost btn-sm" onClick={reset}><X size={14} /> Clear</button>
          )}
        </div>

        {(error || savedError) && <Notice className="mb-4">{error || savedError}</Notice>}

        {loading ? (
          <div className="py-20 grid place-items-center text-accent"><Spinner className="size-6" /></div>
        ) : problems.length === 0 && !error ? (
          <EmptyState title="The problem set is empty"
            action={user?.role === "admin" && <NavLink to="/admin/create" className="btn btn-primary btn-sm">Create a problem</NavLink>}>
            {user?.role === "admin" ? "Add the first problem from the admin area." : "Check back soon. New problems are on the way."}
          </EmptyState>
        ) : filtered.length === 0 ? (
          filters.status === "saved" && saved.size === 0 ? (
          <EmptyState title="No saved problems yet">
            Use the bookmark on any problem to keep it here for later.
          </EmptyState>
        ) : <EmptyState title="Nothing matches these filters" action={<button className="btn btn-quiet btn-sm" onClick={reset}>Clear filters</button>}>
            Try a different search or loosen a filter.
          </EmptyState>
        ) : (
          <ul className="surface divide-y divide-line overflow-hidden">
            {filtered.map((p) => {
              const done = solved.has(p._id);
              return (
                <li key={p._id} className="flex items-center pr-2 sm:pr-3 hover:bg-raised/60 transition-colors">
                  <NavLink to={`/problem/${p._id}`}
                    className="group flex-1 min-w-0 grid grid-cols-[auto_1fr_auto] sm:grid-cols-[auto_1fr_auto_5rem] items-center gap-4 pl-4 sm:pl-5 pr-2 h-14">
                    {done
                      ? <CheckCircle2 size={18} className="text-easy" aria-label="Solved" />
                      : <Circle size={18} className="text-line-strong" aria-label="Not solved" />}
                    <span className="truncate font-medium group-hover:text-accent transition-colors">
                      {p.title}
                      {p.hasVideo && <PlayCircle size={14} className="inline ml-2 -mt-0.5 text-faint" aria-label="Has video editorial" />}
                    </span>
                    <span className="hidden sm:block"><TagChip tag={p.tags} /></span>
                    <DifficultyTag difficulty={p.difficulty} className="text-right" />
                  </NavLink>
                  <BookmarkButton saved={saved.has(p._id)} onToggle={() => toggleSaved(p._id)} title={p.title} />
                </li>
              );
            })}
          </ul>
        )}
        {!loading && filtered.length > 0 && (
          <p className="text-xs text-faint mt-3">Showing {filtered.length} of {problems.length}</p>
        )}
      </section>
    </PageShell>
  );
}

export default Homepage;
