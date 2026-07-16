import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import type { FormEvent } from "react";

import { resendOtp, toApiFailure, verifyEmail } from "../api";
import { useAuthStore } from "../store";
import type { RegisterPending } from "../types";
import { AuthCard, Field } from "./RegisterPage";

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
    const timer = window.setInterval(() => setRemaining((seconds) => Math.max(0, seconds - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [remaining]);
  if (!pending?.userId) return null;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(undefined); setBusy(true);
    try {
      const session = await verifyEmail(pending.userId, otp);
      setSession({ ...session, companies: [session.activeCompany] });
      navigate("/dashboard", { replace: true });
    } catch (err) { setError(toApiFailure(err).message); } finally { setBusy(false); }
  };
  const resend = async () => {
    setError(undefined); setNotice(undefined);
    try { await resendOtp(pending.userId); setNotice("A fresh code has been sent."); setRemaining(60); }
    catch (err) { const failure = toApiFailure(err); setError(failure.message); setRemaining(Number((failure.status === 429 && 60) || 0)); }
  };

  return <AuthCard title="Check your email" subtitle={`Enter the six-digit code we sent to ${pending.emailMasked}.`}>
    <form onSubmit={submit} noValidate>
      <Field label="Verification code" error={error}><input aria-label="Verification code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoFocus value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, ""))} /></Field>
      {notice && <p className="form-notice" role="status">{notice}</p>}
      <button className="primary" disabled={busy || otp.length !== 6}>{busy ? "Verifying..." : "Verify email"}</button>
    </form>
    <p className="auth-footer">Didn't get a code? <button className="link-button" disabled={remaining > 0} onClick={resend}>{remaining ? `Resend in ${remaining}s` : "Resend code"}</button></p>
    <p className="auth-footer"><Link to="/register">Use a different email</Link></p>
  </AuthCard>;
}
