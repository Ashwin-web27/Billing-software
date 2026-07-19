import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { Mail, Lock, AlertCircle } from "lucide-react";

import { login, toApiFailure } from "../api";
import { loginSchema, type LoginFormValues } from "../schemas";
import { useAuthStore } from "../store";
import { AuthLayout } from "../components/AuthLayout";
import { FormInput } from "../components/FormInput";
import { AuthButton } from "../components/AuthButton";

export function LoginPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((state) => state.setSession);
  const [error, setError] = useState<string>();
  const {
    register: field,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({ resolver: zodResolver(loginSchema) });

  const submit = async (values: LoginFormValues) => {
    setError(undefined);
    try {
      setSession(await login(values.email, values.password));
      navigate("/dashboard", { replace: true });
    } catch (err) {
      const failure = toApiFailure(err);
      if (failure.code === "EMAIL_NOT_VERIFIED" && failure.userId)
        navigate("/verify-email", {
          state: {
            userId: failure.userId,
            emailMasked: values.email,
            expiresInSeconds: 0,
            message: "",
          },
        });
      else setError(failure.message);
    }
  };

  return (
    <AuthLayout>
      <div className="auth-form-card">
        <h1>Welcome Back 👋</h1>
        <p className="subtitle">Sign in to continue managing your business.</p>

        {error && (
          <div className="form-error-banner" role="alert">
            <AlertCircle />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(submit)} noValidate autoComplete="off">
          {/* Dummy inputs to capture Chrome autofill */}
          <input type="text" name="email" style={{ position: "absolute", top: -9999, left: -9999 }} tabIndex={-1} readOnly />
          <input type="password" name="password" style={{ position: "absolute", top: -9999, left: -9999 }} tabIndex={-1} readOnly />

          <FormInput
            label="Email address"
            type="email"
            icon={<Mail size={18} />}
            placeholder="you@company.com"
            autoComplete="new-email"
            error={errors.email?.message}
            registration={field("email")}
          />

          <FormInput
            label="Password"
            type="password"
            icon={<Lock size={18} />}
            placeholder="Enter your password"
            autoComplete="new-password"
            error={errors.password?.message}
            registration={field("password")}
          />

          <div className="auth-options">
            <label className="remember-me">
              <input type="checkbox" />
              Remember me
            </label>
            <a href="#" className="forgot-link" onClick={(e) => e.preventDefault()}>
              Forgot password?
            </a>
          </div>

          <AuthButton type="submit" loading={isSubmitting} loadingText="Signing in…">
            Sign in
          </AuthButton>
        </form>

        <div className="auth-divider">or</div>

        <p className="auth-footer-text">
          New here? <Link to="/register">Create your account</Link>
        </p>
      </div>
    </AuthLayout>
  );
}
