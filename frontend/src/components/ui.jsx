import { useEffect, useRef, useState } from "react";
import { NavLink, useNavigate } from "react-router";
import { useDispatch, useSelector } from "react-redux";
import { LogOut, Shield, ChevronDown, User } from "lucide-react";
import { logoutUser } from "../authSlice";

export const TAGS = {
  array: "Array",
  linkedList: "Linked list",
  graph: "Graph",
  dp: "Dynamic programming",
};

export const DIFFICULTY = {
  easy: { label: "Easy", text: "text-easy", bg: "bg-easy", soft: "bg-easy/12" },
  medium: { label: "Medium", text: "text-medium", bg: "bg-medium", soft: "bg-medium/12" },
  hard: { label: "Hard", text: "text-hard", bg: "bg-hard", soft: "bg-hard/12" },
};

export function Logo({ className = "" }) {
  return (
    <NavLink to="/" className={`inline-flex items-center gap-2.5 ${className}`} aria-label="14Dev home">
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill="var(--color-accent)" />
        <g fill="var(--color-accent-ink)">
          {[0, 1, 2].flatMap((r) =>
            [0, 1, 2].map((c) => (
              <rect key={`${r}${c}`} x={7 + c * 6.5} y={7 + r * 6.5} width="5" height="5" rx="1"
                opacity={r * 3 + c < 4 ? 1 : 0.35} />
            ))
          )}
        </g>
      </svg>
      <span className="font-display text-lg font-bold tracking-tight">14Dev</span>
    </NavLink>
  );
}

export function DifficultyTag({ difficulty, className = "" }) {
  const d = DIFFICULTY[difficulty] || { label: difficulty, text: "text-muted" };
  return <span className={`text-[13px] font-medium ${d.text} ${className}`}>{d.label}</span>;
}

export function TagChip({ tag }) {
  return (
    <span className="inline-flex items-center rounded-md border border-line px-2 h-6 text-xs text-muted">
      {TAGS[tag] || tag}
    </span>
  );
}

export function Spinner({ className = "" }) {
  return <span className={`spinner ${className}`} role="status" aria-label="Loading" />;
}

export function FullPageSpinner() {
  return (
    <div className="min-h-screen grid place-items-center text-accent">
      <Spinner className="size-6" />
    </div>
  );
}

export function Notice({ tone = "error", children, className = "" }) {
  const tones = {
    error: "border-hard/40 bg-hard/10 text-hard",
    success: "border-easy/40 bg-easy/10 text-easy",
    info: "border-line bg-raised text-muted",
  };
  return (
    <div role={tone === "error" ? "alert" : "status"}
      className={`rounded-lg border px-3.5 py-2.5 text-sm ${tones[tone]} ${className}`}>
      {children}
    </div>
  );
}

export function EmptyState({ title, children, action }) {
  return (
    <div className="surface px-6 py-14 text-center">
      <p className="font-display text-lg font-semibold">{title}</p>
      {children && <p className="text-muted text-sm mt-1.5 max-w-sm mx-auto">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

function UserMenu() {
  const { user } = useSelector((s) => s.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, []);

  if (!user) return null;
  const initial = user.firstName?.[0]?.toUpperCase() || "?";

  return (
    <div className="relative" ref={ref}>
      <button className="btn btn-ghost btn-sm pl-1.5" onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu" aria-expanded={open}>
        <span className="grid place-items-center size-6 rounded-full bg-accent/20 text-accent text-xs font-semibold">
          {initial}
        </span>
        <span className="text-fg hidden sm:inline">{user.firstName}</span>
        <ChevronDown size={14} />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 mt-2 w-56 surface p-1.5 shadow-2xl shadow-[#161E33]/10 z-50">
          <div className="px-2.5 py-2 border-b border-line mb-1">
            <p className="text-sm font-medium truncate">{user.firstName}</p>
            <p className="text-xs text-muted truncate">{user.emailId}</p>
          </div>
          <NavLink to="/profile" role="menuitem" onClick={() => setOpen(false)}
            className="flex items-center gap-2 rounded-md px-2.5 h-9 text-sm hover:bg-raised">
            <User size={15} className="text-muted" /> Profile
          </NavLink>
          {user.role === "admin" && (
            <NavLink to="/admin" role="menuitem" onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-md px-2.5 h-9 text-sm hover:bg-raised">
              <Shield size={15} className="text-muted" /> Admin
            </NavLink>
          )}
          <button role="menuitem"
            onClick={async () => { await dispatch(logoutUser()); navigate("/login"); }}
            className="w-full flex items-center gap-2 rounded-md px-2.5 h-9 text-sm hover:bg-raised text-left">
            <LogOut size={15} className="text-muted" /> Log out
          </button>
        </div>
      )}
    </div>
  );
}

export function AppHeader({ children }) {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-panel/85 backdrop-blur">
      <div className="mx-auto max-w-6xl px-5 h-14 flex items-center gap-6">
        <Logo />
        <nav className="flex items-center gap-1 text-sm">{children}</nav>
        <div className="ml-auto"><UserMenu /></div>
      </div>
    </header>
  );
}

export function PageShell({ children, nav }) {
  return (
    <div className="min-h-screen">
      <AppHeader>{nav}</AppHeader>
      <main className="mx-auto max-w-6xl px-5 py-10">{children}</main>
    </div>
  );
}

export { UserMenu };
