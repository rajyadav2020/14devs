import { useCallback, useEffect, useState } from "react";
import axiosClient, { errorMessage } from "./axiosClient";

// Saved problems: loads the ids once, toggles optimistically, rolls back on error.
export default function useBookmarks() {
  const [ids, setIds] = useState(() => new Set());
  const [error, setError] = useState(null);

  useEffect(() => {
    axiosClient.get("/problem/bookmarks")
      .then(({ data }) => setIds(new Set(data)))
      .catch(() => {});
  }, []);

  const toggle = useCallback(async (problemId) => {
    setError(null);
    let wasSaved = false;
    setIds((prev) => {
      const next = new Set(prev);
      wasSaved = next.has(problemId);
      if (wasSaved) next.delete(problemId); else next.add(problemId);
      return next;
    });
    try {
      const { data } = await axiosClient.post(`/problem/bookmark/${problemId}`);
      setIds(new Set(data.bookmarks));
    } catch (e) {
      setIds((prev) => {
        const next = new Set(prev);
        if (wasSaved) next.add(problemId); else next.delete(problemId);
        return next;
      });
      setError(errorMessage(e, "Couldn't update saved problems."));
    }
  }, []);

  return { saved: ids, toggle, error };
}
