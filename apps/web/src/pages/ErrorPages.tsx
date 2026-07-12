import React from 'react';
import { Box, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert, ShieldX, Compass, AlertOctagon } from 'lucide-react';
import { PrimaryButton } from '../components/Button';

// 401 UNAUTHORIZED / SESSION EXPIRED
export const UnauthorizedPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '80vh',
        padding: 4,
        textAlign: 'center',
      }}
    >
      <Box sx={{ color: 'warning.main', mb: 3 }}>
        <ShieldX size={80} strokeWidth={1.5} />
      </Box>
      <Typography variant="h2" sx={{ fontWeight: 850, mb: 1.5, letterSpacing: '-0.03em' }}>
        Session Expired
      </Typography>
      <Typography variant="body1" sx={{ color: 'text.secondary', mb: 4, maxWidth: 460 }}>
        Your credentials could not be verified or your secure session has expired. Please sign in again.
      </Typography>
      <PrimaryButton onClick={() => navigate('/login')} size="large">
        Back to Login
      </PrimaryButton>
    </Box>
  );
};

// 403 FORBIDDEN / INSUFFICIENT PERMISSIONS (Shown to STAFF on restricted routes)
export const ForbiddenPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '70vh',
        padding: 4,
        textAlign: 'center',
      }}
    >
      <Box sx={{ color: 'error.main', mb: 3 }}>
        <ShieldAlert size={80} strokeWidth={1.5} />
      </Box>
      <Typography variant="h2" sx={{ fontWeight: 850, mb: 1.5, letterSpacing: '-0.03em' }}>
        403 Unauthorized
      </Typography>
      <Typography variant="body1" sx={{ color: 'text.secondary', mb: 4, maxWidth: 460 }}>
        You do not have administrative privileges to view this page. If you believe this is a mistake, contact your company administrator.
      </Typography>
      <PrimaryButton onClick={() => navigate('/dashboard')} size="large">
        Return to Dashboard
      </PrimaryButton>
    </Box>
  );
};

// 404 NOT FOUND
export const NotFoundPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '80vh',
        padding: 4,
        textAlign: 'center',
      }}
    >
      <Box sx={{ color: 'primary.main', mb: 3 }}>
        <Compass size={80} strokeWidth={1.5} />
      </Box>
      <Typography variant="h2" sx={{ fontWeight: 850, mb: 1.5, letterSpacing: '-0.03em' }}>
        404 Not Found
      </Typography>
      <Typography variant="body1" sx={{ color: 'text.secondary', mb: 4, maxWidth: 460 }}>
        We couldn't find the page you are looking for. It might have been moved, deleted, or never existed.
      </Typography>
      <PrimaryButton onClick={() => navigate('/dashboard')} size="large">
        Back to Dashboard
      </PrimaryButton>
    </Box>
  );
};

// 500 SERVER ERROR
export const ServerErrorPage: React.FC = () => {
  return (

    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '80vh',
        padding: 4,
        textAlign: 'center',
      }}
    >
      <Box sx={{ color: 'error.main', mb: 3 }}>
        <AlertOctagon size={80} strokeWidth={1.5} />
      </Box>
      <Typography variant="h2" sx={{ fontWeight: 850, mb: 1.5, letterSpacing: '-0.03em' }}>
        500 Server Error
      </Typography>
      <Typography variant="body1" sx={{ color: 'text.secondary', mb: 4, maxWidth: 460 }}>
        The server encountered an internal error and was unable to complete your request. Please try again later.
      </Typography>
      <PrimaryButton onClick={() => window.location.reload()} size="large">
        Reload Page
      </PrimaryButton>
    </Box>
  );
};
