import { Bookmark } from "lucide-react";

export default function BookmarkButton({ saved, onToggle, title, className = "" }) {
  const label = saved ? `Remove ${title || "problem"} from saved` : `Save ${title || "problem"} for later`;
  return (
    <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); onToggle(); }}
      aria-pressed={saved} aria-label={label} title={saved ? "Saved" : "Save for later"}
      className={`grid place-items-center size-8 rounded-md transition-colors hover:bg-raised ${saved ? "text-accent" : "text-faint hover:text-muted"} ${className}`}>
      <Bookmark size={16} fill={saved ? "currentColor" : "none"} />
    </button>
  );
}
