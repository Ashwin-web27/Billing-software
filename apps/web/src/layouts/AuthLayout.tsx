import React from 'react';
import { Box, Typography, Grid, IconButton, Container } from '@mui/material';

import { Sun, Moon, Package, FileText, BarChart3, Receipt, AreaChart } from 'lucide-react';
import { useAppTheme } from '../hooks/useAppTheme';
import { SetupIllustration, AuthIllustration } from '../assets/illustrations/SVGIllustrations';
import { motion, AnimatePresence } from 'framer-motion';


interface AuthLayoutProps {
  children: React.ReactNode;
  illustrationType?: 'setup' | 'login';
}

const features = [
  {
    icon: <Package size={22} />,
    title: 'Smart Inventory tracking',
    desc: 'Real-time stock ledger, historical snapshotted logs, and automated HSN tracking.',
  },
  {
    icon: <FileText size={22} />,
    title: 'Compliant tax invoices',
    desc: 'Automated SGST, CGST, and IGST splits, quotation-to-invoice conversions.',
  },
  {
    icon: <BarChart3 size={22} />,
    title: 'Financial analytics',
    desc: 'Dynamic expense lists, daily backups, and profitability reporting dashboards.',
  },
  {
    icon: <Receipt size={22} />,
    title: 'E-Way bills ready',
    desc: 'Automated transporters verification, state border thresholds compliance checkpoints.',
  },
  {
    icon: <AreaChart size={22} />,
    title: 'WhatsApp notifications',
    desc: 'Send payment links, delivery receipts and invoices to clients instantly.',
  },
];

export const AuthLayout: React.FC<AuthLayoutProps> = ({ children, illustrationType = 'login' }) => {
  const { mode, toggleTheme } = useAppTheme();

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: 'background.default',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Theme Toggler (Top Right Corner Floating) */}
      <Box sx={{ position: 'absolute', top: 20, right: 24, zIndex: 10 }}>
        <IconButton
          onClick={toggleTheme}
          color="inherit"
          aria-label="Toggle light/dark theme"
          sx={{
            border: '1px solid',
            borderColor: 'divider',
            backgroundColor: 'background.paper',
            '&:hover': {
              backgroundColor: 'action.hover',
            },
          }}
        >
          {mode === 'light' ? <Moon size={20} /> : <Sun size={20} />}
        </IconButton>
      </Box>

      <Grid container sx={{ flexGrow: 1, minHeight: '100vh' }}>
        {/* LEFT COLUMN: Illustrations & Features List (Desktop only) */}
        <Grid
          size={{ md: 5, lg: 5.5 }}
          sx={{
            display: { xs: 'none', md: 'flex' },
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: 6,
            background: (t) =>
              t.palette.mode === 'light'
                ? 'linear-gradient(135deg, #EFF6FF 0%, #DBEAFE 100%)'
                : 'linear-gradient(135deg, #0F172A 0%, #1E1B4B 100%)',
            borderRight: '1px solid',
            borderColor: 'divider',
            position: 'relative',
          }}
        >
          {/* Logo & Headline */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Box
              sx={{
                width: 40,
                height: 40,
                borderRadius: '10px',
                background: 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#FFFFFF',
                boxShadow: '0 4px 12px rgba(37, 99, 235, 0.35)',
              }}
            >
              <Package size={22} strokeWidth={2.5} />
            </Box>
            <Typography variant="h5" sx={{ fontWeight: 800, letterSpacing: '-0.02em', color: 'text.primary' }}>
              LM Software Solutions
            </Typography>
          </Box>

          {/* Center Illustration */}
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              my: 4,
              flexGrow: 1,
              maxHeight: 320,
            }}
          >
            {illustrationType === 'setup' ? (
              <SetupIllustration height={280} />
            ) : (
              <AuthIllustration height={280} />
            )}
          </Box>

          {/* Features scrolling summary */}
          <Box>
            <Typography
              variant="h4"
              sx={{ fontWeight: 800, mb: 3, letterSpacing: '-0.03em', color: 'text.primary' }}
            >
              Enterprise Billing & Inventory Software.
            </Typography>
            
            <Box
              sx={{
                display: 'flex',
                flexDirection: 'column',
                gap: 2,
                maxHeight: 220,
                overflowY: 'auto',
                pr: 1,
                // Hide scrollbars for crispness
                '&::-webkit-scrollbar': { width: 0 },
                scrollbarWidth: 'none',
              }}
            >
              {features.map((feature, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.2 + i * 0.1, duration: 0.3 }}
                >
                  <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
                    <Box
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        p: 0.75,
                        borderRadius: '10px',
                        backgroundColor: 'primary.main',
                        color: 'primary.contrastText',
                        opacity: 0.9,
                        boxShadow: '0 2px 8px rgba(37, 99, 235, 0.2)',
                      }}
                    >
                      {feature.icon}
                    </Box>
                    <Box>
                      <Typography variant="subtitle2" sx={{ fontWeight: 700, color: 'text.primary' }}>
                        {feature.title}
                      </Typography>
                      <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block' }}>
                        {feature.desc}
                      </Typography>
                    </Box>
                  </Box>
                </motion.div>
              ))}
            </Box>
          </Box>
        </Grid>

        {/* RIGHT COLUMN: Action panels */}
        <Grid
          size={{ xs: 12, md: 7, lg: 6.5 }}
          sx={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
            p: { xs: 3, sm: 6 },
          }}
        >
          <Container maxWidth="md" sx={{ p: 0, width: '100%' }}>
            {/* Header logo for mobile */}
            <Box sx={{ display: { xs: 'flex', md: 'none' }, alignItems: 'center', gap: 1.5, mb: 4, mt: 2 }}>
              <Box
                sx={{
                  width: 36,
                  height: 36,
                  borderRadius: '8px',
                  background: 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#FFFFFF',
                }}
              >
                <Package size={18} strokeWidth={2.5} />
              </Box>
              <Typography variant="h6" sx={{ fontWeight: 800, letterSpacing: '-0.02em' }}>
                LM Software Solutions
              </Typography>
            </Box>

            <AnimatePresence mode="wait">
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.3 }}
                style={{ width: '100%' }}
              >
                {children}
              </motion.div>
            </AnimatePresence>
          </Container>
        </Grid>
      </Grid>
    </Box>
  );
};
