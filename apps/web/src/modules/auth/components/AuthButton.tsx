import type { ReactNode, ButtonHTMLAttributes } from "react";

interface AuthButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  loading?: boolean;
  loadingText?: string;
  variant?: "primary" | "secondary" | "back";
  children: ReactNode;
}

export function AuthButton({
  loading,
  loadingText,
  variant = "primary",
  children,
  disabled,
  className = "",
  ...props
}: AuthButtonProps) {
  const variantClass =
    variant === "primary"
      ? "auth-btn-primary"
      : variant === "back"
        ? "auth-btn-back"
        : "auth-btn-secondary";

  return (
    <button
      className={`auth-btn ${variantClass} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? (
        <>
          <span className="btn-spinner" />
          {loadingText || children}
        </>
      ) : (
        children
      )}
    </button>
  );
}
