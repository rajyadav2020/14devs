import { useState } from "react";
import axiosClient, { errorMessage } from "../utils/axiosClient";
import { AdminShell, ProblemTable, useProblems } from "./AdminShell";
import { Notice, Spinner } from "./ui";

export default function AdminDelete() {
  const { problems, setProblems, loading, error, setError } = useProblems();
  const [busyId, setBusyId] = useState(null);
  const [done, setDone] = useState(null);

  const handleDelete = async (p) => {
    if (!window.confirm(`Delete "${p.title}"? Its submissions and video are removed too. This can't be undone.`)) return;
    setBusyId(p._id);
    setDone(null);
    try {
      await axiosClient.delete(`/problem/delete/${p._id}`);
      setProblems((list) => list.filter((x) => x._id !== p._id));
      setDone(`Deleted "${p.title}".`);
    } catch (e) {
      setError(errorMessage(e, "Couldn't delete the problem."));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminShell title="Delete a problem" description="Deleting a problem also removes every submission for it and its video editorial.">
      {done && <Notice tone="success" className="mb-4">{done}</Notice>}
      <ProblemTable problems={problems} loading={loading} error={error}
        renderActions={(p) => (
          <button className="btn btn-danger btn-sm" disabled={busyId === p._id} onClick={() => handleDelete(p)}>
            {busyId === p._id ? <Spinner /> : null} Delete
          </button>
        )} />
    </AdminShell>
  );
}
