import { useState, useEffect } from "react";
import { X, Send, Mail, MessageSquare, AlertCircle } from "lucide-react";
import { sendNotification } from "../api";
import { AuthButton } from "./AuthButton";

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  channel: "email" | "whatsapp";
  defaultRecipient: string;
  documentType: string;
  documentId: string;
  onSuccess?: () => void;
}

export function ShareModal({
  isOpen,
  onClose,
  channel,
  defaultRecipient,
  documentType,
  documentId,
  onSuccess,
}: ShareModalProps) {
  const [recipient, setRecipient] = useState(defaultRecipient);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string>();
  const [success, setSuccess] = useState<string>();

  useEffect(() => {
    setRecipient(defaultRecipient);
    setError(undefined);
    setSuccess(undefined);
  }, [defaultRecipient, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipient.trim()) {
      setError(`Please enter a valid ${channel === "email" ? "email address" : "phone number"}`);
      return;
    }

    if (channel === "email") {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(recipient.trim())) {
        setError("Please enter a valid email address.");
        return;
      }
    } else {
      // Validate phone number has digits and length
      const cleaned = recipient.replace(/\D/g, "");
      if (cleaned.length < 8) {
        setError("Please enter a valid phone number with country code.");
        return;
      }
    }

    setSubmitting(true);
    setError(undefined);
    setSuccess(undefined);

    try {
      await sendNotification({
        channel,
        recipient: recipient.trim(),
        document_type: documentType,
        document_id: documentId,
      });
      setSuccess(`${documentType.replace("_", " ").toUpperCase()} share queued via ${channel === "email" ? "Email" : "WhatsApp"}!`);
      if (onSuccess) {
        onSuccess();
      }
      setTimeout(() => {
        onClose();
      }, 2000);
    } catch (err: any) {
      setError(err.response?.data?.detail?.message || `Failed to share via ${channel}.`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" style={{ zIndex: 9999 }}>
      <div className="modal-content" style={{ maxWidth: 450 }}>
        <div className="modal-header">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {channel === "email" ? (
              <Mail className="text-primary" size={20} style={{ color: "var(--primary)" }} />
            ) : (
              <MessageSquare className="text-success" size={20} style={{ color: "#22C55E" }} />
            )}
            <h3>Share via {channel === "email" ? "Email" : "WhatsApp"}</h3>
          </div>
          <button className="modal-close" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {error && (
              <div className="form-error-banner" style={{ margin: 0 }}>
                <AlertCircle />
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div style={{
                padding: "12px",
                backgroundColor: "#F0FDF4",
                border: "1px solid #BBF7D0",
                color: "#16A34A",
                borderRadius: "6px",
                fontSize: "0.9rem",
                display: "flex",
                alignItems: "center",
                gap: "8px"
              }}>
                <span>✓</span>
                <span>{success}</span>
              </div>
            )}

            <div className="form-group" style={{ margin: 0 }}>
              <label>
                {channel === "email" ? "Recipient Email" : "Recipient Phone Number"}
              </label>
              <div className="input-wrapper" style={{ marginTop: 6 }}>
                <input
                  type={channel === "email" ? "email" : "text"}
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  placeholder={channel === "email" ? "customer@example.com" : "919175708031 (with country code)"}
                  disabled={submitting || !!success}
                  autoFocus
                />
              </div>
              <p style={{ fontSize: "0.75rem", color: "var(--muted)", marginTop: 4 }}>
                {channel === "email"
                  ? "Pre-fills customer contact if registered."
                  : "Include country code without + or spaces (e.g. 919175708031)."}
              </p>
            </div>
          </div>

          <div className="modal-footer" style={{ marginTop: 12 }}>
            <AuthButton
              type="button"
              variant="secondary"
              onClick={onClose}
              style={{ width: "auto" }}
              disabled={submitting}
            >
              Cancel
            </AuthButton>
            <AuthButton
              type="submit"
              loading={submitting}
              style={{ width: "auto" }}
              disabled={!!success}
            >
              <Send size={14} style={{ marginRight: 6 }} /> Send
            </AuthButton>
          </div>
        </form>
      </div>
    </div>
  );
}
