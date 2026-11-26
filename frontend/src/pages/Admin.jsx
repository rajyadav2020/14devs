import { NavLink } from "react-router";
import { Plus, Pencil, Trash2, Video } from "lucide-react";
import { AdminShell, useProblems } from "../components/AdminShell";
import { DIFFICULTY, Spinner } from "../components/ui";

const tasks = [
  { to: "/admin/create", icon: Plus, title: "New problem", text: "Write the statement, examples, hidden tests and starter code. Reference solutions are checked by the judge before saving." },
  { to: "/admin/update", icon: Pencil, title: "Edit a problem", text: "Fix a statement, add test cases or update starter code." },
  { to: "/admin/video", icon: Video, title: "Video editorials", text: "Upload a walkthrough video for a problem, or remove one." },
  { to: "/admin/delete", icon: Trash2, title: "Delete a problem", text: "Removes the problem with its submissions and video." },
];

function Admin() {
  const { problems, loading } = useProblems();
  const withVideo = problems.filter((p) => p.hasVideo).length;

  return (
    <AdminShell title="Admin" description="Manage the problem set.">
      <div className="grid lg:grid-cols-[1fr_20rem] gap-8">
        <ul className="surface divide-y divide-line overflow-hidden">
          {tasks.map(({ to, icon, title, text }) => { const Icon = icon; return (
            <li key={to}>
              <NavLink to={to} className="group flex gap-4 px-5 py-5 hover:bg-raised/60 transition-colors">
                <span className="grid place-items-center size-10 shrink-0 rounded-lg bg-raised border border-line text-accent">
                  <Icon size={18} />
                </span>
                <span>
                  <span className="block font-display font-semibold text-lg group-hover:text-accent-strong transition-colors">{title}</span>
                  <span className="block text-sm text-muted mt-0.5 max-w-lg">{text}</span>
                </span>
              </NavLink>
            </li>
          ); })}
        </ul>

        <aside className="surface p-6 h-fit">
          {loading ? <div className="grid place-items-center py-8 text-accent"><Spinner /></div> : (
            <>
              <p className="font-display text-5xl font-bold">{problems.length}</p>
              <p className="text-muted text-sm">problems published</p>
              <dl className="mt-6 space-y-2.5 text-sm">
                {["easy", "medium", "hard"].map((k) => (
                  <div key={k} className="flex justify-between">
                    <dt className={DIFFICULTY[k].text}>{DIFFICULTY[k].label}</dt>
                    <dd className="font-mono">{problems.filter((p) => p.difficulty === k).length}</dd>
                  </div>
                ))}
                <div className="flex justify-between pt-2.5 border-t border-line">
                  <dt className="text-muted">With video</dt>
                  <dd className="font-mono">{withVideo}</dd>
                </div>
              </dl>
            </>
          )}
        </aside>
      </div>
    </AdminShell>
  );
}

export default Admin;
