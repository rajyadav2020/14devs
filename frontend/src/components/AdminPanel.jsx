import { useEffect, useState } from "react";
import { useForm, useFieldArray, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Editor from "@monaco-editor/react";
import { useNavigate, useParams } from "react-router";
import { Plus, Trash2 } from "lucide-react";
import axiosClient, { errorMessage } from "../utils/axiosClient";
import { AdminShell } from "./AdminShell";
import { Notice, Spinner, TAGS } from "./ui";

const LANGS = [
  { name: "C++", monaco: "cpp" },
  { name: "Java", monaco: "java" },
  { name: "JavaScript", monaco: "javascript" },
];

const problemSchema = z.object({
  title: z.string().trim().min(1, "Add a title"),
  description: z.string().trim().min(1, "Add a problem statement"),
  difficulty: z.enum(["easy", "medium", "hard"]),
  tags: z.enum(["array", "linkedList", "graph", "dp"]),
  visibleTestCases: z.array(z.object({
    input: z.string().min(1, "Add the input"),
    output: z.string().min(1, "Add the expected output"),
    explanation: z.string().min(1, "Add an explanation"),
  })).min(1, "Add at least one example"),
  hiddenTestCases: z.array(z.object({
    input: z.string().min(1, "Add the input"),
    output: z.string().min(1, "Add the expected output"),
  })).min(1, "Add at least one hidden test"),
  startCode: z.array(z.object({
    language: z.enum(["C++", "Java", "JavaScript"]),
    initialCode: z.string().min(1, "Add starter code"),
  })).length(3),
  referenceSolution: z.array(z.object({
    language: z.enum(["C++", "Java", "JavaScript"]),
    completeCode: z.string().min(1, "Add a reference solution"),
  })).length(3),
});

const empty = {
  title: "",
  description: "",
  difficulty: "easy",
  tags: "array",
  visibleTestCases: [{ input: "", output: "", explanation: "" }],
  hiddenTestCases: [{ input: "", output: "" }],
  startCode: LANGS.map((l) => ({ language: l.name, initialCode: "" })),
  referenceSolution: LANGS.map((l) => ({ language: l.name, completeCode: "" })),
};

// Order code arrays by LANGS so index i always means the same language
const byLang = (arr = [], key) =>
  LANGS.map((l) => {
    const hit = arr.find((x) => x.language?.toLowerCase() === l.name.toLowerCase());
    return { language: l.name, [key]: hit?.[key] || "" };
  });

function Section({ title, description, children, aside }) {
  return (
    <section className="grid lg:grid-cols-[16rem_1fr] gap-x-10 gap-y-4 py-8 border-t border-line first:border-t-0 first:pt-0">
      <div>
        <h2 className="font-display text-lg font-semibold">{title}</h2>
        {description && <p className="text-sm text-muted mt-1">{description}</p>}
        {aside}
      </div>
      <div className="min-w-0 space-y-4">{children}</div>
    </section>
  );
}

function CodeFields({ control, name, codeKey, errors }) {
  const [active, setActive] = useState(0);
  const fieldErrors = errors?.[name] || [];
  return (
    <div className="surface overflow-hidden">
      <div role="tablist" className="flex gap-1 px-2 border-b border-line">
        {LANGS.map((l, i) => (
          <button type="button" key={l.name} role="tab" aria-selected={active === i} className="tab" onClick={() => setActive(i)}>
            {l.name}
            {fieldErrors[i] && <span className="ml-1.5 inline-block size-1.5 rounded-full bg-hard align-middle" />}
          </button>
        ))}
      </div>
      {LANGS.map((l, i) => (
        <div key={l.name} className={active === i ? "" : "hidden"}>
          <Controller control={control} name={`${name}.${i}.${codeKey}`} render={({ field }) => (
            <Editor height="260px" language={l.monaco} theme="vs" value={field.value} onChange={(v) => field.onChange(v ?? "")}
              options={{ minimap: { enabled: false }, fontSize: 13, scrollBeyondLastLine: false, automaticLayout: true, tabSize: 2, padding: { top: 10 } }} />
          )} />
        </div>
      ))}
      {fieldErrors[active] && <p className="hint-error px-3 pb-3">{fieldErrors[active]?.[codeKey]?.message}</p>}
    </div>
  );
}

function AdminPanel() {
  const navigate = useNavigate();
  const { problemId } = useParams();
  const editing = !!problemId;
  const [loadingProblem, setLoadingProblem] = useState(editing);
  const [serverError, setServerError] = useState(null);

  const { register, control, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(problemSchema),
    defaultValues: empty,
  });

  const visible = useFieldArray({ control, name: "visibleTestCases" });
  const hidden = useFieldArray({ control, name: "hiddenTestCases" });

  useEffect(() => {
    if (!editing) return;
    axiosClient.get(`/problem/admin/${problemId}`)
      .then(({ data }) => {
        reset({
          title: data.title,
          description: data.description,
          difficulty: data.difficulty,
          tags: data.tags,
          visibleTestCases: data.visibleTestCases.map(({ input, output, explanation }) => ({ input, output, explanation })),
          hiddenTestCases: data.hiddenTestCases.map(({ input, output }) => ({ input, output })),
          startCode: byLang(data.startCode, "initialCode"),
          referenceSolution: byLang(data.referenceSolution, "completeCode"),
        });
      })
      .catch((e) => setServerError(errorMessage(e, "Couldn't load this problem.")))
      .finally(() => setLoadingProblem(false));
  }, [editing, problemId, reset]);

  const onSubmit = async (data) => {
    setServerError(null);
    try {
      if (editing) await axiosClient.put(`/problem/update/${problemId}`, data);
      else await axiosClient.post("/problem/create", data);
      navigate(editing ? "/admin/update" : "/admin", { replace: true });
    } catch (e) {
      setServerError(errorMessage(e, "Couldn't save the problem."));
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const e = errors;

  return (
    <AdminShell
      title={editing ? "Edit problem" : "New problem"}
      description="Every reference solution is run against all examples and hidden tests before the problem is saved."
    >
      {loadingProblem ? (
        <div className="py-20 grid place-items-center text-accent"><Spinner className="size-6" /></div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          {serverError && <Notice className="mb-8">{serverError}</Notice>}
          {Object.keys(errors).length > 0 && <Notice className="mb-8">Some fields need attention. They're marked below.</Notice>}

          <Section title="Basics" description="What people see in the problem list and at the top of the statement.">
            <div>
              <label className="label" htmlFor="title">Title</label>
              <input id="title" className={`field ${e.title ? "field-error" : ""}`} placeholder="Two Sum" {...register("title")} />
              {e.title && <p className="hint-error">{e.title.message}</p>}
            </div>
            <div>
              <label className="label" htmlFor="description">Statement</label>
              <textarea id="description" rows={8} className={`field ${e.description ? "field-error" : ""}`}
                placeholder="Describe the task, the input format and the expected output." {...register("description")} />
              {e.description && <p className="hint-error">{e.description.message}</p>}
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="label" htmlFor="difficulty">Difficulty</label>
                <select id="difficulty" className="field" {...register("difficulty")}>
                  <option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
                </select>
              </div>
              <div>
                <label className="label" htmlFor="tags">Topic</label>
                <select id="tags" className="field" {...register("tags")}>
                  {Object.entries(TAGS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
            </div>
          </Section>

          <Section title="Examples" description="Shown in the statement and used by Run."
            aside={<button type="button" className="btn btn-quiet btn-sm mt-4" onClick={() => visible.append({ input: "", output: "", explanation: "" })}><Plus size={14} /> Add example</button>}>
            {e.visibleTestCases?.message && <p className="hint-error">{e.visibleTestCases.message}</p>}
            {visible.fields.map((f, i) => (
              <div key={f.id} className="surface p-4 space-y-3">
                <div className="flex items-center">
                  <span className="text-sm font-medium">Example {i + 1}</span>
                  <button type="button" className="btn btn-ghost btn-sm ml-auto px-2" onClick={() => visible.remove(i)} aria-label={`Remove example ${i + 1}`}><Trash2 size={14} /></button>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="label">Input</label>
                    <textarea rows={3} className={`field font-mono text-[13px] ${e.visibleTestCases?.[i]?.input ? "field-error" : ""}`} {...register(`visibleTestCases.${i}.input`)} />
                    {e.visibleTestCases?.[i]?.input && <p className="hint-error">{e.visibleTestCases[i].input.message}</p>}
                  </div>
                  <div>
                    <label className="label">Expected output</label>
                    <textarea rows={3} className={`field font-mono text-[13px] ${e.visibleTestCases?.[i]?.output ? "field-error" : ""}`} {...register(`visibleTestCases.${i}.output`)} />
                    {e.visibleTestCases?.[i]?.output && <p className="hint-error">{e.visibleTestCases[i].output.message}</p>}
                  </div>
                </div>
                <div>
                  <label className="label">Explanation</label>
                  <textarea rows={2} className={`field ${e.visibleTestCases?.[i]?.explanation ? "field-error" : ""}`} {...register(`visibleTestCases.${i}.explanation`)} />
                  {e.visibleTestCases?.[i]?.explanation && <p className="hint-error">{e.visibleTestCases[i].explanation.message}</p>}
                </div>
              </div>
            ))}
          </Section>

          <Section title="Hidden tests" description="Used by Submit. People never see these."
            aside={<button type="button" className="btn btn-quiet btn-sm mt-4" onClick={() => hidden.append({ input: "", output: "" })}><Plus size={14} /> Add hidden test</button>}>
            {e.hiddenTestCases?.message && <p className="hint-error">{e.hiddenTestCases.message}</p>}
            {hidden.fields.map((f, i) => (
              <div key={f.id} className="surface p-4">
                <div className="flex items-center mb-3">
                  <span className="text-sm font-medium">Hidden test {i + 1}</span>
                  <button type="button" className="btn btn-ghost btn-sm ml-auto px-2" onClick={() => hidden.remove(i)} aria-label={`Remove hidden test ${i + 1}`}><Trash2 size={14} /></button>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="label">Input</label>
                    <textarea rows={3} className={`field font-mono text-[13px] ${e.hiddenTestCases?.[i]?.input ? "field-error" : ""}`} {...register(`hiddenTestCases.${i}.input`)} />
                    {e.hiddenTestCases?.[i]?.input && <p className="hint-error">{e.hiddenTestCases[i].input.message}</p>}
                  </div>
                  <div>
                    <label className="label">Expected output</label>
                    <textarea rows={3} className={`field font-mono text-[13px] ${e.hiddenTestCases?.[i]?.output ? "field-error" : ""}`} {...register(`hiddenTestCases.${i}.output`)} />
                    {e.hiddenTestCases?.[i]?.output && <p className="hint-error">{e.hiddenTestCases[i].output.message}</p>}
                  </div>
                </div>
              </div>
            ))}
          </Section>

          <Section title="Starter code" description="What's in the editor when someone opens the problem.">
            <CodeFields control={control} name="startCode" codeKey="initialCode" errors={errors} />
          </Section>

          <Section title="Reference solutions" description="A correct solution in each language. Saving fails if any of them fails a test.">
            <CodeFields control={control} name="referenceSolution" codeKey="completeCode" errors={errors} />
          </Section>

          <div className="sticky bottom-0 -mx-5 px-5 py-4 mt-4 bg-ink/90 backdrop-blur border-t border-line flex items-center gap-3">
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting ? <><Spinner /> Checking solutions</> : editing ? "Save changes" : "Create problem"}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => navigate(-1)}>Cancel</button>
            {isSubmitting && <span className="text-sm text-muted">The judge is running your reference solutions. This can take a little while.</span>}
          </div>
        </form>
      )}
    </AdminShell>
  );
}

export default AdminPanel;
