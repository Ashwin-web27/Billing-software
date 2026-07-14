import React, { createContext, useContext, useState, useCallback } from 'react';
import type { ReactNode } from 'react';
import {
  Backdrop,
  CircularProgress,
  Dialog as MuiDialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  Snackbar,
  Alert,
  Skeleton,
  Box,
  Typography,
} from '@mui/material';
import type { AlertColor } from '@mui/material';
import { PrimaryButton, SecondaryButton } from './Button';


// ============================================================================
// LOADING OVERLAY
// ============================================================================

interface LoadingOverlayProps {
  open: boolean;
  message?: string;
}

export const LoadingOverlay: React.FC<LoadingOverlayProps> = ({ open, message = 'Processing...' }) => {
  return (
    <Backdrop
      sx={{
        color: '#FFFFFF',
        zIndex: (theme) => theme.zIndex.drawer + 999,
        backgroundColor: 'rgba(15, 23, 42, 0.65)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        flexDirection: 'column',
        gap: 2,
      }}
      open={open}
    >
      <CircularProgress color="primary" size={50} thickness={4.5} />
      {message && (
        <Typography variant="body1" sx={{ fontWeight: 600, letterSpacing: '0.02em' }}>
          {message}
        </Typography>
      )}
    </Backdrop>
  );
};

// SKELETON LOADER CONTAINER FOR PAGES
export const PageSkeleton: React.FC = () => {
  return (
    <Box sx={{ width: '100%', p: 3 }}>
      <Skeleton variant="text" width="40%" height={40} sx={{ mb: 1, borderRadius: '8px' }} />
      <Skeleton variant="text" width="20%" height={24} sx={{ mb: 4, borderRadius: '8px' }} />
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 3 }}>
        {Array(3)
          .fill(null)
          .map((_, i) => (
            <Box key={i} sx={{ p: 3, border: '1px solid', borderColor: 'divider', borderRadius: '18px' }}>
              <Skeleton variant="circular" width={40} height={40} sx={{ mb: 2 }} />
              <Skeleton variant="rectangular" width="100%" height={20} sx={{ mb: 1.5, borderRadius: '4px' }} />
              <Skeleton variant="rectangular" width="80%" height={16} sx={{ borderRadius: '4px' }} />
            </Box>
          ))}
      </Box>
    </Box>
  );
};

// ============================================================================
// DIALOG
// ============================================================================

interface DialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmText?: string;
  cancelText?: string;
  onConfirm: () => void;
  onCancel: () => void;
  loading?: boolean;
}

export const Dialog: React.FC<DialogProps> = ({
  open,
  title,
  description,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  onConfirm,
  onCancel,
  loading = false,
}) => {
  return (
    <MuiDialog
      open={open}
      onClose={loading ? undefined : onCancel}
      aria-labelledby="dialog-title"
      aria-describedby="dialog-description"
      slotProps={{
        backdrop: {
          style: {
            backdropFilter: 'blur(3px)',
            backgroundColor: 'rgba(15, 23, 42, 0.4)',
          },
        },
      }}
    >
      <DialogTitle id="dialog-title" sx={{ fontWeight: 700, pt: 3, px: 3 }}>
        {title}
      </DialogTitle>
      <DialogContent sx={{ px: 3, pb: 1 }}>
        <DialogContentText id="dialog-description">
          {description}
        </DialogContentText>
      </DialogContent>
      <DialogActions sx={{ p: 3, gap: 1.5 }}>
        <SecondaryButton onClick={onCancel} disabled={loading}>
          {cancelText}
        </SecondaryButton>
        <PrimaryButton onClick={onConfirm} loading={loading}>
          {confirmText}
        </PrimaryButton>
      </DialogActions>
    </MuiDialog>
  );
};

// ============================================================================
// SNACKBAR / TOAST SYSTEM
// ============================================================================

interface SnackbarContextType {
  showSnackbar: (message: string, severity?: AlertColor) => void;
  showSuccess: (message: string) => void;
  showError: (message: string) => void;
  showWarning: (message: string) => void;
  showInfo: (message: string) => void;
}

const SnackbarContext = createContext<SnackbarContextType | undefined>(undefined);

export const SnackbarProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [severity, setSeverity] = useState<AlertColor>('info');

  const showSnackbar = useCallback((msg: string, sev: AlertColor = 'info') => {
    setMessage(msg);
    setSeverity(sev);
    setOpen(true);
  }, []);

  const showSuccess = useCallback((msg: string) => showSnackbar(msg, 'success'), [showSnackbar]);
  const showError = useCallback((msg: string) => showSnackbar(msg, 'error'), [showSnackbar]);
  const showWarning = useCallback((msg: string) => showSnackbar(msg, 'warning'), [showSnackbar]);
  const showInfo = useCallback((msg: string) => showSnackbar(msg, 'info'), [showSnackbar]);

  const handleClose = (_event?: React.SyntheticEvent | Event, reason?: string) => {
    if (reason === 'clickaway') return;
    setOpen(false);
  };

  return (
    <SnackbarContext.Provider value={{ showSnackbar, showSuccess, showError, showWarning, showInfo }}>
      {children}
      <Snackbar
        open={open}
        autoHideDuration={4000}
        onClose={handleClose}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        sx={{ bottom: { xs: 16, sm: 24 }, right: { xs: 16, sm: 24 } }}
      >
        <Alert
          onClose={handleClose}
          severity={severity}
          variant="filled"
          sx={{
            borderRadius: '14px',
            width: '100%',
            fontWeight: 600,
            boxShadow: '0 8px 16px rgba(0,0,0,0.12)',
          }}
        >
          {message}
        </Alert>
      </Snackbar>
    </SnackbarContext.Provider>
  );
};

export const useSnackbar = () => {
  const context = useContext(SnackbarContext);
  if (!context) {
    throw new Error('useSnackbar must be used within a SnackbarProvider');
  }
  return context;
};
