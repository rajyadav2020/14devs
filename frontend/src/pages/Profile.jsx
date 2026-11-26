import { useEffect, useMemo, useState } from "react";
import { NavLink } from "react-router";
import { Flame } from "lucide-react";
import axiosClient, { errorMessage } from "../utils/axiosClient";
import { PageShell, DIFFICULTY, DifficultyTag, Spinner, Notice } from "../components/ui";

const LANG = { javascript: "JavaScript", java: "Java", "c++": "C++" };
const STATUS = {
  accepted: { label: "Accepted", tone: "text-easy" },
  wrong: { label: "Wrong answer", tone: "text-hard" },
  error: { label: "Error", tone: "text-medium" },
  pending: { label: "Pending", tone: "text-muted" },
};

// Local YYYY-MM-DD (matches the server, which groups by the same timezone)
const dayKey = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function streaks(activeDays) {
  const has = (d) => activeDays.has(dayKey(d));
  const cursor = new Date();
  if (!has(cursor)) cursor.setDate(cursor.getDate() - 1); // today isn't over yet
  let current = 0;
  while (has(cursor)) { current++; cursor.setDate(cursor.getDate() - 1); }

  let longest = 0, run = 0, prev = null;
  for (const key of [...activeDays].sort()) {
    const d = new Date(`${key}T00:00:00`);
    run = prev && (d - prev) / 86400000 === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = d;
  }
  return { current, longest };
}

const level = (n) => (n === 0 ? 0 : n <= 1 ? 1 : n <= 3 ? 2 : n <= 6 ? 3 : 4);
const levelClass = ["bg-raised", "bg-accent/25", "bg-accent/50", "bg-accent/75", "bg-accent"];

function Heatmap({ activity }) {
  const byDay = useMemo(() => new Map(activity.map((a) => [a.date, a])), [activity]);

  // 53 columns of weeks ending with the current week (Sunday-first)
  const today = new Date();
  const start = new Date(today);
  start.setDate(today.getDate() - today.getDay() - 52 * 7);

  const weeks = [];
  const months = [];
  for (let w = 0; w < 53; w++) {
    const days = [];
    for (let d = 0; d < 7; d++) {
      const date = new Date(start);
      date.setDate(start.getDate() + w * 7 + d);
      days.push(date);
    }
    weeks.push(days);
    const first = days[0];
    if (first.getDate() <= 7) months.push({ w, label: first.toLocaleDateString(undefined, { month: "short" }) });
  }

  return (
    <div className="overflow-x-auto pb-1">
      <div className="inline-block">
        <div className="relative h-5 ml-8 text-[11px] text-faint">
          {months.map((m) => (
            <span key={m.w} className="absolute" style={{ left: `${m.w * 19}px` }}>{m.label}</span>
          ))}
        </div>
        <div className="flex gap-[4px]">
          <div className="grid grid-rows-7 gap-[4px] w-7 text-[11px] text-faint mr-1">
            {["", "Mon", "", "Wed", "", "Fri", ""].map((l, i) => <span key={i} className="h-[15px] leading-[15px]">{l}</span>)}
          </div>
          {weeks.map((days, w) => (
            <div key={w} className="grid grid-rows-7 gap-[4px]">
              {days.map((date) => {
                const key = dayKey(date);
                const entry = byDay.get(key);
                const count = entry?.count || 0;
                const future = date > today;
                const label = `${count} submission${count === 1 ? "" : "s"} on ${date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}`;
                return (
                  <span key={key} title={future ? undefined : label} aria-label={future ? undefined : label}
                    className={`size-[15px] rounded-[4px] ${future ? "bg-transparent" : levelClass[level(count)]}`} />
                );
              })}
            </div>
          ))}
        </div>
        <div className="flex items-center justify-end gap-1.5 mt-3 text-[11px] text-faint">
          Less {levelClass.map((c) => <span key={c} className={`size-[15px] rounded-[4px] ${c}`} />)} More
        </div>
      </div>
    </div>
  );
}

function Stat({ value, label, children }) {
  return (
    <div>
      <p className="font-display text-4xl font-bold tracking-tight flex items-center gap-2">{value}{children}</p>
      <p className="text-sm text-muted mt-0.5">{label}</p>
    </div>
  );
}

export default function Profile() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    axiosClient.get("/user/profile", { params: { tz } })
      .then(({ data }) => setData(data))
      .catch((e) => setError(errorMessage(e, "Couldn't load your profile.")));
  }, []);

  const streak = useMemo(() => streaks(new Set((data?.activity || []).map((a) => a.date))), [data]);
  const yearTotal = (data?.activity || []).reduce((s, a) => s + a.count, 0);

  const nav = (
    <>
      <NavLink to="/" className="btn btn-ghost btn-sm">Problems</NavLink>
      <NavLink to="/profile" className="btn btn-ghost btn-sm text-fg">Profile</NavLink>
    </>
  );

  if (error) return <PageShell nav={nav}><Notice>{error}</Notice></PageShell>;
  if (!data) return <PageShell nav={nav}><div className="py-24 grid place-items-center text-accent"><Spinner className="size-6" /></div></PageShell>;

  const { user, submissions, solved, totalProblems, languages, recent } = data;
  const langTotal = languages.reduce((s, l) => s + l.count, 0);

  return (
    <PageShell nav={nav}>
      <header className="flex flex-wrap items-center gap-5 pb-10 border-b border-line">
        <span className="grid place-items-center size-16 rounded-2xl bg-accent text-accent-ink font-display text-2xl font-bold">
          {user.firstName?.[0]?.toUpperCase()}
        </span>
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight">{user.firstName} {user.lastName || ""}</h1>
          <p className="text-muted">
            {user.emailId}. Member since {new Date(user.memberSince).toLocaleDateString(undefined, { month: "long", year: "numeric" })}.
          </p>
        </div>
      </header>

      <section className="grid grid-cols-2 md:grid-cols-4 gap-8 py-10 border-b border-line">
        <Stat value={solved.total} label={`problems solved`} />
        <Stat value={streak.current} label={`day streak, best ${streak.longest}`}>
          {streak.current > 0 && <Flame className="text-medium" size={28} />}
        </Stat>
        <Stat value={`${submissions.acceptanceRate}%`} label="acceptance rate" />
        <Stat value={submissions.total} label="submissions in total" />
      </section>

      <section className="py-10 border-b border-line">
        <div className="flex flex-wrap items-baseline gap-3 mb-5">
          <h2 className="font-display text-xl font-semibold">Activity</h2>
          <p className="text-sm text-muted">{yearTotal} submissions in the last year</p>
        </div>
        <div className="surface p-5">
          <Heatmap activity={data.activity} />
        </div>
      </section>

      <section className="grid lg:grid-cols-[1fr_1.4fr] gap-10 py-10">
        <div className="space-y-10">
          <div>
            <h2 className="font-display text-xl font-semibold mb-5">By difficulty</h2>
            <div className="space-y-4">
              {["easy", "medium", "hard"].map((k) => {
                const total = totalProblems[k] || 0;
                const pct = total ? (solved[k] / total) * 100 : 0;
                return (
                  <div key={k}>
                    <div className="flex justify-between text-sm mb-1.5">
                      <span className={`font-medium ${DIFFICULTY[k].text}`}>{DIFFICULTY[k].label}</span>
                      <span className="font-mono text-muted">{solved[k]}/{total}</span>
                    </div>
                    <div className="h-2 rounded-full bg-raised overflow-hidden">
                      <div className={`h-full rounded-full ${DIFFICULTY[k].bg}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <h2 className="font-display text-xl font-semibold mb-5">Languages</h2>
            {languages.length === 0 ? <p className="text-sm text-muted">Submit a solution to see your languages here.</p> : (
              <ul className="space-y-3">
                {languages.map((l) => (
                  <li key={l.language} className="flex items-center gap-3 text-sm">
                    <span className="w-24">{LANG[l.language] || l.language}</span>
                    <span className="flex-1 h-2 rounded-full bg-raised overflow-hidden">
                      <span className="block h-full bg-accent rounded-full" style={{ width: `${(l.count / langTotal) * 100}%` }} />
                    </span>
                    <span className="font-mono text-muted w-10 text-right">{l.count}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div>
          <h2 className="font-display text-xl font-semibold mb-5">Recent submissions</h2>
          {recent.length === 0 ? (
            <div className="surface px-6 py-10 text-center">
              <p className="font-medium">Nothing submitted yet</p>
              <NavLink to="/" className="btn btn-primary btn-sm mt-4">Pick a problem</NavLink>
            </div>
          ) : (
            <ul className="surface divide-y divide-line overflow-hidden">
              {recent.map((r) => {
                const s = STATUS[r.status] || STATUS.pending;
                return (
                  <li key={r._id}>
                    <NavLink to={`/problem/${r.problem._id}`} className="flex items-center gap-4 px-5 py-3.5 hover:bg-raised/60 transition-colors">
                      <span className="flex-1 min-w-0">
                        <span className="block font-medium truncate">{r.problem.title}</span>
                        <span className="block text-xs text-muted">
                          <span className={s.tone}>{s.label}</span>, {LANG[r.language] || r.language}
                        </span>
                      </span>
                      <DifficultyTag difficulty={r.problem.difficulty} />
                      <span className="text-xs text-faint w-24 text-right">
                        {new Date(r.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
                      </span>
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </PageShell>
  );
}
