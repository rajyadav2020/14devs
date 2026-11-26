import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useDispatch, useSelector } from "react-redux";
import { NavLink } from "react-router";
import { Check } from "lucide-react";
import { registerUser, clearAuthError } from "../authSlice";
import { Notice, Spinner } from "../components/ui";
import AuthLayout from "./AuthLayout";
import PasswordField from "./PasswordField";

// Mirrors validator.isStrongPassword() on the backend
const rules = [
  { test: (p) => p.length >= 8, label: "8 or more characters" },
  { test: (p) => /[a-z]/.test(p) && /[A-Z]/.test(p), label: "Upper and lower case letters" },
  { test: (p) => /\d/.test(p), label: "A number" },
  { test: (p) => /[^A-Za-z0-9]/.test(p), label: "A symbol" },
];

const signupSchema = z.object({
  firstName: z.string().trim().min(3, "Use at least 3 characters").max(20, "Use 20 characters or fewer"),
  emailId: z.string().email("Enter a valid email address"),
  password: z.string().refine((p) => rules.every((r) => r.test(p)), "Password doesn't meet the rules below"),
});

function Signup() {
  const dispatch = useDispatch();
  const { loading, error } = useSelector((s) => s.auth);
  const { register, handleSubmit, watch, formState: { errors } } = useForm({
    resolver: zodResolver(signupSchema),
    defaultValues: { password: "" },
  });
  const password = watch("password") || "";

  useEffect(() => () => { dispatch(clearAuthError()); }, [dispatch]);

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Free, and it takes a few seconds."
      footer={<>Already have an account? <NavLink to="/login" className="text-accent hover:underline">Log in</NavLink></>}
    >
      <form onSubmit={handleSubmit((d) => dispatch(registerUser(d)))} className="space-y-5" noValidate>
        {error && <Notice>{error}</Notice>}

        <div>
          <label htmlFor="firstName" className="label">First name</label>
          <input id="firstName" autoComplete="given-name" placeholder="Asha"
            className={`field ${errors.firstName ? "field-error" : ""}`} {...register("firstName")} />
          {errors.firstName && <p className="hint-error">{errors.firstName.message}</p>}
        </div>

        <div>
          <label htmlFor="emailId" className="label">Email</label>
          <input id="emailId" type="email" autoComplete="email" placeholder="you@example.com"
            className={`field ${errors.emailId ? "field-error" : ""}`} {...register("emailId")} />
          {errors.emailId && <p className="hint-error">{errors.emailId.message}</p>}
        </div>

        <div>
          <label htmlFor="password" className="label">Password</label>
          <PasswordField registration={register("password")} error={errors.password} autoComplete="new-password" />
          <ul className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5">
            {rules.map((r) => {
              const ok = r.test(password);
              return (
                <li key={r.label} className={`flex items-center gap-1.5 text-xs ${ok ? "text-easy" : errors.password ? "text-hard" : "text-faint"}`}>
                  <Check size={12} className={ok ? "opacity-100" : "opacity-30"} /> {r.label}
                </li>
              );
            })}
          </ul>
        </div>

        <button type="submit" className="btn btn-primary w-full" disabled={loading}>
          {loading ? <><Spinner /> Creating account</> : "Create account"}
        </button>
      </form>
    </AuthLayout>
  );
}

export default Signup;
