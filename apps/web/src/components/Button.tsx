import React from 'react';
import { Button, CircularProgress } from '@mui/material';
import type { ButtonProps } from '@mui/material';
import { motion } from 'framer-motion';

interface CustomButtonProps extends ButtonProps {
  loading?: boolean;
  animate?: boolean;
  [key: string]: any;
}

export const PrimaryButton: React.FC<CustomButtonProps> = ({
  children,
  loading = false,
  disabled = false,
  animate = true,
  ...props
}) => {
  const content = loading ? (
    <CircularProgress size={20} color="inherit" />
  ) : (
    children
  );

  if (!animate) {
    return (
      <Button
        variant="contained"
        color="primary"
        disabled={disabled || loading}
        {...props}
      >
        {content}
      </Button>
    );
  }

  return (
    <motion.div
      style={{ display: props.fullWidth ? 'block' : 'inline-block', width: props.fullWidth ? '100%' : 'auto' }}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      transition={{ type: 'spring', stiffness: 400, damping: 15 }}
    >
      <Button
        variant="contained"
        color="primary"
        disabled={disabled || loading}
        {...props}
      >
        {content}
      </Button>
    </motion.div>
  );
};

export const SecondaryButton: React.FC<CustomButtonProps> = ({
  children,
  loading = false,
  disabled = false,
  animate = true,
  ...props
}) => {
  const content = loading ? (
    <CircularProgress size={20} color="inherit" />
  ) : (
    children
  );

  if (!animate) {
    return (
      <Button
        variant="contained"
        color="secondary"
        disabled={disabled || loading}
        {...props}
      >
        {content}
      </Button>
    );
  }

  return (
    <motion.div
      style={{ display: props.fullWidth ? 'block' : 'inline-block', width: props.fullWidth ? '100%' : 'auto' }}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      transition={{ type: 'spring', stiffness: 400, damping: 15 }}
    >
      <Button
        variant="contained"
        color="secondary"
        disabled={disabled || loading}
        {...props}
      >
        {content}
      </Button>
    </motion.div>
  );
};
