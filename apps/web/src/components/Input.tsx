import { forwardRef, useState } from 'react';
import { TextField as MuiTextField, IconButton, InputAdornment } from '@mui/material';
import type { TextFieldProps } from '@mui/material';
import { Eye, EyeOff } from 'lucide-react';


export const InputField = forwardRef<HTMLDivElement, TextFieldProps>((props, ref) => {
  return (
    <MuiTextField
      fullWidth
      variant="outlined"
      margin="normal"
      ref={ref}
      {...props}
      slotProps={{
        inputLabel: {
          shrink: true,
        },
      }}
    />
  );
});

InputField.displayName = 'InputField';

interface PasswordFieldProps extends Omit<TextFieldProps, 'type'> {
  showPasswordToggle?: boolean;
}

export const PasswordField = forwardRef<HTMLDivElement, PasswordFieldProps>(
  ({ showPasswordToggle = true, ...props }, ref) => {
    const [showPassword, setShowPassword] = useState(false);

    const togglePasswordVisibility = () => {
      setShowPassword((prev) => !prev);
    };

    return (
      <InputField
        type={showPassword ? 'text' : 'password'}
        ref={ref}
        slotProps={{
          input: {
            endAdornment: showPasswordToggle && (
              <InputAdornment position="end">
                <IconButton
                  onClick={togglePasswordVisibility}
                  onMouseDown={(e) => e.preventDefault()}
                  edge="end"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </IconButton>
              </InputAdornment>
            ),
          },
        }}
        {...props}
      />
    );
  }
);

PasswordField.displayName = 'PasswordField';
