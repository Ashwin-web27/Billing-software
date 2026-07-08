import React from 'react';
import { Card, Box, Typography } from '@mui/material';
import type { CardProps } from '@mui/material';
import { motion } from 'framer-motion';
import { ShieldAlert, Inbox } from 'lucide-react';
import { PrimaryButton } from './Button';

interface PremiumCardProps extends CardProps {
  hoverEffect?: boolean;
  delay?: number;
}

export const PremiumCard: React.FC<PremiumCardProps> = ({
  children,
  hoverEffect = false,
  delay = 0,
  sx = {},
  ...props
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay, ease: [0.16, 1, 0.3, 1] }}
      whileHover={hoverEffect ? { y: -4, boxShadow: '0px 12px 24px rgba(15, 23, 42, 0.08)' } : undefined}
      style={{ width: '100%' }}
    >
      <Card
        sx={{
          backgroundColor: 'background.paper',
          border: '1px solid',
          borderColor: 'divider',
          ...sx,
        }}
        {...props}
      >
        {children}
      </Card>
    </motion.div>
  );
};


interface EmptyStateProps {
  title: string;
  description: string;
  actionText?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  actionText,
  onAction,
  icon,
}) => {
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 6,
        textAlign: 'center',
        borderRadius: '18px',
        backgroundColor: 'background.paper',
        border: '1px dashed',
        borderColor: 'divider',
        minHeight: 280,
      }}
    >
      <Box sx={{ mb: 2, color: 'text.disabled', display: 'flex', justifyContent: 'center' }}>
        {icon || <Inbox size={48} strokeWidth={1.5} />}
      </Box>
      <Typography variant="h5" sx={{ mb: 1, fontWeight: 700 }}>
        {title}
      </Typography>
      <Typography variant="body2" sx={{ color: 'text.secondary', mb: 3, maxWidth: 400 }}>
        {description}
      </Typography>
      {actionText && onAction && (
        <PrimaryButton onClick={onAction}>
          {actionText}
        </PrimaryButton>
      )}
    </Box>
  );
};

interface ErrorStateProps {
  title?: string;
  description: string;
  actionText?: string;
  onAction?: () => void;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'Something went wrong',
  description,
  actionText = 'Try Again',
  onAction,
}) => {
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 6,
        textAlign: 'center',
        borderRadius: '18px',
        backgroundColor: 'background.paper',
        border: '1px solid',
        borderColor: 'error.light',
        minHeight: 240,
      }}
    >
      <Box sx={{ mb: 2, color: 'error.main', display: 'flex', justifyContent: 'center' }}>
        <ShieldAlert size={48} strokeWidth={1.5} />
      </Box>
      <Typography variant="h5" color="error.dark" sx={{ mb: 1, fontWeight: 700 }}>
        {title}
      </Typography>
      <Typography variant="body2" sx={{ color: 'text.secondary', mb: 3, maxWidth: 400 }}>
        {description}
      </Typography>
      {actionText && onAction && (
        <PrimaryButton color="error" onClick={onAction}>
          {actionText}
        </PrimaryButton>
      )}
    </Box>
  );
};
