import { NavLink } from "react-router";
import { AdminShell, ProblemTable, useProblems } from "./AdminShell";

export default function AdminUpdate() {
  const { problems, loading, error } = useProblems();
  return (
    <AdminShell title="Edit a problem" description="Choose a problem to change its statement, tests or code.">
      <ProblemTable problems={problems} loading={loading} error={error}
        renderActions={(p) => <NavLink to={`/admin/update/${p._id}`} className="btn btn-quiet btn-sm">Edit</NavLink>} />
    </AdminShell>
  );
}
