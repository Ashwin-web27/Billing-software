import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";

import { login, toApiFailure } from "../api";
import { loginSchema, type LoginFormValues } from "../schemas";
import { useAuthStore } from "../store";
import { AuthCard, Field } from "./RegisterPage";

export function LoginPage() {
  const navigate = useNavigate(); const setSession = useAuthStore((state) => state.setSession);
  const [error, setError] = useState<string>();
  const { register: field, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginFormValues>({ resolver: zodResolver(loginSchema) });
  const submit = async (values: LoginFormValues) => {
    setError(undefined);
    try { setSession(await login(values.email, values.password)); navigate("/dashboard", { replace: true }); }
    catch (err) { const failure = toApiFailure(err); if (failure.code === "EMAIL_NOT_VERIFIED" && failure.userId) navigate("/verify-email", { state: { userId: failure.userId, emailMasked: values.email, expiresInSeconds: 0, message: "" } }); else setError(failure.message); }
  };
  return <AuthCard title="Welcome back" subtitle="Sign in to manage your business.">
    <form onSubmit={handleSubmit(submit)} noValidate>
      <Field label="Email address" error={errors.email?.message}><input type="email" autoComplete="email" {...field("email")} /></Field>
      <Field label="Password" error={errors.password?.message}><input type="password" autoComplete="current-password" {...field("password")} /></Field>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="primary" disabled={isSubmitting}>{isSubmitting ? "Signing in…" : "Sign in"}</button>
    </form>
    <p className="auth-footer">New here? <Link to="/register">Create an account</Link></p>
  </AuthCard>;
}
