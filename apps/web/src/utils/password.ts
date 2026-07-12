export interface PasswordRequirement {
  label: string;
  met: boolean;
}

export interface PasswordStrength {
  score: number; // 0 to 5
  label: 'Weak' | 'Fair' | 'Good' | 'Strong' | 'Excellent';
  color: 'error' | 'warning' | 'info' | 'success';
  requirements: PasswordRequirement[];
}

export const checkPasswordStrength = (password: string): PasswordStrength => {
  const requirements = [
    { label: 'At least 8 characters', met: password.length >= 8 },
    { label: 'At least one uppercase letter (A-Z)', met: /[A-Z]/.test(password) },
    { label: 'At least one lowercase letter (a-z)', met: /[a-z]/.test(password) },
    { label: 'At least one number (0-9)', met: /\d/.test(password) },
    { label: 'At least one special character (@$!%*?&)', met: /[@$!%*?&]/.test(password) },
  ];

  const score = requirements.filter((req) => req.met).length;

  let label: PasswordStrength['label'] = 'Weak';
  let color: PasswordStrength['color'] = 'error';

  if (score === 5) {
    label = 'Excellent';
    color = 'success';
  } else if (score >= 4) {
    label = 'Strong';
    color = 'success';
  } else if (score >= 3) {
    label = 'Good';
    color = 'info';
  } else if (score >= 2) {
    label = 'Fair';
    color = 'warning';
  }

  return {
    score,
    label,
    color,
    requirements,
  };
};
