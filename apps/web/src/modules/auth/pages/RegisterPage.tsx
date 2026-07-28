import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import {
  User,
  Mail,
  Phone,
  Lock,
  Building2,
  FileText,
  MapPin,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  MailCheck,
} from "lucide-react";
import type { ReactNode } from "react";

import { register as registerApi, verifyEmail, resendOtp, toApiFailure } from "../api";
import { registerSchema, type RegisterFormValues } from "../schemas";
import { useAuthStore } from "../store";
import type { RegisterPending } from "../types";
import { AuthLayout } from "../components/AuthLayout";
import { FormInput } from "../components/FormInput";
import { AuthButton } from "../components/AuthButton";
import { StepIndicator } from "../components/StepIndicator";
import { OtpInput } from "../components/OtpInput";

const INDIAN_STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh",
  "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand",
  "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur",
  "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab",
  "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
  "Uttar Pradesh", "Uttarakhand", "West Bengal",
  "Andaman and Nicobar Islands", "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu", "Delhi",
  "Jammu and Kashmir", "Ladakh", "Lakshadweep", "Puducherry",
] as const;

const STEPS = ["Personal", "Business", "Review", "Verify"];

// Fields validated per step before allowing "Next"
const STEP_FIELDS: (keyof RegisterFormValues)[][] = [
  ["owner_name", "email", "password", "phone"], // Step 0
  ["company_name", "company_gstin", "company_state"], // Step 1
  [],                                           // Step 2 (review — no new validation)
  [],                                           // Step 3 (OTP — separate flow)
];

export function RegisterPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((state) => state.setSession);
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState<RegisterPending | null>(null);

  // OTP state
  const [otp, setOtp] = useState("");
  const [otpError, setOtpError] = useState<string>();
  const [otpNotice, setOtpNotice] = useState<string>();
  const [otpBusy, setOtpBusy] = useState(false);
  const [remaining, setRemaining] = useState(0);

  const {
    register: field,
    handleSubmit,
    trigger,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
  });

  // Resend cooldown timer
  useEffect(() => {
    if (!remaining) return;
    const timer = window.setInterval(
      () => setRemaining((s) => Math.max(0, s - 1)),
      1000
    );
    return () => window.clearInterval(timer);
  }, [remaining]);

  // Step navigation
  const goNext = async () => {
    const fieldsToValidate = STEP_FIELDS[step];
    if (fieldsToValidate.length > 0) {
      const valid = await trigger(fieldsToValidate);
      if (!valid) return;
    }
    setError(undefined);
    setStep((s) => s + 1);
  };

  const goBack = () => {
    setError(undefined);
    setStep((s) => s - 1);
  };

  // Registration submit (Step 2 → Step 3)
  const submit = async (values: RegisterFormValues) => {
    setError(undefined);
    try {
      const result = await registerApi(values);
      setPending(result);
      setStep(3); // Move to OTP step
    } catch (err) {
      setError(toApiFailure(err).message);
    }
  };

  // OTP verification (Step 3)
  const verifyOtp = async () => {
    if (!pending) return;
    setOtpError(undefined);
    setOtpBusy(true);
    try {
      const session = await verifyEmail(pending.userId, otp);
      setSession({ ...session, companies: [session.activeCompany] });
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setOtpError(toApiFailure(err).message);
    } finally {
      setOtpBusy(false);
    }
  };

  // Resend OTP
  const resend = async () => {
    if (!pending) return;
    setOtpError(undefined);
    setOtpNotice(undefined);
    try {
      await resendOtp(pending.userId);
      setOtpNotice("A fresh code has been sent.");
      setRemaining(60);
    } catch (err) {
      const failure = toApiFailure(err);
      setOtpError(failure.message);
      setRemaining(Number((failure.status === 429 && 60) || 0));
    }
  };

  const values = getValues();

  return (
    <AuthLayout>
      <div className="auth-form-card">
        <StepIndicator steps={STEPS} currentStep={step} />

        {step === 0 && (
          <>
            <h1>Create your account</h1>
            <p className="subtitle">Start with your personal information.</p>

            {error && (
              <div className="form-error-banner" role="alert">
                <AlertCircle />
                <span>{error}</span>
              </div>
            )}

            <FormInput
              label="Your name"
              icon={<User size={18} />}
              placeholder="John Doe"
              autoComplete="name"
              error={errors.owner_name?.message}
              registration={field("owner_name")}
            />
            <FormInput
              label="Email address"
              type="email"
              icon={<Mail size={18} />}
              placeholder="you@company.com"
              autoComplete="email"
              error={errors.email?.message}
              registration={field("email")}
            />
            <FormInput
              label="Phone (optional)"
              type="tel"
              icon={<Phone size={18} />}
              placeholder="+91 98765 43210"
              autoComplete="tel"
              error={errors.phone?.message}
              registration={field("phone")}
            />
            <FormInput
              label="Password"
              type="password"
              icon={<Lock size={18} />}
              placeholder="Min. 8 characters"
              autoComplete="new-password"
              error={errors.password?.message}
              registration={field("password")}
            />

            <div className="step-buttons">
              <AuthButton type="button" onClick={goNext}>
                Continue <ArrowRight size={16} />
              </AuthButton>
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <h1>Business details</h1>
            <p className="subtitle">Tell us about your first company.</p>

            {error && (
              <div className="form-error-banner" role="alert">
                <AlertCircle />
                <span>{error}</span>
              </div>
            )}

            <FormInput
              label="Business name"
              icon={<Building2 size={18} />}
              placeholder="Acme Corp"
              autoComplete="organization"
              error={errors.company_name?.message}
              registration={field("company_name")}
            />
            <FormInput
              label="GSTIN (optional)"
              icon={<FileText size={18} />}
              placeholder="22AAAAA0000A1Z5"
              maxLength={15}
              error={errors.company_gstin?.message}
              registration={field("company_gstin")}
            />
            <div className="form-group">
              <label>Business state</label>
              <div className={`input-wrapper ${errors.company_state ? "input-error" : ""}`}>
                <span className="input-icon"><MapPin size={18} /></span>
                <select
                  aria-label="Business state"
                  aria-invalid={!!errors.company_state}
                  {...field("company_state")}
                >
                  <option value="">Select a state…</option>
                  {INDIAN_STATES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              {errors.company_state && (
                <p className="form-error-text" role="alert">
                  <AlertCircle />
                  {errors.company_state.message}
                </p>
              )}
            </div>

            <div className="step-buttons">
              <AuthButton type="button" variant="back" onClick={goBack}>
                <ArrowLeft size={16} /> Back
              </AuthButton>
              <AuthButton type="button" onClick={goNext}>
                Continue <ArrowRight size={16} />
              </AuthButton>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <h1>Review & confirm</h1>
            <p className="subtitle">
              Make sure everything looks right before creating your account.
            </p>

            {error && (
              <div className="form-error-banner" role="alert">
                <AlertCircle />
                <span>{error}</span>
              </div>
            )}

            <div className="review-section">
              <h3>Personal Information</h3>
              <div className="review-grid">
                <div className="review-row">
                  <span className="review-label">Name</span>
                  <span className="review-value">{values.owner_name}</span>
                </div>
                <div className="review-row">
                  <span className="review-label">Email</span>
                  <span className="review-value">{values.email}</span>
                </div>
                {values.phone && (
                  <div className="review-row">
                    <span className="review-label">Phone</span>
                    <span className="review-value">{values.phone}</span>
                  </div>
                )}
              </div>

              <h3>Business Information</h3>
              <div className="review-grid">
                <div className="review-row">
                  <span className="review-label">Business</span>
                  <span className="review-value">{values.company_name}</span>
                </div>
                <div className="review-row">
                  <span className="review-label">State</span>
                  <span className="review-value">{values.company_state}</span>
                </div>
                {values.company_gstin && (
                  <div className="review-row">
                    <span className="review-label">GSTIN</span>
                    <span className="review-value">{values.company_gstin}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="step-buttons">
              <AuthButton type="button" variant="back" onClick={goBack}>
                <ArrowLeft size={16} /> Back
              </AuthButton>
              <AuthButton
                type="button"
                loading={isSubmitting}
                loadingText="Creating account…"
                onClick={handleSubmit(submit)}
              >
                Create account <ArrowRight size={16} />
              </AuthButton>
            </div>
          </>
        )}

        {step === 3 && pending && (
          <div className="verify-step">
            <div className="verify-icon">
              <MailCheck />
            </div>
            <h2>Check your email</h2>
            <p className="verify-description">
              We sent a 6-digit code to{" "}
              <span className="verify-email-highlight">{pending.emailMasked}</span>
            </p>

            {otpNotice && (
              <div className="form-success-banner" role="status">
                <CheckCircle2 />
                <span>{otpNotice}</span>
              </div>
            )}

            {otpError && (
              <div className="form-error-banner" role="alert">
                <AlertCircle />
                <span>{otpError}</span>
              </div>
            )}

            <OtpInput
              value={otp}
              onChange={setOtp}
              hasError={!!otpError}
              disabled={otpBusy}
            />

            <AuthButton
              type="button"
              loading={otpBusy}
              loadingText="Verifying…"
              disabled={otp.length !== 6}
              onClick={verifyOtp}
            >
              Verify & continue
            </AuthButton>

            <div className="otp-resend">
              Didn't get a code?{" "}
              <button type="button" disabled={remaining > 0} onClick={resend}>
                {remaining ? `Resend in ${remaining}s` : "Resend code"}
              </button>
            </div>
          </div>
        )}

        {step < 3 && (
          <p className="auth-footer-text">
            Already registered? <Link to="/login">Sign in</Link>
          </p>
        )}
      </div>
    </AuthLayout>
  );
}

/* ────────────────────────────────────────────────────────────────────
   Backward-compatible exports
   VerifyEmailPage.tsx imports { AuthCard, Field } from "./RegisterPage"
   ──────────────────────────────────────────────────────────────────── */
export { AuthCard, Field } from "../components/AuthLayout";
