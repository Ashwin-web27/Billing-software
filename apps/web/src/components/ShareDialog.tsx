import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Typography,
  Grid,
  Box,
  Divider,
  Stack,
} from '@mui/material';
import { Mail, MessageCircle, Download, Send } from 'lucide-react';
import { useSnackbar } from './Feedback';
import { quotationApi } from '../api/quotation.api';
import type { Quotation } from '../types/quotation';
import { PrimaryButton } from './Button';

interface ShareDialogProps {
  open: boolean;
  onClose: () => void;
  quotation: Quotation | null;
  customerEmail?: string;
  customerPhone?: string;
}

export const ShareDialog: React.FC<ShareDialogProps> = ({
  open,
  onClose,
  quotation,
  customerEmail = '',
  customerPhone = '',
}) => {
  const { showSuccess, showError } = useSnackbar();
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [emailLoading, setEmailLoading] = useState(false);
  const [whatsappLoading, setWhatsappLoading] = useState(false);

  useEffect(() => {
    if (open) {
      setEmail(customerEmail || '');
      setWhatsapp(customerPhone || '');
    }
  }, [open, customerEmail, customerPhone]);

  if (!quotation) return null;

  const handleShareEmail = async () => {
    if (!email) {
      showError('Please enter a recipient email address.');
      return;
    }
    setEmailLoading(true);
    try {
      await quotationApi.sendQuotationEmail(quotation.id, email);
      showSuccess('Quotation sent via email successfully.');
      onClose();
    } catch (err: any) {
      showError(err?.response?.data?.detail || 'Failed to send quotation email.');
    } finally {
      setEmailLoading(false);
    }
  };

  const handleShareWhatsapp = async () => {
    if (!whatsapp) {
      showError('Please enter a recipient WhatsApp number.');
      return;
    }
    setWhatsappLoading(true);
    try {
      const pdfUrl = quotationApi.getQuotationPdfUrl(quotation.id);

      // Download PDF locally
      const link = document.createElement('a');
      link.href = pdfUrl;
      link.setAttribute('download', `Quotation_${quotation.quotation_number}.pdf`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      // Redirect to WhatsApp Web chat
      const phoneDigits = whatsapp.replace(/\D/g, '');
      const messageText = `Hello,\n\nPlease find your quotation ${quotation.quotation_number} attached.`;
      const encodedText = encodeURIComponent(messageText);
      const waUrl = `https://api.whatsapp.com/send?phone=${phoneDigits}&text=${encodedText}`;
      window.open(waUrl, '_blank');

      showSuccess('PDF downloaded! Redirecting to WhatsApp where you can attach the PDF file.');
      onClose();
    } catch (err: any) {
      showError('Failed to share PDF via WhatsApp.');
    } finally {
      setWhatsappLoading(false);
    }
  };

  const handleDownloadPdf = async () => {
    try {
      const pdfUrl = quotationApi.getQuotationPdfUrl(quotation.id);
      
      // Open download in a new tab or trigger direct download
      const link = document.createElement('a');
      link.href = pdfUrl;
      link.setAttribute('download', `Quotation_${quotation.quotation_number}.pdf`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      showSuccess('Starting PDF download...');
      onClose();
    } catch (err: any) {
      showError('Failed to download PDF.');
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      slotProps={{ paper: { sx: { borderRadius: '16px' } } }}
    >
      <DialogTitle sx={{ fontWeight: 700, pb: 1 }}>
        Share Quotation: {quotation.quotation_number}
      </DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          Choose a channel to share this quotation with your client.
        </Typography>

        <Stack spacing={3}>
          {/* Email Sharing */}
          <Box>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
              <Mail size={16} /> Share via Email
            </Typography>
            <Grid container spacing={1.5} sx={{ alignItems: 'center' }}>
              <Grid size={{ xs: 12, sm: 8 }}>
                <TextField
                  fullWidth
                  size="small"
                  label="Recipient Email"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={emailLoading}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <PrimaryButton
                  fullWidth
                  onClick={handleShareEmail}
                  loading={emailLoading}
                  disabled={whatsappLoading}
                  startIcon={<Send size={16} />}
                >
                  Send Email
                </PrimaryButton>
              </Grid>
            </Grid>
          </Box>

          <Divider />

          {/* WhatsApp Sharing */}
          <Box>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
              <MessageCircle size={16} /> Share via WhatsApp
            </Typography>
            <Grid container spacing={1.5} sx={{ alignItems: 'center' }}>
              <Grid size={{ xs: 12, sm: 8 }}>
                <TextField
                  fullWidth
                  size="small"
                  label="WhatsApp Number (with Country Code)"
                  placeholder="e.g. 919876543210"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  disabled={whatsappLoading}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <PrimaryButton
                  fullWidth
                  color="success"
                  onClick={handleShareWhatsapp}
                  loading={whatsappLoading}
                  disabled={emailLoading}
                  startIcon={<MessageCircle size={16} />}
                  sx={{ bgcolor: '#22C55E', '&:hover': { bgcolor: '#16A34A' } }}
                >
                  WhatsApp
                </PrimaryButton>
              </Grid>
            </Grid>
            
            {/* Guide Box for Direct File sharing on Desktop */}
            <Box sx={{ mt: 1.5, p: 1.5, bgcolor: 'rgba(34, 197, 94, 0.08)', borderRadius: '8px', border: '1px solid rgba(34, 197, 94, 0.2)' }}>
              <Typography variant="caption" color="success.main" sx={{ display: 'block', mb: 0.5, fontWeight: 700 }}>
                💡 WhatsApp Desktop File Share Guide:
              </Typography>
              <Typography variant="caption" color="text.secondary">
                To send the actual PDF document: Clicking the button will automatically <strong>download the PDF</strong> to your computer and <strong>open WhatsApp chat</strong>. Simply drag & drop or attach the downloaded PDF file into the opened chat to send it!
              </Typography>
            </Box>
          </Box>

          <Divider />

          {/* Direct Download */}
          <Box>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
              <Download size={16} /> Save Document
            </Typography>
            <Button
              variant="outlined"
              color="primary"
              onClick={handleDownloadPdf}
              startIcon={<Download size={16} />}
              sx={{ borderRadius: '8px' }}
              disabled={emailLoading || whatsappLoading}
            >
              Download PDF Offline
            </Button>
          </Box>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={emailLoading || whatsappLoading}>
          Cancel
        </Button>
      </DialogActions>
    </Dialog>
  );
};
