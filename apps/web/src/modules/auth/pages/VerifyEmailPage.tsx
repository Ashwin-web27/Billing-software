import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AlertCircle, CheckCircle2, MailCheck } from "lucide-react";
import type { FormEvent } from "react";

import { resendOtp, toApiFailure, verifyEmail } from "../api";
import { useAuthStore } from "../store";
import type { RegisterPending } from "../types";
import { AuthLayout } from "../components/AuthLayout";
import { OtpInput } from "../components/OtpInput";
import { AuthButton } from "../components/AuthButton";

export function VerifyEmailPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const pending = location.state as RegisterPending | null;
  const setSession = useAuthStore((state) => state.setSession);
  const [otp, setOtp] = useState("");
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [remaining, setRemaining] = useState(0);

  useEffect(() => {
    if (!pending?.userId) navigate("/register", { replace: true });
  }, [navigate, pending?.userId]);

  useEffect(() => {
    if (!remaining) return;
    const timer = window.setInterval(
      () => setRemaining((seconds) => Math.max(0, seconds - 1)),
      1000
    );
    return () => window.clearInterval(timer);
  }, [remaining]);

  if (!pending?.userId) return null;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(undefined);
    setBusy(true);
    try {
      const session = await verifyEmail(pending.userId, otp);
      setSession({ ...session, companies: [session.activeCompany] });
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(toApiFailure(err).message);
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    setError(undefined);
    setNotice(undefined);
    try {
      await resendOtp(pending.userId);
      setNotice("A fresh code has been sent.");
      setRemaining(60);
    } catch (err) {
      const failure = toApiFailure(err);
      setError(failure.message);
      setRemaining(Number((failure.status === 429 && 60) || 0));
    }
  };

  return (
    <AuthLayout>
      <div className="auth-form-card">
        <div className="verify-step">
          <div className="verify-icon">
            <MailCheck />
          </div>
          <h2>Check your email</h2>
          <p className="verify-description">
            Enter the six-digit code we sent to{" "}
            <span className="verify-email-highlight">{pending.emailMasked}</span>
          </p>

          {notice && (
            <div className="form-success-banner" role="status">
              <CheckCircle2 />
              <span>{notice}</span>
            </div>
          )}

          {error && (
            <div className="form-error-banner" role="alert">
              <AlertCircle />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={submit} noValidate>
            <OtpInput
              value={otp}
              onChange={setOtp}
              hasError={!!error}
              disabled={busy}
            />

            <AuthButton
              type="submit"
              loading={busy}
              loadingText="Verifying…"
              disabled={otp.length !== 6}
            >
              Verify email
            </AuthButton>
          </form>

          <div className="otp-resend">
            Didn't get a code?{" "}
            <button type="button" disabled={remaining > 0} onClick={resend}>
              {remaining ? `Resend in ${remaining}s` : "Resend code"}
            </button>
          </div>

          <p className="auth-footer-text">
            <Link to="/register">Use a different email</Link>
          </p>
        </div>
      </div>
    </AuthLayout>
  );
}
