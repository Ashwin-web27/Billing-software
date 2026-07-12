import React, { useRef } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Box,
  Typography,
} from '@mui/material';
import { Printer, Download } from 'lucide-react';
import { quotationApi } from '../api/quotation.api';
import type { Quotation } from '../types/quotation';

interface PdfPreviewDialogProps {
  open: boolean;
  onClose: () => void;
  quotation: Quotation | null;
}

export const PdfPreviewDialog: React.FC<PdfPreviewDialogProps> = ({
  open,
  onClose,
  quotation,
}) => {
  const iframeRef = useRef<HTMLIFrameElement>(null);

  if (!quotation) return null;

  const pdfUrl = quotationApi.getQuotationPdfUrl(quotation.id);

  const handlePrint = () => {
    if (iframeRef.current) {
      const iframeWindow = iframeRef.current.contentWindow;
      if (iframeWindow) {
        iframeWindow.focus();
        iframeWindow.print();
      }
    }
  };

  const handleDownload = () => {
    const link = document.createElement('a');
    link.href = pdfUrl;
    link.setAttribute('download', `Quotation_${quotation.quotation_number}.pdf`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="md"
      fullWidth
      slotProps={{ paper: { sx: { borderRadius: '16px', height: '85vh' } } }}
    >
      <DialogTitle sx={{ fontWeight: 700, pb: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="h6" sx={{ fontWeight: 700 }}>
          Quotation PDF Preview: {quotation.quotation_number}
        </Typography>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button
            size="small"
            variant="outlined"
            onClick={handlePrint}
            startIcon={<Printer size={16} />}
            sx={{ borderRadius: '8px' }}
          >
            Print
          </Button>
          <Button
            size="small"
            variant="contained"
            onClick={handleDownload}
            startIcon={<Download size={16} />}
            sx={{ borderRadius: '8px' }}
          >
            Download
          </Button>
        </Box>
      </DialogTitle>
      <DialogContent sx={{ p: 0, height: '100%' }}>
        <Box sx={{ width: '100%', height: 'calc(100% - 10px)', bgcolor: '#F1F5F9' }}>
          <iframe
            ref={iframeRef}
            src={pdfUrl}
            title={`Quotation PDF ${quotation.quotation_number}`}
            width="100%"
            height="100%"
            style={{ border: 'none' }}
          />
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
};
