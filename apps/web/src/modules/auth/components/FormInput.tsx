import { useState } from "react";
import { Eye, EyeOff, AlertCircle } from "lucide-react";
import type { ReactNode } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";

interface FormInputProps {
  label: string;
  type?: string;
  icon?: ReactNode;
  placeholder?: string;
  error?: string;
  registration?: UseFormRegisterReturn;
  autoComplete?: string;
  maxLength?: number;
  value?: string;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  disabled?: boolean;
}

export function FormInput({
  label,
  type = "text",
  icon,
  placeholder,
  error,
  registration,
  autoComplete,
  maxLength,
  value,
  onChange,
  disabled,
}: FormInputProps) {
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = type === "password";
  const inputType = isPassword ? (showPassword ? "text" : "password") : type;

  return (
    <div className="form-group">
      <label>{label}</label>
      <div
        className={`input-wrapper ${isPassword ? "has-icon-right" : ""} ${error ? "input-error" : ""}`}
      >
        {icon && <span className="input-icon">{icon}</span>}
        <input
          type={inputType}
          placeholder={placeholder}
          autoComplete={autoComplete}
          maxLength={maxLength}
          aria-label={label}
          aria-invalid={!!error}
          disabled={disabled}
          {...(registration ? registration : { value, onChange })}
        />
        {isPassword && (
          <button
            type="button"
            className="input-icon-right"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            tabIndex={-1}
          >
            {showPassword ? <EyeOff /> : <Eye />}
          </button>
        )}
      </div>
      {error && (
        <p className="form-error-text" role="alert">
          <AlertCircle />
          {error}
        </p>
      )}
    </div>
  );
}
