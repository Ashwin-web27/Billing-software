import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertCircle, CheckCircle2, KeyRound, Mail, ArrowLeft, ShieldCheck } from "lucide-react";
import type { FormEvent } from "react";

import { forgotPassword, resetPassword, toApiFailure } from "../api";
import { AuthLayout } from "../components/AuthLayout";
import { FormInput } from "../components/FormInput";
import { OtpInput } from "../components/OtpInput";
import { AuthButton } from "../components/AuthButton";

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [emailMasked, setEmailMasked] = useState("");
  
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [countdown, setCountdown] = useState(0);

  useEffect(() => {
    if (!countdown) return;
    const timer = window.setInterval(
      () => setCountdown((sec) => Math.max(0, sec - 1)),
      1000
    );
    return () => window.clearInterval(timer);
  }, [countdown]);

  // Handle redirect on success screen
  useEffect(() => {
    if (step !== 3) return;
    const timer = setTimeout(() => {
      navigate("/login");
    }, 4000);
    return () => clearTimeout(timer);
  }, [step, navigate]);

  const handleRequestCode = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }

    setError(undefined);
    setBusy(true);
    try {
      const res = await forgotPassword(email.trim());
      setEmailMasked(res.emailMasked);
      setNotice("Password reset code sent to your email.");
      setStep(2);
      setCountdown(60);
    } catch (err) {
      setError(toApiFailure(err).message);
    } finally {
      setBusy(false);
    }
  };

  const handleResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (otp.length !== 6) {
      setError("Please enter the 6-digit verification code.");
      return;
    }
    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    setError(undefined);
    setBusy(true);
    try {
      await resetPassword({
        email: email.trim(),
        otp,
        newPassword,
      });
      setStep(3);
    } catch (err) {
      setError(toApiFailure(err).message);
    } finally {
      setBusy(false);
    }
  };

  const handleResendCode = async () => {
    setError(undefined);
    setNotice(undefined);
    try {
      const res = await forgotPassword(email.trim());
      setNotice("A fresh password reset code has been sent.");
      setCountdown(60);
    } catch (err) {
      setError(toApiFailure(err).message);
    }
  };

  return (
    <AuthLayout>
      <div className="auth-form-card">
        {step === 1 && (
          <div>
            <h2>Forgot Password</h2>
            <p className="auth-subtitle">
              Enter your email address and we'll send you a 6-digit code to reset your password.
            </p>

            {error && (
              <div className="form-error-banner" role="alert" style={{ marginBottom: 16 }}>
                <AlertCircle size={16} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleRequestCode} noValidate>
              <div className="form-group" style={{ marginBottom: 20 }}>
                <FormInput
                  label="Email address"
                  type="email"
                  icon={<Mail size={18} />}
                  placeholder="you@company.com"
                  value={email}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEmail(e.target.value)}
                  disabled={busy}
                />
              </div>

              <AuthButton type="submit" loading={busy} loadingText="Sending code…">
                Send Reset Code
              </AuthButton>
            </form>

            <p className="auth-footer-text" style={{ marginTop: 24 }}>
              <Link to="/login" className="back-link" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <ArrowLeft size={16} /> Back to Sign In
              </Link>
            </p>
          </div>
        )}

        {step === 2 && (
          <div className="verify-step">
            <div className="verify-icon">
              <KeyRound />
            </div>
            <h2>Reset Password</h2>
            <p className="verify-description">
              Enter the 6-digit code sent to <span className="verify-email-highlight">{emailMasked}</span> and choose a new password.
            </p>

            {notice && (
              <div className="form-success-banner" role="status" style={{ marginBottom: 16 }}>
                <CheckCircle2 size={16} />
                <span>{notice}</span>
              </div>
            )}

            {error && (
              <div className="form-error-banner" role="alert" style={{ marginBottom: 16 }}>
                <AlertCircle size={16} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleResetPassword} noValidate>
              <div style={{ marginBottom: 24, display: "flex", flexDirection: "column", alignItems: "center" }}>
                <OtpInput
                  value={otp}
                  onChange={setOtp}
                  hasError={!!error}
                  disabled={busy}
                />
              </div>

              <div className="form-group" style={{ marginBottom: 20, textAlign: "left" }}>
                <FormInput
                  label="New Password"
                  type="password"
                  icon={<Mail size={18} style={{ opacity: 0 }} />} // placeholder spacer matching FormInput signature
                  placeholder="At least 8 characters"
                  value={newPassword}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNewPassword(e.target.value)}
                  disabled={busy}
                />
              </div>

              <AuthButton
                type="submit"
                loading={busy}
                loadingText="Resetting…"
                disabled={otp.length !== 6 || newPassword.length < 8}
              >
                Reset Password
              </AuthButton>
            </form>

            <div className="otp-resend" style={{ marginTop: 16 }}>
              Didn't get a code?{" "}
              <button type="button" disabled={countdown > 0} onClick={handleResendCode} style={{ background: "none", border: "none", color: countdown > 0 ? "var(--muted)" : "var(--primary)", fontWeight: 600, cursor: countdown > 0 ? "default" : "pointer" }}>
                {countdown ? `Resend in ${countdown}s` : "Resend code"}
              </button>
            </div>

            <p className="auth-footer-text" style={{ marginTop: 24 }}>
              <button
                onClick={() => setStep(1)}
                style={{ background: "none", border: "none", color: "var(--primary)", fontSize: "0.875rem", fontWeight: 600, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}
              >
                <ArrowLeft size={16} /> Use a different email
              </button>
            </p>
          </div>
        )}

        {step === 3 && (
          <div className="verify-step" style={{ padding: "20px 0" }}>
            <div className="verify-icon" style={{ backgroundColor: "#DCFCE7", color: "#15803D" }}>
              <ShieldCheck size={32} />
            </div>
            <h2>Password Reset Successful</h2>
            <p className="verify-description" style={{ marginBottom: 24 }}>
              Your password has been changed successfully. You will be redirected to the sign in page in a few seconds...
            </p>

            <AuthButton onClick={() => navigate("/login")}>
              Go to Sign In
            </AuthButton>
          </div>
        )}
      </div>
    </AuthLayout>
  );
}
