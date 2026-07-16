import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import type { ReactNode } from "react";

import { register, toApiFailure } from "../api";
import { registerSchema, type RegisterFormValues } from "../schemas";

export function RegisterPage() {
  const navigate = useNavigate();
  const [error, setError] = useState<string>();
  const { register: field, handleSubmit, formState: { errors, isSubmitting } } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
  });

  const submit = async (values: RegisterFormValues) => {
    setError(undefined);
    try {
      const pending = await register(values);
      navigate("/verify-email", { state: pending });
    } catch (err) {
      setError(toApiFailure(err).message);
    }
  };

  return <AuthCard title="Create your business account" subtitle="Start with your first company. You can add or switch businesses later.">
    <form onSubmit={handleSubmit(submit)} noValidate>
      <div className="auth-grid">
        <Field label="Your name" error={errors.owner_name?.message}><input autoComplete="name" {...field("owner_name")} /></Field>
        <Field label="Email address" error={errors.email?.message}><input type="email" autoComplete="email" {...field("email")} /></Field>
        <Field label="Password" error={errors.password?.message}><input type="password" autoComplete="new-password" {...field("password")} /></Field>
        <Field label="Phone (optional)" error={errors.phone?.message}><input type="tel" autoComplete="tel" {...field("phone")} /></Field>
        <Field label="Business name" error={errors.company_name?.message}><input autoComplete="organization" {...field("company_name")} /></Field>
        <Field label="Business state" error={errors.company_state?.message}><input placeholder="e.g. Maharashtra" {...field("company_state")} /></Field>
        <Field label="GSTIN (optional)" error={errors.company_gstin?.message}><input maxLength={15} {...field("company_gstin")} /></Field>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="primary" disabled={isSubmitting}>{isSubmitting ? "Creating account…" : "Create account"}</button>
    </form>
    <p className="auth-footer">Already registered? <Link to="/login">Sign in</Link></p>
  </AuthCard>;
}

export function AuthCard({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return <main className="auth-shell"><section className="auth-card"><p className="brand">Ledgerly</p><h1>{title}</h1><p className="subtitle">{subtitle}</p>{children}</section></main>;
}

export function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return <label className="field"><span>{label}</span>{children}{error && <small role="alert">{error}</small>}</label>;
}
