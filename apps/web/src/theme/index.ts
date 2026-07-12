import { createTheme } from '@mui/material/styles';
import type { Theme } from '@mui/material/styles';

const baseTypography = {
  fontFamily: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  h1: {
    fontWeight: 800,
    fontSize: '2.5rem',
    lineHeight: 1.2,
    letterSpacing: '-0.02em',
  },
  h2: {
    fontWeight: 700,
    fontSize: '2rem',
    lineHeight: 1.25,
    letterSpacing: '-0.015em',
  },
  h3: {
    fontWeight: 700,
    fontSize: '1.625rem',
    lineHeight: 1.3,
    letterSpacing: '-0.01em',
  },
  h4: {
    fontWeight: 600,
    fontSize: '1.25rem',
    lineHeight: 1.35,
  },
  h5: {
    fontWeight: 600,
    fontSize: '1rem',
    lineHeight: 1.4,
  },
  h6: {
    fontWeight: 600,
    fontSize: '0.875rem',
    lineHeight: 1.4,
  },
  body1: {
    fontSize: '0.975rem',
    lineHeight: 1.5,
  },
  body2: {
    fontSize: '0.875rem',
    lineHeight: 1.53,
  },
  button: {
    fontWeight: 600,
    textTransform: 'none' as const,
    fontSize: '0.875rem',
  },
};

const componentsConfig = {
  MuiButton: {
    styleOverrides: {
      root: {
        borderRadius: 18,
        padding: '10px 24px',
        fontWeight: 600,
        boxShadow: 'none',
        transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
        '&:hover': {
          transform: 'translateY(-1px)',
          boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
        },
        '&:active': {
          transform: 'translateY(0)',
        },
      },
      containedPrimary: {
        background: 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)',
        color: '#FFFFFF',
        '&:hover': {
          background: 'linear-gradient(135deg, #1D4ED8 0%, #1E40AF 100%)',
          boxShadow: '0 4px 20px rgba(37, 99, 235, 0.35)',
        },
      },
      containedSecondary: {
        background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
        color: '#FFFFFF',
        '&:hover': {
          background: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
          boxShadow: '0 4px 20px rgba(16, 185, 129, 0.35)',
        },
      },
    },
  },
  MuiCard: {
    styleOverrides: {
      root: {
        borderRadius: 18,
        backgroundImage: 'none',
        transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
      },
    },
  },
  MuiOutlinedInput: {
    styleOverrides: {
      root: {
        borderRadius: 18,
        transition: 'all 0.2s ease-in-out',
        '&:hover .MuiOutlinedInput-notchedOutline': {
          borderColor: '#94A3B8',
        },
        '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
          borderWidth: '2px',
        },
      },
    },
  },
  MuiDialog: {
    styleOverrides: {
      paper: {
        borderRadius: 18,
        padding: 8,
      },
    },
  },
};

export const lightTheme: Theme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: '#2563EB', // Royal Blue
      light: '#3B82F6',
      dark: '#1D4ED8',
      contrastText: '#FFFFFF',
    },
    secondary: {
      main: '#10B981', // Emerald Green
      light: '#34D399',
      dark: '#059669',
      contrastText: '#FFFFFF',
    },
    success: {
      main: '#10B981',
      light: '#A7F3D0',
      dark: '#065F46',
    },
    warning: {
      main: '#F59E0B', // Amber
      light: '#FDE68A',
      dark: '#B45309',
    },
    error: {
      main: '#EF4444', // Red
      light: '#FCA5A5',
      dark: '#B91C1C',
    },
    background: {
      default: '#F9FAFB', // Soft White
      paper: '#FFFFFF',   // Card White
    },
    text: {
      primary: '#0F172A', // Slate 900
      secondary: '#475569', // Slate 600
    },
    divider: '#E2E8F0',
  },
  typography: baseTypography,
  shadows: [
    'none',
    '0px 1px 2px rgba(15, 23, 42, 0.05)',
    '0px 2px 4px rgba(15, 23, 42, 0.05)',
    '0px 4px 8px rgba(15, 23, 42, 0.05)',
    '0px 8px 16px rgba(15, 23, 42, 0.06)',
    '0px 12px 24px rgba(15, 23, 42, 0.07)',
    '0px 16px 32px rgba(15, 23, 42, 0.08)',
    ...Array(18).fill('0px 20px 40px rgba(15, 23, 42, 0.1)'),
  ] as any,
  components: componentsConfig,
});

export const darkTheme: Theme = createTheme({
  palette: {
    mode: 'dark',
    primary: {
      main: '#3B82F6', // Royal Blue Lightened for Dark Mode
      light: '#60A5FA',
      dark: '#2563EB',
      contrastText: '#FFFFFF',
    },
    secondary: {
      main: '#10B981', // Emerald Green
      light: '#34D399',
      dark: '#059669',
      contrastText: '#000000',
    },
    success: {
      main: '#10B981',
      light: '#065F46',
      dark: '#A7F3D0',
    },
    warning: {
      main: '#F59E0B',
      light: '#B45309',
      dark: '#FDE68A',
    },
    error: {
      main: '#EF4444',
      light: '#B91C1C',
      dark: '#FCA5A5',
    },
    background: {
      default: '#0F172A', // Dark Gray/Slate 900
      paper: '#1E293B',   // Dark Slate 800
    },
    text: {
      primary: '#F8FAFC', // Slate 50
      secondary: '#94A3B8', // Slate 400
    },
    divider: '#334155',
  },
  typography: baseTypography,
  shadows: [
    'none',
    '0px 1px 2px rgba(0, 0, 0, 0.2)',
    '0px 2px 4px rgba(0, 0, 0, 0.2)',
    '0px 4px 8px rgba(0, 0, 0, 0.25)',
    '0px 8px 16px rgba(0, 0, 0, 0.3)',
    '0px 12px 24px rgba(0, 0, 0, 0.35)',
    '0px 16px 32px rgba(0, 0, 0, 0.4)',
    ...Array(18).fill('0px 20px 40px rgba(0, 0, 0, 0.45)'),
  ] as any,
  components: {
    ...componentsConfig,
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 18,
          transition: 'all 0.2s ease-in-out',
          '&:hover .MuiOutlinedInput-notchedOutline': {
            borderColor: '#475569',
          },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
            borderWidth: '2px',
          },
        },
      },
    },
  },
});
