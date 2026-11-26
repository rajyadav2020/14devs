import { useState } from "react";
import { NavLink } from "react-router";
import axiosClient, { errorMessage } from "../utils/axiosClient";
import { AdminShell, ProblemTable, useProblems } from "./AdminShell";
import { Notice, Spinner } from "./ui";

export default function AdminVideo() {
  const { problems, setProblems, loading, error, setError } = useProblems();
  const [busyId, setBusyId] = useState(null);
  const [done, setDone] = useState(null);

  const handleDelete = async (p) => {
    if (!window.confirm(`Delete the video for "${p.title}"? The problem itself stays.`)) return;
    setBusyId(p._id);
    setDone(null);
    try {
      await axiosClient.delete(`/video/delete/${p._id}`);
      // Only the video goes away; keep the problem in the list
      setProblems((list) => list.map((x) => (x._id === p._id ? { ...x, hasVideo: false } : x)));
      setDone(`Deleted the video for "${p.title}".`);
    } catch (e) {
      setError(errorMessage(e, "Couldn't delete the video."));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminShell title="Video editorials" description="Each problem can have one walkthrough video. To replace a video, delete it and upload the new one.">
      {done && <Notice tone="success" className="mb-4">{done}</Notice>}
      <ProblemTable problems={problems} loading={loading} error={error}
        renderActions={(p) => p.hasVideo ? (
          <>
            <span className="text-xs text-easy self-center mr-1">Has video</span>
            <button className="btn btn-danger btn-sm" disabled={busyId === p._id} onClick={() => handleDelete(p)}>
              {busyId === p._id && <Spinner />} Delete video
            </button>
          </>
        ) : (
          <NavLink to={`/admin/upload/${p._id}`} className="btn btn-quiet btn-sm">Upload video</NavLink>
        )} />
    </AdminShell>
  );
}
