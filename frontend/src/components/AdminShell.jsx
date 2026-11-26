import { useCallback, useEffect, useState } from "react";
import { NavLink } from "react-router";
import { Search } from "lucide-react";
import axiosClient, { errorMessage } from "../utils/axiosClient";
import { PageShell, DifficultyTag, TagChip, Spinner, Notice, EmptyState } from "./ui";

const links = [
  ["/admin", "Overview", true],
  ["/admin/create", "New problem"],
  ["/admin/update", "Edit"],
  ["/admin/delete", "Delete"],
  ["/admin/video", "Videos"],
];

export function AdminShell({ title, description, actions, children }) {
  return (
    <PageShell nav={
      <>
        <NavLink to="/" className="btn btn-ghost btn-sm">Problems</NavLink>
        <NavLink to="/admin" className="btn btn-ghost btn-sm text-fg">Admin</NavLink>
      </>
    }>
      <nav aria-label="Admin sections" className="flex gap-1 border-b border-line mb-8 -mt-2 overflow-x-auto">
        {links.map(([to, label, end]) => (
          <NavLink key={to} to={to} end={end} className="tab shrink-0"
            aria-selected={undefined}
            style={({ isActive }) => (isActive ? { color: "var(--color-fg)", boxShadow: "inset 0 -2px 0 var(--color-accent)" } : undefined)}>
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="flex flex-wrap items-end gap-4 mb-8">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">{title}</h1>
          {description && <p className="text-muted mt-1.5 max-w-2xl">{description}</p>}
        </div>
        {actions && <div className="ml-auto flex gap-2">{actions}</div>}
      </div>
      {children}
    </PageShell>
  );
}

export function useProblems() {
  const [problems, setProblems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await axiosClient.get("/problem/getAllProblem");
      setProblems(data);
      setError(null);
    } catch (e) {
      setError(errorMessage(e, "Couldn't load problems."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { reload(); }, [reload]);
  return { problems, setProblems, loading, error, setError, reload };
}

export function ProblemTable({ problems, loading, error, renderActions, emptyText = "No problems yet." }) {
  const [query, setQuery] = useState("");
  if (loading) return <div className="py-20 grid place-items-center text-accent"><Spinner className="size-6" /></div>;

  const shown = problems.filter((p) => p.title.toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="space-y-4">
      {error && <Notice>{error}</Notice>}
      {problems.length === 0 ? (
        <EmptyState title={emptyText}
          action={<NavLink to="/admin/create" className="btn btn-primary btn-sm">Create a problem</NavLink>} />
      ) : (
        <>
          <div className="relative max-w-sm">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter by title"
              aria-label="Filter by title" className="field pl-9" />
          </div>
          <ul className="surface divide-y divide-line overflow-hidden">
            {shown.map((p) => (
              <li key={p._id} className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-3">
                <span className="font-medium flex-1 min-w-48">{p.title}</span>
                <TagChip tag={p.tags} />
                <DifficultyTag difficulty={p.difficulty} className="w-16" />
                <div className="flex gap-2">{renderActions(p)}</div>
              </li>
            ))}
            {shown.length === 0 && <li className="px-5 py-8 text-center text-muted text-sm">No titles match "{query}".</li>}
          </ul>
        </>
      )}
    </div>
  );
}
