import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useDispatch, useSelector } from "react-redux";
import { NavLink } from "react-router";
import { loginUser, clearAuthError } from "../authSlice";
import { Notice, Spinner } from "../components/ui";
import AuthLayout from "./AuthLayout";
import PasswordField from "./PasswordField";

const loginSchema = z.object({
  emailId: z.string().email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
});

function Login() {
  const dispatch = useDispatch();
  const { loading, error } = useSelector((s) => s.auth);
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(loginSchema) });

  useEffect(() => () => { dispatch(clearAuthError()); }, [dispatch]);

  return (
    <AuthLayout
      title="Log in"
      subtitle="Pick up where you left off."
      footer={<>New here? <NavLink to="/signup" className="text-accent hover:underline">Create an account</NavLink></>}
    >
      <form onSubmit={handleSubmit((d) => dispatch(loginUser(d)))} className="space-y-5" noValidate>
        {error && <Notice>{error === "Invalid Credentials" ? "That email and password don't match an account." : error}</Notice>}

        <div>
          <label htmlFor="emailId" className="label">Email</label>
          <input id="emailId" type="email" autoComplete="email" placeholder="you@example.com"
            className={`field ${errors.emailId ? "field-error" : ""}`} {...register("emailId")} />
          {errors.emailId && <p className="hint-error">{errors.emailId.message}</p>}
        </div>

        <div>
          <label htmlFor="password" className="label">Password</label>
          <PasswordField registration={register("password")} error={errors.password} autoComplete="current-password" />
          {errors.password && <p className="hint-error">{errors.password.message}</p>}
        </div>

        <button type="submit" className="btn btn-primary w-full" disabled={loading}>
          {loading ? <><Spinner /> Logging in</> : "Log in"}
        </button>
      </form>
    </AuthLayout>
  );
}

export default Login;
