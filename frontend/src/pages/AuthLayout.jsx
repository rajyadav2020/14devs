import { Logo } from "../components/ui";

const sample = [
  ["kw", "function "], ["fn", "twoSum"], ["p", "(nums, target) {"],
  "\n", ["p", "  "], ["kw", "const "], ["p", "seen = "], ["kw", "new "], ["fn", "Map"], ["p", "();"],
  "\n", ["p", "  "], ["kw", "for "], ["p", "("], ["kw", "let "], ["p", "i = "], ["n", "0"], ["p", "; i < nums.length; i++) {"],
  "\n", ["p", "    "], ["kw", "const "], ["p", "need = target - nums[i];"],
  "\n", ["p", "    "], ["kw", "if "], ["p", "(seen."], ["fn", "has"], ["p", "(need)) "], ["kw", "return "], ["p", "[seen."], ["fn", "get"], ["p", "(need), i];"],
  "\n", ["p", "    seen."], ["fn", "set"], ["p", "(nums[i], i);"],
  "\n", ["p", "  }"],
  "\n", ["p", "}"],
];

const color = { kw: "text-accent", fn: "text-medium", n: "text-easy", p: "text-fg/85" };

function Showcase() {
  return (
    <div className="relative w-full max-w-md">
      <div className="surface overflow-hidden shadow-2xl shadow-[#161E33]/12">
        <div className="flex items-center gap-2 px-4 h-10 border-b border-line text-xs text-muted">
          <span className="font-mono">solution.js</span>
          <span className="ml-auto">JavaScript</span>
        </div>
        <pre className="font-mono text-[12.5px] leading-6 p-4 overflow-hidden">
          {sample.map((tok, i) =>
            tok === "\n" ? "\n" : <span key={i} className={color[tok[0]]}>{tok[1]}</span>
          )}
        </pre>
      </div>
      <div className="surface absolute -bottom-10 -right-4 sm:-right-10 w-64 p-4 shadow-2xl shadow-[#161E33]/12">
        <p className="font-display text-xl font-bold text-easy">Accepted</p>
        <p className="text-sm text-muted mt-0.5">12 of 12 hidden tests passed</p>
        <div className="mt-3 flex gap-1" aria-hidden="true">
          {Array.from({ length: 12 }).map((_, i) => (
            <span key={i} className="h-1.5 flex-1 rounded-full bg-easy" />
          ))}
        </div>
        <div className="mt-3 grid grid-cols-2 text-xs">
          <div><p className="text-faint">Runtime</p><p className="font-mono text-fg">0.041 s</p></div>
          <div><p className="text-faint">Memory</p><p className="font-mono text-fg">42.1 MB</p></div>
        </div>
      </div>
    </div>
  );
}

export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="min-h-screen grid lg:grid-cols-[1.05fr_1fr]">
      <aside className="hidden lg:flex flex-col justify-between p-12 border-r border-line bg-panel relative overflow-hidden">
        <div aria-hidden="true" className="absolute inset-0 opacity-[0.35]"
          style={{
            backgroundImage: "linear-gradient(var(--color-line) 1px, transparent 1px), linear-gradient(90deg, var(--color-line) 1px, transparent 1px)",
            backgroundSize: "40px 40px",
            maskImage: "radial-gradient(ellipse at 60% 50%, black 20%, transparent 75%)",
          }} />
        <Logo className="relative" />
        <div className="relative pb-10">
          <Showcase />
        </div>
        <div className="relative max-w-md">
          <h2 className="font-display text-[2.6rem] leading-[1.05] font-bold tracking-tight">
            Practice problems with a real judge behind them.
          </h2>
          <p className="text-muted mt-4 max-w-sm">
            Write in JavaScript, Java or C++. Run against the examples, submit against hidden tests,
            and ask the tutor when you get stuck.
          </p>
        </div>
      </aside>

      <main className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-sm">
          <Logo className="lg:hidden mb-10" />
          <h1 className="font-display text-3xl font-bold tracking-tight">{title}</h1>
          <p className="text-muted mt-1.5 mb-8">{subtitle}</p>
          {children}
          <p className="text-sm text-muted mt-8">{footer}</p>
        </div>
      </main>
    </div>
  );
}
