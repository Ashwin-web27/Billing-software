import React, { useState, useEffect, useRef } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Box,
  Tabs,
  Tab,
  Grid,
  MenuItem,
  FormControlLabel,
  Checkbox,
  Typography,
  CardContent,
  Avatar,
  Divider,
  LinearProgress,
} from '@mui/material';
import {
  Building2,
  MapPin,
  Landmark,
  FileText,
  Percent,
  Palette,
  Sliders,
  Lock,
  CreditCard,
  Upload,
  Save,


  Clock,
  User,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useCompany, useUpdateCompany, useUploadCompanyFile } from '../hooks/useCompany';
import { useSnackbar } from '../components/Feedback';
import { InputField } from '../components/Input';
import { PrimaryButton, SecondaryButton } from '../components/Button';
import { PremiumCard } from '../components/Display';
import { INDIAN_STATES } from '../components/CustomerForm';
import type { Company } from '../types/auth';

// ---------------------------------------------------------------------------
// Form Validation Schema using Zod
// ---------------------------------------------------------------------------
const companyValidationSchema = z.object({
  // General Tab
  company_name: z.string().min(1, 'Business Name is required'),
  legal_business_name: z.string().nullable().optional(),
  gstin: z.string().regex(/^\d{2}[A-Z]{5}\d{4}[A-Z]\d[Z][A-Z\d]$/, 'Invalid GSTIN format (e.g. 27AAAAA1111A1Z1)'),
  pan: z.string().regex(/^[A-Z]{5}\d{4}[A-Z]$/, 'Invalid PAN format (e.g. AAAAA1111A)'),
  business_type: z.string().nullable().optional(),
  email: z.string().email('Invalid email address'),
  phone: z.string().regex(/^\d{10,15}$/, 'Phone must be 10-15 digits'),
  alternate_phone: z.string().regex(/^\d{10,15}$/, 'Alternate phone must be 10-15 digits').or(z.literal('')).nullable().optional(),
  website: z.string().url('Invalid website URL').or(z.literal('')).nullable().optional(),
  company_description: z.string().nullable().optional(),
  business_registration_number: z.string().nullable().optional(),
  msme_number: z.string().nullable().optional(),

  // Address Tab
  address: z.string().min(1, 'Address Line 1 is required'),
  address_line2: z.string().nullable().optional(),
  city: z.string().min(1, 'City is required'),
  district: z.string().nullable().optional(),
  state: z.string().min(1, 'State is required'),
  country: z.string().min(1, 'Country is required'),
  pincode: z.string().regex(/^\d{6}$/, 'Pincode must be exactly 6 digits'),

  // Bank Tab
  bank_name: z.string().nullable().optional(),
  bank_account_holder: z.string().nullable().optional(),
  bank_account_number: z.string().nullable().optional(),
  bank_ifsc_code: z.string().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'Invalid IFSC code (e.g. SBIN0001234)').or(z.literal('')).nullable().optional(),
  bank_branch_name: z.string().nullable().optional(),
  bank_upi_id: z.string().nullable().optional(),

  // Invoice Tab
  invoice_prefix: z.string().min(1, 'Invoice Prefix is required'),
  quotation_prefix: z.string().min(1, 'Quotation Prefix is required'),
  purchase_order_prefix: z.string().min(1, 'Purchase Order Prefix is required'),
  customer_prefix: z.string().min(1, 'Customer Prefix is required'),
  vendor_prefix: z.string().min(1, 'Vendor Prefix is required'),
  product_prefix: z.string().min(1, 'Product Prefix is required'),
  auto_increment_number: z.coerce.number().min(1, 'Auto Increment must be at least 1'),
  invoice_footer: z.string().nullable().optional(),
  terms_conditions: z.string().nullable().optional(),
  default_notes: z.string().nullable().optional(),

  // GST Tab
  gst_registered: z.boolean(),
  composition_scheme: z.boolean(),
  gst_type: z.string().nullable().optional(),
  default_gst_rate: z.coerce.number().min(0, 'GST Rate must be non-negative'),
  enable_reverse_charge: z.boolean(),
  enable_eway_bill: z.boolean(),
  enable_einvoice: z.boolean(),

  // Branding Tab
  primary_color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Must be a valid hex color code (e.g. #2563EB)'),
  secondary_color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Must be a valid hex color code (e.g. #10B981)'),

  // Preferences Tab
  currency: z.string().min(1, 'Currency is required'),
  timezone: z.string().min(1, 'Timezone is required'),
  language: z.string().min(1, 'Language is required'),
  financial_year: z.string().min(1, 'Financial Year is required'),
  date_format: z.string().min(1, 'Date Format is required'),
  number_format: z.string().min(1, 'Number Format is required'),
  license_key: z.string().nullable().optional(),

  // Security Tab
  allow_staff_registration: z.boolean(),
  allow_staff_delete: z.boolean(),
  allow_invoice_edit: z.boolean(),
  allow_stock_negative: z.boolean(),
  require_otp_login: z.boolean(),
  password_expiry_days: z.coerce.number().min(1, 'Password expiry must be at least 1 day'),
});

type CompanyFormValues = z.infer<typeof companyValidationSchema>;

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

const TabPanel: React.FC<TabPanelProps> = ({ children, value, index }) => {
  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`company-settings-tabpanel-${index}`}
      aria-labelledby={`company-settings-tab-${index}`}
      style={{ width: '100%' }}
    >
      {value === index && (
        <Box sx={{ p: { xs: 2, sm: 3 } }}>
          {children}
        </Box>
      )}
    </div>
  );
};

export const CompanySettingsPage: React.FC = () => {
  const { user, role } = useAuth();
  const { showSuccess, showError } = useSnackbar();

  const isReadOnly = role !== 'ADMIN';

  // Load fresh company settings via TanStack Query
  const { data: company, isLoading: isFetching, refetch } = useCompany(user?.company_id);

  const updateCompanyMutation = useUpdateCompany();
  const uploadFileMutation = useUploadCompanyFile();

  const [tabIndex, setTabIndex] = useState(0);

  // File Upload State & Previews
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [darkLogoFile, setDarkLogoFile] = useState<File | null>(null);
  const [lightLogoFile, setLightLogoFile] = useState<File | null>(null);
  const [faviconFile, setFaviconFile] = useState<File | null>(null);
  const [signatureFile, setSignatureFile] = useState<File | null>(null);
  const [sealFile, setSealFile] = useState<File | null>(null);
  const [qrFile, setQrFile] = useState<File | null>(null);

  const [previews, setPreviews] = useState({
    logo: '',
    darkLogo: '',
    lightLogo: '',
    favicon: '',
    signature: '',
    seal: '',
    qr: '',
  });

  const fileInputLogoRef = useRef<HTMLInputElement>(null);
  const fileInputDarkLogoRef = useRef<HTMLInputElement>(null);
  const fileInputLightLogoRef = useRef<HTMLInputElement>(null);
  const fileInputFaviconRef = useRef<HTMLInputElement>(null);
  const fileInputSignatureRef = useRef<HTMLInputElement>(null);
  const fileInputSealRef = useRef<HTMLInputElement>(null);
  const fileInputQrRef = useRef<HTMLInputElement>(null);

  // Setup form
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty, dirtyFields },
  } = useForm<CompanyFormValues>({
    resolver: zodResolver(companyValidationSchema) as any,
    defaultValues: {
      company_name: '',
      legal_business_name: '',
      gstin: '',
      pan: '',
      business_type: 'Private Limited',
      email: '',
      phone: '',
      alternate_phone: '',
      website: '',
      company_description: '',
      business_registration_number: '',
      msme_number: '',
      address: '',
      address_line2: '',
      city: '',
      district: '',
      state: 'Maharashtra',
      country: 'India',
      pincode: '',
      bank_name: '',
      bank_account_holder: '',
      bank_account_number: '',
      bank_ifsc_code: '',
      bank_branch_name: '',
      bank_upi_id: '',
      invoice_prefix: 'INV-',
      quotation_prefix: 'QTN-',
      purchase_order_prefix: 'PO-',
      customer_prefix: 'CUST-',
      vendor_prefix: 'VND-',
      product_prefix: 'PRD-',
      auto_increment_number: 1,
      invoice_footer: '',
      terms_conditions: '',
      default_notes: '',
      gst_registered: true,
      composition_scheme: false,
      gst_type: 'Regular',
      default_gst_rate: 18.00,
      enable_reverse_charge: false,
      enable_eway_bill: false,
      enable_einvoice: false,
      primary_color: '#2563EB',
      secondary_color: '#10B981',
      currency: 'INR',
      timezone: 'Asia/Kolkata',
      language: 'en',
      financial_year: '2026-2027',
      date_format: 'YYYY-MM-DD',
      number_format: 'en-IN',
      license_key: '',
      allow_staff_registration: true,
      allow_staff_delete: false,
      allow_invoice_edit: true,
      allow_stock_negative: false,
      require_otp_login: false,
      password_expiry_days: 90,
    },
  });

  // Load defaults from fetched company data
  useEffect(() => {
    if (company) {
      reset({
        company_name: company.company_name,
        legal_business_name: company.legal_business_name || '',
        gstin: company.gstin,
        pan: company.pan,
        business_type: company.business_type || 'Private Limited',
        email: company.email,
        phone: company.phone,
        alternate_phone: company.alternate_phone || '',
        website: company.website || '',
        company_description: company.company_description || '',
        business_registration_number: company.business_registration_number || '',
        msme_number: company.msme_number || '',
        address: company.address,
        address_line2: company.address_line2 || '',
        city: company.city,
        district: company.district || '',
        state: company.state,
        country: company.country || 'India',
        pincode: company.pincode,
        bank_name: company.bank_name || '',
        bank_account_holder: company.bank_account_holder || '',
        bank_account_number: company.bank_account_number || '',
        bank_ifsc_code: company.bank_ifsc_code || '',
        bank_branch_name: company.bank_branch_name || '',
        bank_upi_id: company.bank_upi_id || '',
        invoice_prefix: company.invoice_prefix || 'INV-',
        quotation_prefix: company.quotation_prefix || 'QTN-',
        purchase_order_prefix: company.purchase_order_prefix || 'PO-',
        customer_prefix: company.customer_prefix || 'CUST-',
        vendor_prefix: company.vendor_prefix || 'VND-',
        product_prefix: company.product_prefix || 'PRD-',
        auto_increment_number: company.auto_increment_number ?? 1,
        invoice_footer: company.invoice_footer || '',
        terms_conditions: company.terms_conditions || '',
        default_notes: company.default_notes || '',
        gst_registered: company.gst_registered ?? true,
        composition_scheme: company.composition_scheme ?? false,
        gst_type: company.gst_type || 'Regular',
        default_gst_rate: company.default_gst_rate ? Number(company.default_gst_rate) : 18.00,
        enable_reverse_charge: company.enable_reverse_charge ?? false,
        enable_eway_bill: company.enable_eway_bill ?? false,
        enable_einvoice: company.enable_einvoice ?? false,
        primary_color: company.primary_color || '#2563EB',
        secondary_color: company.secondary_color || '#10B981',
        currency: company.currency || 'INR',
        timezone: company.timezone || 'Asia/Kolkata',
        language: company.language || 'en',
        financial_year: company.financial_year || '2026-2027',
        date_format: company.date_format || 'YYYY-MM-DD',
        number_format: company.number_format || 'en-IN',
        license_key: company.license_key || '',
        allow_staff_registration: company.allow_staff_registration ?? true,
        allow_staff_delete: company.allow_staff_delete ?? false,
        allow_invoice_edit: company.allow_invoice_edit ?? true,
        allow_stock_negative: company.allow_stock_negative ?? false,
        require_otp_login: company.require_otp_login ?? false,
        password_expiry_days: company.password_expiry_days ?? 90,
      });

      // Populate file previews from stored URLs
      setPreviews({
        logo: company.logo_url || '',
        darkLogo: company.dark_logo_url || '',
        lightLogo: company.light_logo_url || '',
        favicon: company.favicon_url || '',
        signature: company.signature_url || '',
        seal: company.company_seal_url || '',
        qr: company.bank_qr_code_url || '',
      });
    }
  }, [company, reset]);

  const handleTabChange = (_event: React.SyntheticEvent, newValue: number) => {
    setTabIndex(newValue);
  };

  // Handle local file selection and create temporary object previews
  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>, setter: React.Dispatch<React.SetStateAction<File | null>>, previewKey: keyof typeof previews) => {
    const file = e.target.files?.[0];
    if (file) {
      setter(file);
      setPreviews((prev) => ({
        ...prev,
        [previewKey]: URL.createObjectURL(file),
      }));
    }
  };

  // Perform uploads on save, returning updated company schema details
  const uploadPendingFiles = async (companyId: string) => {
    let currentCompany = company;

    if (logoFile) {
      currentCompany = await uploadFileMutation.mutateAsync({ id: companyId, category: 'logo', file: logoFile });
      setLogoFile(null);
    }
    if (darkLogoFile) {
      currentCompany = await uploadFileMutation.mutateAsync({ id: companyId, category: 'dark_logo', file: darkLogoFile });
      setDarkLogoFile(null);
    }
    if (lightLogoFile) {
      currentCompany = await uploadFileMutation.mutateAsync({ id: companyId, category: 'light_logo', file: lightLogoFile });
      setLightLogoFile(null);
    }
    if (faviconFile) {
      currentCompany = await uploadFileMutation.mutateAsync({ id: companyId, category: 'favicon', file: faviconFile });
      setFaviconFile(null);
    }
    if (signatureFile) {
      currentCompany = await uploadFileMutation.mutateAsync({ id: companyId, category: 'signature', file: signatureFile });
      setSignatureFile(null);
    }
    if (sealFile) {
      currentCompany = await uploadFileMutation.mutateAsync({ id: companyId, category: 'seal', file: sealFile });
      setSealFile(null);
    }
    if (qrFile) {
      currentCompany = await uploadFileMutation.mutateAsync({ id: companyId, category: 'qr_code', file: qrFile });
      setQrFile(null);
    }

    return currentCompany;
  };

  const onFormSubmit = async (values: CompanyFormValues) => {
    if (!company) return;

    try {
      // 1. Upload files first if any
      await uploadPendingFiles(company.id);

      // 2. Submit only the changed text/boolean fields
      const patchData: Partial<Company> = {};
      Object.keys(dirtyFields).forEach((key) => {
        const val = values[key as keyof CompanyFormValues];
        // Handle types (e.g. string, number, boolean)
        (patchData as any)[key] = val;
      });

      // Submit patches if dirty
      if (Object.keys(patchData).length > 0) {
        await updateCompanyMutation.mutateAsync({ id: company.id, data: patchData });
      }

      showSuccess('Company configurations successfully updated!');
      refetch();
    } catch (err: any) {
      const errMsg = err.response?.data?.detail || err.message || 'Error occurred while updating settings.';
      showError(errMsg);
    }
  };

  const isSaving = updateCompanyMutation.isPending || uploadFileMutation.isPending;
  const isImageDirty = !!(logoFile || darkLogoFile || lightLogoFile || faviconFile || signatureFile || sealFile || qrFile);
  const saveDisabled = isReadOnly || isSaving || (!isDirty && !isImageDirty);

  if (isFetching && !company) {
    return (
      <Box sx={{ width: '100%', mt: 4 }}>
        <LinearProgress />
        <Typography sx={{ mt: 2, textAlign: 'center' }} color="text.secondary">Fetching Company Settings...</Typography>
      </Box>
    );
  }

  return (
    <Box component="form" onSubmit={handleSubmit(onFormSubmit)} noValidate>
      {/* Settings Dashboard Header */}
      <Box
        sx={{
          display: 'flex',
          flexDirection: { xs: 'column', sm: 'row' },
          justifyContent: 'space-between',
          alignItems: { xs: 'stretch', sm: 'center' },
          gap: 2,
          mb: 4,
        }}
      >
        <Box>
          <Typography variant="h3" sx={{ fontWeight: 800, mb: 1, letterSpacing: '-0.02em' }}>
            Company Settings
          </Typography>
          <Typography variant="body1" sx={{ color: 'text.secondary' }}>
            Manage business parameters, registered address, banking integrations, and prefix settings.
          </Typography>
        </Box>

        {!isReadOnly && (
          <PrimaryButton
            type="submit"
            startIcon={<Save size={18} />}
            loading={isSaving}
            disabled={saveDisabled}
            sx={{
              borderRadius: '12px',
              px: 3,
              alignSelf: { xs: 'flex-end', sm: 'center' },
            }}
          >
            Save Changes
          </PrimaryButton>
        )}
      </Box>

      {/* Main Settings Tabs Container */}
      <PremiumCard sx={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <Tabs
          value={tabIndex}
          onChange={handleTabChange}
          variant="scrollable"
          scrollButtons="auto"
          aria-label="company management sections"
          sx={{
            borderBottom: 1,
            borderColor: 'divider',
            background: (theme) => theme.palette.mode === 'dark' ? 'rgba(30, 41, 59, 0.5)' : 'rgba(248, 250, 252, 0.8)',
            px: 2,
            py: 0.5,
          }}
        >
          <Tab icon={<Building2 size={16} />} iconPosition="start" label="General" sx={{ minHeight: 48, fontWeight: 600 }} />
          <Tab icon={<MapPin size={16} />} iconPosition="start" label="Address" sx={{ minHeight: 48, fontWeight: 600 }} />
          <Tab icon={<Landmark size={16} />} iconPosition="start" label="Bank" sx={{ minHeight: 48, fontWeight: 600 }} />
          <Tab icon={<FileText size={16} />} iconPosition="start" label="Invoice" sx={{ minHeight: 48, fontWeight: 600 }} />
          <Tab icon={<Percent size={16} />} iconPosition="start" label="GST" sx={{ minHeight: 48, fontWeight: 600 }} />
          <Tab icon={<Palette size={16} />} iconPosition="start" label="Branding" sx={{ minHeight: 48, fontWeight: 600 }} />
          <Tab icon={<Sliders size={16} />} iconPosition="start" label="Preferences" sx={{ minHeight: 48, fontWeight: 600 }} />
          <Tab icon={<Lock size={16} />} iconPosition="start" label="Security" sx={{ minHeight: 48, fontWeight: 600 }} />
          <Tab icon={<CreditCard size={16} />} iconPosition="start" label="Subscription" sx={{ minHeight: 48, fontWeight: 600 }} />
        </Tabs>

        {/* Tab 1: General Business Information */}
        <TabPanel value={tabIndex} index={0}>
          <Typography variant="h5" sx={{ mb: 2, fontWeight: 700 }}>Company Information</Typography>
          <Grid container spacing={3}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="company_name"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Business Name *"
                    disabled={isReadOnly}
                    error={!!errors.company_name}
                    helperText={errors.company_name?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="legal_business_name"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Legal Business Name"
                    disabled={isReadOnly}
                  />
                )}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="gstin"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="GSTIN *"
                    disabled={isReadOnly}
                    error={!!errors.gstin}
                    helperText={errors.gstin?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="pan"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="PAN *"
                    disabled={isReadOnly}
                    error={!!errors.pan}
                    helperText={errors.pan?.message}
                  />
                )}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="business_type"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    select
                    label="Business Type"
                    disabled={isReadOnly}
                  >
                    <MenuItem value="Proprietorship">Proprietorship</MenuItem>
                    <MenuItem value="Partnership">Partnership</MenuItem>
                    <MenuItem value="LLP">LLP (Limited Liability Partnership)</MenuItem>
                    <MenuItem value="Private Limited">Private Limited</MenuItem>
                    <MenuItem value="Public Limited">Public Limited</MenuItem>
                    <MenuItem value="Others">Others</MenuItem>
                  </InputField>
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="email"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Company Email *"
                    disabled={isReadOnly}
                    error={!!errors.email}
                    helperText={errors.email?.message}
                  />
                )}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="phone"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Company Phone *"
                    disabled={isReadOnly}
                    error={!!errors.phone}
                    helperText={errors.phone?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="alternate_phone"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Alternate Phone"
                    disabled={isReadOnly}
                    error={!!errors.alternate_phone}
                    helperText={errors.alternate_phone?.message}
                  />
                )}
              />
            </Grid>

            <Grid size={12}>
              <Controller
                name="company_description"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Company Description"
                    multiline
                    rows={3}
                    disabled={isReadOnly}
                  />
                )}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="business_registration_number"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Business Registration Number"
                    disabled={isReadOnly}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="msme_number"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="MSME Number (Optional)"
                    disabled={isReadOnly}
                  />
                )}
              />
            </Grid>
          </Grid>
        </TabPanel>

        {/* Tab 2: Registered Address */}
        <TabPanel value={tabIndex} index={1}>
          <Typography variant="h5" sx={{ mb: 2, fontWeight: 700 }}>Registered Address</Typography>
          <Grid container spacing={3}>
            <Grid size={12}>
              <Controller
                name="address"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Address Line 1 *"
                    disabled={isReadOnly}
                    error={!!errors.address}
                    helperText={errors.address?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={12}>
              <Controller
                name="address_line2"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Address Line 2"
                    disabled={isReadOnly}
                  />
                )}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="city"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="City *"
                    disabled={isReadOnly}
                    error={!!errors.city}
                    helperText={errors.city?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="district"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="District"
                    disabled={isReadOnly}
                  />
                )}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="state"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    select
                    label="State *"
                    disabled={isReadOnly}
                    error={!!errors.state}
                    helperText={errors.state?.message}
                  >
                    {INDIAN_STATES.map((st) => (
                      <MenuItem key={st} value={st}>{st}</MenuItem>
                    ))}
                  </InputField>
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="country"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Country *"
                    disabled={isReadOnly}
                    error={!!errors.country}
                    helperText={errors.country?.message}
                  />
                )}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="pincode"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Pincode *"
                    disabled={isReadOnly}
                    error={!!errors.pincode}
                    helperText={errors.pincode?.message}
                  />
                )}
              />
            </Grid>
          </Grid>
        </TabPanel>

        {/* Tab 3: Bank Details */}
        <TabPanel value={tabIndex} index={2}>
          <Typography variant="h5" sx={{ mb: 2, fontWeight: 700 }}>Bank Details</Typography>
          <Grid container spacing={3}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="bank_name"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Bank Name"
                    disabled={isReadOnly}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="bank_account_holder"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Account Holder Name"
                    disabled={isReadOnly}
                  />
                )}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="bank_account_number"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Account Number"
                    disabled={isReadOnly}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="bank_ifsc_code"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="IFSC Code"
                    disabled={isReadOnly}
                    error={!!errors.bank_ifsc_code}
                    helperText={errors.bank_ifsc_code?.message}
                  />
                )}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="bank_branch_name"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Branch Name"
                    disabled={isReadOnly}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="bank_upi_id"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="UPI ID"
                    disabled={isReadOnly}
                  />
                )}
              />
            </Grid>

            {/* Bank QR Code Image upload */}
            <Grid size={12}>
              <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1, fontWeight: 600 }}>
                Bank UPI QR Code Image
              </Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                <Avatar
                  variant="square"
                  src={previews.qr}
                  sx={{ width: 120, height: 120, borderRadius: '8px', border: '1px solid', borderColor: 'divider', bgcolor: 'background.default' }}
                >
                  <Landmark size={40} strokeWidth={1.25} />
                </Avatar>
                {!isReadOnly && (
                  <Box>
                    <input
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      ref={fileInputQrRef}
                      onChange={(e) => onFileChange(e, setQrFile, 'qr')}
                    />
                    <SecondaryButton
                      onClick={() => fileInputQrRef.current?.click()}
                      startIcon={<Upload size={16} />}
                      sx={{ borderRadius: '12px' }}
                    >
                      Choose Image
                    </SecondaryButton>
                    <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
                      Accepted formats: JPG, PNG, WEBP (Max 2MB)
                    </Typography>
                  </Box>
                )}
              </Box>
            </Grid>
          </Grid>
        </TabPanel>

        {/* Tab 4: Invoice Settings */}
        <TabPanel value={tabIndex} index={3}>
          <Typography variant="h5" sx={{ mb: 2, fontWeight: 700 }}>Invoice & Document Sequences</Typography>
          <Grid container spacing={3}>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Controller
                name="invoice_prefix"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Invoice Prefix *"
                    disabled={isReadOnly}
                    error={!!errors.invoice_prefix}
                    helperText={errors.invoice_prefix?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Controller
                name="quotation_prefix"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Quotation Prefix *"
                    disabled={isReadOnly}
                    error={!!errors.quotation_prefix}
                    helperText={errors.quotation_prefix?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Controller
                name="purchase_order_prefix"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Purchase Order Prefix *"
                    disabled={isReadOnly}
                    error={!!errors.purchase_order_prefix}
                    helperText={errors.purchase_order_prefix?.message}
                  />
                )}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 4 }}>
              <Controller
                name="customer_prefix"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Customer Code Prefix *"
                    disabled={isReadOnly}
                    error={!!errors.customer_prefix}
                    helperText={errors.customer_prefix?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Controller
                name="vendor_prefix"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Vendor Code Prefix *"
                    disabled={isReadOnly}
                    error={!!errors.vendor_prefix}
                    helperText={errors.vendor_prefix?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Controller
                name="product_prefix"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Product SKU Prefix *"
                    disabled={isReadOnly}
                    error={!!errors.product_prefix}
                    helperText={errors.product_prefix?.message}
                  />
                )}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="auto_increment_number"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    type="number"
                    label="Auto Increment Start Sequence *"
                    disabled={isReadOnly}
                    error={!!errors.auto_increment_number}
                    helperText={errors.auto_increment_number?.message}
                  />
                )}
              />
            </Grid>

            <Grid size={12}>
              <Controller
                name="invoice_footer"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Invoice Footer Text"
                    multiline
                    rows={2}
                    disabled={isReadOnly}
                  />
                )}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="terms_conditions"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Default Terms & Conditions"
                    multiline
                    rows={3}
                    disabled={isReadOnly}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="default_notes"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Default Invoice Notes"
                    multiline
                    rows={3}
                    disabled={isReadOnly}
                  />
                )}
              />
            </Grid>

            {/* Signature and Seal upload fields */}
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1, fontWeight: 600 }}>
                Authorized Signature Image
              </Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Avatar
                  variant="rounded"
                  src={previews.signature}
                  sx={{ width: 140, height: 60, borderRadius: '8px', border: '1px dashed', borderColor: 'divider', bgcolor: 'background.default' }}
                >
                  <Clock size={24} />
                </Avatar>
                {!isReadOnly && (
                  <Box>
                    <input
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      ref={fileInputSignatureRef}
                      onChange={(e) => onFileChange(e, setSignatureFile, 'signature')}
                    />
                    <SecondaryButton
                      onClick={() => fileInputSignatureRef.current?.click()}
                      size="small"
                      startIcon={<Upload size={14} />}
                      sx={{ borderRadius: '8px' }}
                    >
                      Choose
                    </SecondaryButton>
                  </Box>
                )}
              </Box>
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1, fontWeight: 600 }}>
                Company Seal/Stamp Image
              </Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Avatar
                  variant="square"
                  src={previews.seal}
                  sx={{ width: 80, height: 80, borderRadius: '8px', border: '1px dashed', borderColor: 'divider', bgcolor: 'background.default' }}
                >
                  <Clock size={24} />
                </Avatar>
                {!isReadOnly && (
                  <Box>
                    <input
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      ref={fileInputSealRef}
                      onChange={(e) => onFileChange(e, setSealFile, 'seal')}
                    />
                    <SecondaryButton
                      onClick={() => fileInputSealRef.current?.click()}
                      size="small"
                      startIcon={<Upload size={14} />}
                      sx={{ borderRadius: '8px' }}
                    >
                      Choose
                    </SecondaryButton>
                  </Box>
                )}
              </Box>
            </Grid>
          </Grid>
        </TabPanel>

        {/* Tab 5: GST Settings */}
        <TabPanel value={tabIndex} index={4}>
          <Typography variant="h5" sx={{ mb: 2, fontWeight: 700 }}>GST Settings</Typography>
          <Grid container spacing={3}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                <Controller
                  name="gst_registered"
                  control={control}
                  render={({ field }) => (
                    <FormControlLabel
                      control={
                        <Checkbox
                          checked={field.value}
                          onChange={field.onChange}
                          disabled={isReadOnly}
                        />
                      }
                      label="GST Registered"
                    />
                  )}
                />
                <Controller
                  name="composition_scheme"
                  control={control}
                  render={({ field }) => (
                    <FormControlLabel
                      control={
                        <Checkbox
                          checked={field.value}
                          onChange={field.onChange}
                          disabled={isReadOnly}
                        />
                      }
                      label="Composition Scheme"
                    />
                  )}
                />
              </Box>
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="gst_type"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    select
                    label="GST Type"
                    disabled={isReadOnly}
                  >
                    <MenuItem value="Regular">Regular</MenuItem>
                    <MenuItem value="Composition">Composition</MenuItem>
                    <MenuItem value="SEZ">SEZ (Special Economic Zone)</MenuItem>
                  </InputField>
                )}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="default_gst_rate"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    type="number"
                    label="Default GST Rate (%)"
                    disabled={isReadOnly}
                    error={!!errors.default_gst_rate}
                    helperText={errors.default_gst_rate?.message}
                  />
                )}
              />
            </Grid>

            <Grid size={12}>
              <Divider sx={{ my: 1 }} />
            </Grid>

            <Grid size={{ xs: 12, sm: 4 }}>
              <Controller
                name="enable_reverse_charge"
                control={control}
                render={({ field }) => (
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={field.value}
                        onChange={field.onChange}
                        disabled={isReadOnly}
                      />
                    }
                    label="Enable Reverse Charge"
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Controller
                name="enable_eway_bill"
                control={control}
                render={({ field }) => (
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={field.value}
                        onChange={field.onChange}
                        disabled={isReadOnly}
                      />
                    }
                    label="Enable E-Way Bill"
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Controller
                name="enable_einvoice"
                control={control}
                render={({ field }) => (
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={field.value}
                        onChange={field.onChange}
                        disabled={isReadOnly}
                      />
                    }
                    label="Enable E-Invoice"
                  />
                )}
              />
            </Grid>
          </Grid>
        </TabPanel>

        {/* Tab 6: Branding Settings */}
        <TabPanel value={tabIndex} index={5}>
          <Typography variant="h5" sx={{ mb: 2, fontWeight: 700 }}>Branding & Styling</Typography>
          <Grid container spacing={4}>
            {/* Logo uploads */}
            <Grid size={{ xs: 12, md: 6 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                <Box>
                  <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1, fontWeight: 600 }}>
                    Company Logo
                  </Typography>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                    <Avatar
                      src={previews.logo}
                      sx={{ width: 64, height: 64, border: '1px solid', borderColor: 'divider' }}
                    >
                      <User size={28} />
                    </Avatar>
                    {!isReadOnly && (
                      <Box>
                        <input
                          type="file"
                          accept="image/*"
                          style={{ display: 'none' }}
                          ref={fileInputLogoRef}
                          onChange={(e) => onFileChange(e, setLogoFile, 'logo')}
                        />
                        <SecondaryButton
                          onClick={() => fileInputLogoRef.current?.click()}
                          size="small"
                          startIcon={<Upload size={14} />}
                        >
                          Upload Default Logo
                        </SecondaryButton>
                      </Box>
                    )}
                  </Box>
                </Box>

                <Box>
                  <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1, fontWeight: 600 }}>
                    Dark Mode Logo
                  </Typography>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                    <Avatar
                      src={previews.darkLogo}
                      sx={{ width: 64, height: 64, border: '1px solid', borderColor: 'divider', bgcolor: '#0F172A' }}
                    >
                      <User size={28} color="#FFF" />
                    </Avatar>
                    {!isReadOnly && (
                      <Box>
                        <input
                          type="file"
                          accept="image/*"
                          style={{ display: 'none' }}
                          ref={fileInputDarkLogoRef}
                          onChange={(e) => onFileChange(e, setDarkLogoFile, 'darkLogo')}
                        />
                        <SecondaryButton
                          onClick={() => fileInputDarkLogoRef.current?.click()}
                          size="small"
                          startIcon={<Upload size={14} />}
                        >
                          Upload Dark Logo
                        </SecondaryButton>
                      </Box>
                    )}
                  </Box>
                </Box>

                <Box>
                  <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1, fontWeight: 600 }}>
                    Light Mode Logo
                  </Typography>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                    <Avatar
                      src={previews.lightLogo}
                      sx={{ width: 64, height: 64, border: '1px solid', borderColor: 'divider', bgcolor: '#FFF' }}
                    >
                      <User size={28} color="#000" />
                    </Avatar>
                    {!isReadOnly && (
                      <Box>
                        <input
                          type="file"
                          accept="image/*"
                          style={{ display: 'none' }}
                          ref={fileInputLightLogoRef}
                          onChange={(e) => onFileChange(e, setLightLogoFile, 'lightLogo')}
                        />
                        <SecondaryButton
                          onClick={() => fileInputLightLogoRef.current?.click()}
                          size="small"
                          startIcon={<Upload size={14} />}
                        >
                          Upload Light Logo
                        </SecondaryButton>
                      </Box>
                    )}
                  </Box>
                </Box>

                <Box>
                  <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1, fontWeight: 600 }}>
                    Favicon
                  </Typography>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                    <Avatar
                      src={previews.favicon}
                      sx={{ width: 32, height: 32, border: '1px solid', borderColor: 'divider' }}
                    >
                      <User size={16} />
                    </Avatar>
                    {!isReadOnly && (
                      <Box>
                        <input
                          type="file"
                          accept="image/*"
                          style={{ display: 'none' }}
                          ref={fileInputFaviconRef}
                          onChange={(e) => onFileChange(e, setFaviconFile, 'favicon')}
                        />
                        <SecondaryButton
                          onClick={() => fileInputFaviconRef.current?.click()}
                          size="small"
                          startIcon={<Upload size={14} />}
                        >
                          Upload Favicon
                        </SecondaryButton>
                      </Box>
                    )}
                  </Box>
                </Box>
              </Box>
            </Grid>

            {/* Brand colors picker */}
            <Grid size={{ xs: 12, md: 6 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2 }}>Brand Color Palette</Typography>
              <Grid container spacing={3}>
                <Grid size={12}>
                  <Controller
                    name="primary_color"
                    control={control}
                    render={({ field }) => (
                      <InputField
                        {...field}
                        label="Primary Brand Color"
                        disabled={isReadOnly}
                        error={!!errors.primary_color}
                        helperText={errors.primary_color?.message}
                        slotProps={{
                          input: {
                            endAdornment: (
                              <input
                                type="color"
                                value={field.value}
                                disabled={isReadOnly}
                                onChange={(e) => field.onChange(e.target.value)}
                                style={{ width: 36, height: 36, border: 'none', borderRadius: '6px', cursor: 'pointer', marginLeft: 8 }}
                              />
                            )
                          }
                        }}
                      />
                    )}
                  />
                </Grid>
                <Grid size={12}>
                  <Controller
                    name="secondary_color"
                    control={control}
                    render={({ field }) => (
                      <InputField
                        {...field}
                        label="Secondary Color"
                        disabled={isReadOnly}
                        error={!!errors.secondary_color}
                        helperText={errors.secondary_color?.message}
                        slotProps={{
                          input: {
                            endAdornment: (
                              <input
                                type="color"
                                value={field.value}
                                disabled={isReadOnly}
                                onChange={(e) => field.onChange(e.target.value)}
                                style={{ width: 36, height: 36, border: 'none', borderRadius: '6px', cursor: 'pointer', marginLeft: 8 }}
                              />
                            )
                          }
                        }}
                      />
                    )}
                  />
                </Grid>
              </Grid>
            </Grid>
          </Grid>
        </TabPanel>

        {/* Tab 7: Business Preferences */}
        <TabPanel value={tabIndex} index={6}>
          <Typography variant="h5" sx={{ mb: 2, fontWeight: 700 }}>Business Preferences</Typography>
          <Grid container spacing={3}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="website"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Website Link"
                    disabled={isReadOnly}
                    error={!!errors.website}
                    helperText={errors.website?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="currency"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Base Currency"
                    disabled={isReadOnly}
                    error={!!errors.currency}
                    helperText={errors.currency?.message}
                  />
                )}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="timezone"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Timezone"
                    disabled={isReadOnly}
                    error={!!errors.timezone}
                    helperText={errors.timezone?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="language"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Default Language"
                    disabled={isReadOnly}
                    error={!!errors.language}
                    helperText={errors.language?.message}
                  />
                )}
              />
            </Grid>

            <Grid size={{ xs: 12, sm: 4 }}>
              <Controller
                name="financial_year"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Financial Year Sequence"
                    disabled={isReadOnly}
                    error={!!errors.financial_year}
                    helperText={errors.financial_year?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Controller
                name="date_format"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Date Format Scheme"
                    disabled={isReadOnly}
                    error={!!errors.date_format}
                    helperText={errors.date_format?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Controller
                name="number_format"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Numeric/Currency Format"
                    disabled={isReadOnly}
                    error={!!errors.number_format}
                    helperText={errors.number_format?.message}
                  />
                )}
              />
            </Grid>
          </Grid>
        </TabPanel>

        {/* Tab 8: Security Settings */}
        <TabPanel value={tabIndex} index={7}>
          <Typography variant="h5" sx={{ mb: 2, fontWeight: 700 }}>Security Settings</Typography>
          <Grid container spacing={3}>
            <Grid size={{ xs: 12, md: 6 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                <Controller
                  name="allow_staff_registration"
                  control={control}
                  render={({ field }) => (
                    <FormControlLabel
                      control={
                        <Checkbox
                          checked={field.value}
                          onChange={field.onChange}
                          disabled={isReadOnly}
                        />
                      }
                      label="Allow Staff Registration"
                    />
                  )}
                />
                <Controller
                  name="allow_staff_delete"
                  control={control}
                  render={({ field }) => (
                    <FormControlLabel
                      control={
                        <Checkbox
                          checked={field.value}
                          onChange={field.onChange}
                          disabled={isReadOnly}
                        />
                      }
                      label="Allow Staff deletion"
                    />
                  )}
                />
                <Controller
                  name="allow_invoice_edit"
                  control={control}
                  render={({ field }) => (
                    <FormControlLabel
                      control={
                        <Checkbox
                          checked={field.value}
                          onChange={field.onChange}
                          disabled={isReadOnly}
                        />
                      }
                      label="Allow Invoice edits"
                    />
                  )}
                />
                <Controller
                  name="allow_stock_negative"
                  control={control}
                  render={({ field }) => (
                    <FormControlLabel
                      control={
                        <Checkbox
                          checked={field.value}
                          onChange={field.onChange}
                          disabled={isReadOnly}
                        />
                      }
                      label="Allow Negative Inventory Stock balances"
                    />
                  )}
                />
                <Controller
                  name="require_otp_login"
                  control={control}
                  render={({ field }) => (
                    <FormControlLabel
                      control={
                        <Checkbox
                          checked={field.value}
                          onChange={field.onChange}
                          disabled={isReadOnly}
                        />
                      }
                      label="Require OTP Multi-Factor Authentication login"
                    />
                  )}
                />
              </Box>
            </Grid>

            <Grid size={{ xs: 12, md: 6 }}>
              <Controller
                name="password_expiry_days"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    type="number"
                    label="Password Expiration Period (Days)"
                    disabled={isReadOnly}
                    error={!!errors.password_expiry_days}
                    helperText={errors.password_expiry_days?.message}
                  />
                )}
              />
            </Grid>
          </Grid>
        </TabPanel>

        {/* Tab 9: Subscription Settings (Read-Only) */}
        <TabPanel value={tabIndex} index={8}>
          <Typography variant="h5" sx={{ mb: 2, fontWeight: 700 }}>Subscription & License</Typography>
          <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: '12px', overflow: 'hidden', mb: 3 }}>
            <Box sx={{ px: 3, py: 2.5, bgcolor: (theme) => theme.palette.mode === 'dark' ? 'rgba(30, 41, 59, 0.4)' : 'rgba(241, 245, 249, 0.5)', display: 'flex', alignItems: 'center', gap: 2 }}>
              <ShieldAlert size={24} color="#3B82F6" />
              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Active Licensing Details</Typography>
                <Typography variant="body2" color="text.secondary">These billing system tiers are managed globally.</Typography>
              </Box>
            </Box>

            <CardContent sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2.5 }}>
              <Grid container spacing={3}>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>SUBSCRIPTION PLAN</Typography>
                  <Typography variant="body1" sx={{ fontWeight: 700, mt: 0.5 }}>
                    {company?.subscription_plan || 'TRIAL'}
                  </Typography>
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>STATUS</Typography>
                  <Typography variant="body1" sx={{ fontWeight: 700, mt: 0.5, color: company?.subscription_status === 'ACTIVE' ? 'success.main' : 'error.main' }}>
                    {company?.subscription_status || 'INACTIVE'}
                  </Typography>
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>TRIAL / LICENSE ENDS</Typography>
                  <Typography variant="body1" sx={{ fontWeight: 700, mt: 0.5 }}>
                    {company?.trial_ends_at ? new Date(company.trial_ends_at).toLocaleDateString() : 'N/A'}
                  </Typography>
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>LICENSE KEY</Typography>
                  <Typography variant="body1" sx={{ fontWeight: 700, mt: 0.5, fontFamily: 'monospace' }}>
                    {company?.license_key || 'DEMO-LICENSE-KEY-EXPIRED'}
                  </Typography>
                </Grid>
              </Grid>
            </CardContent>
          </Box>
        </TabPanel>
      </PremiumCard>
    </Box>
  );
};
