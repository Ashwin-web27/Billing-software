import React from 'react';
import { Box, LinearProgress, Typography, Grid } from '@mui/material';
import { Check, X } from 'lucide-react';
import { checkPasswordStrength } from '../utils/password';

interface PasswordStrengthMeterProps {
  password?: string;
}

export const PasswordStrengthMeter: React.FC<PasswordStrengthMeterProps> = ({ password = '' }) => {
  if (!password) return null;

  const strength = checkPasswordStrength(password);
  
  // Calculate progress percent (0 to 100)
  const progress = (strength.score / 5) * 100;

  // Helper color mappings
  const getColorHex = (color: string) => {
    switch (color) {
      case 'success':
        return '#10B981'; // Emerald
      case 'info':
        return '#3B82F6'; // Royal blue
      case 'warning':
        return '#F59E0B'; // Amber
      case 'error':
      default:
        return '#EF4444'; // Red
    }
  };

  const activeColor = getColorHex(strength.color);

  return (
    <Box sx={{ mt: 1, mb: 1, width: '100%' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
          Password Strength
        </Typography>
        <Typography variant="caption" sx={{ fontWeight: 600, color: activeColor }}>
          {strength.label}
        </Typography>
      </Box>

      <LinearProgress
        variant="determinate"
        value={progress}
        sx={{
          height: 6,
          borderRadius: 3,
          backgroundColor: (theme) => theme.palette.divider,
          '& .MuiLinearProgress-bar': {
            borderRadius: 3,
            backgroundColor: activeColor,
          },
          mb: 1.5,
        }}
      />

      <Grid container spacing={1}>
        {strength.requirements.map((req, index) => (
          <Grid size={{ xs: 12, sm: 6 }} key={index} sx={{ display: 'flex', alignItems: 'center' }}>
            <Box
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                mr: 0.75,
                color: req.met ? 'success.main' : 'text.disabled',
              }}
            >
              {req.met ? <Check size={14} strokeWidth={3} /> : <X size={12} strokeWidth={2.5} />}
            </Box>
            <Typography
              variant="caption"
              sx={{
                color: req.met ? 'text.primary' : 'text.secondary',
                fontSize: '0.725rem',
                transition: 'color 0.2s',
              }}
            >
              {req.label}
            </Typography>
          </Grid>
        ))}
      </Grid>
    </Box>
  );
};
