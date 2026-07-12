import React, { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Box,
  Tabs,
  Tab,
  Grid,
  MenuItem,
  FormControlLabel,
  Checkbox,
} from '@mui/material';
import { vendorFormSchema, type VendorFormValues } from '../utils/vendor.validation';
import { InputField } from './Input';
import { PrimaryButton, SecondaryButton } from './Button';
import type { Vendor } from '../types/vendor';

// List of Indian States for Select Dropdown
import { INDIAN_STATES } from './CustomerForm';

interface VendorFormProps {
  vendor?: Vendor | null;
  onSave: (data: VendorFormValues) => Promise<void>;
  onCancel: () => void;
  loading?: boolean;
}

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
      id={`vendor-form-tabpanel-${index}`}
      aria-labelledby={`vendor-form-tab-${index}`}
    >
      {value === index && <Box sx={{ pt: 3 }}>{children}</Box>}
    </div>
  );
};

export const VendorForm: React.FC<VendorFormProps> = ({
  vendor,
  onSave,
  onCancel,
  loading = false,
}) => {
  const [tabIndex, setTabIndex] = useState(0);

  const defaultValues: Partial<VendorFormValues> = vendor
    ? {
        vendor_name: vendor.vendor_name,
        business_name: vendor.business_name || '',
        contact_person: vendor.contact_person || '',
        phone: vendor.phone || '',
        alternate_phone: vendor.alternate_phone || '',
        email: vendor.email || '',
        website: vendor.website || '',
        gstin: vendor.gstin || '',
        pan: vendor.pan || '',
        vendor_type: vendor.vendor_type,
        gst_treatment: vendor.gst_treatment || '',
        msme_registered: vendor.msme_registered,
        reverse_charge: vendor.reverse_charge,
        address_line1: vendor.address_line1,
        address_line2: vendor.address_line2 || '',
        city: vendor.city,
        district: vendor.district || '',
        state: vendor.state,
        pincode: vendor.pincode,
        country: vendor.country || 'India',
        account_holder_name: vendor.account_holder_name || '',
        bank_name: vendor.bank_name || '',
        account_number: vendor.account_number || '',
        ifsc_code: vendor.ifsc_code || '',
        branch_name: vendor.branch_name || '',
        upi_id: vendor.upi_id || '',
        opening_balance: vendor.opening_balance,
        outstanding_balance: vendor.outstanding_balance,
        credit_days: vendor.credit_days,
        payment_terms: vendor.payment_terms || '',
        preferred_vendor: vendor.preferred_vendor,
        supply_category: vendor.supply_category || '',
        notes: vendor.notes || '',
        internal_notes: vendor.internal_notes || '',
        status: vendor.status,
      }
    : {
        vendor_name: '',
        business_name: '',
        contact_person: '',
        phone: '',
        alternate_phone: '',
        email: '',
        website: '',
        gstin: '',
        pan: '',
        vendor_type: 'Distributor',
        gst_treatment: 'Regular',
        msme_registered: false,
        reverse_charge: false,
        address_line1: '',
        address_line2: '',
        city: '',
        district: '',
        state: 'Maharashtra',
        pincode: '',
        country: 'India',
        account_holder_name: '',
        bank_name: '',
        account_number: '',
        ifsc_code: '',
        branch_name: '',
        upi_id: '',
        opening_balance: 0,
        outstanding_balance: 0,
        credit_days: 0,
        payment_terms: '',
        preferred_vendor: false,
        supply_category: '',
        notes: '',
        internal_notes: '',
        status: 'ACTIVE',
      };

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<VendorFormValues>({
    resolver: zodResolver(vendorFormSchema) as any,
    defaultValues: defaultValues as any,
  });

  const onSubmit = async (data: VendorFormValues) => {
    await onSave(data);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <Box sx={{ width: '100%' }}>
        <Tabs
          value={tabIndex}
          onChange={(_, index) => setTabIndex(index)}
          variant="scrollable"
          scrollButtons="auto"
          sx={{ borderBottom: 1, borderColor: 'divider' }}
        >
          <Tab label="Basic Details" id="vendor-form-tab-0" />
          <Tab label="Address" id="vendor-form-tab-1" />
          <Tab label="Bank Details" id="vendor-form-tab-2" />
          <Tab label="Financials & Business" id="vendor-form-tab-3" />
        </Tabs>

        {/* Basic Details Tab */}
        <TabPanel value={tabIndex} index={0}>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="vendor_name"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Vendor Name"
                    required
                    error={!!errors.vendor_name}
                    helperText={errors.vendor_name?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="business_name"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Business Name"
                    error={!!errors.business_name}
                    helperText={errors.business_name?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="contact_person"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Contact Person"
                    error={!!errors.contact_person}
                    helperText={errors.contact_person?.message}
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
                    label="Phone"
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
                    error={!!errors.alternate_phone}
                    helperText={errors.alternate_phone?.message}
                  />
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
                    label="Email"
                    error={!!errors.email}
                    helperText={errors.email?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="website"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Website"
                    error={!!errors.website}
                    helperText={errors.website?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="vendor_type"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    select
                    label="Vendor Type"
                    required
                    error={!!errors.vendor_type}
                    helperText={errors.vendor_type?.message}
                  >
                    <MenuItem value="Manufacturer">Manufacturer</MenuItem>
                    <MenuItem value="Distributor">Distributor</MenuItem>
                    <MenuItem value="Wholesaler">Wholesaler</MenuItem>
                    <MenuItem value="Retailer">Retailer</MenuItem>
                    <MenuItem value="Service Provider">Service Provider</MenuItem>
                    <MenuItem value="Individual">Individual</MenuItem>
                  </InputField>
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
                    label="GSTIN"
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
                    label="PAN"
                    error={!!errors.pan}
                    helperText={errors.pan?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="gst_treatment"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="GST Treatment"
                    error={!!errors.gst_treatment}
                    helperText={errors.gst_treatment?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="status"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    select
                    label="Status"
                    required
                    error={!!errors.status}
                    helperText={errors.status?.message}
                  >
                    <MenuItem value="ACTIVE">Active</MenuItem>
                    <MenuItem value="INACTIVE">Inactive</MenuItem>
                  </InputField>
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="msme_registered"
                control={control}
                render={({ field: { value, onChange } }) => (
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={value}
                        onChange={(e) => onChange(e.target.checked)}
                      />
                    }
                    label="MSME Registered"
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="reverse_charge"
                control={control}
                render={({ field: { value, onChange } }) => (
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={value}
                        onChange={(e) => onChange(e.target.checked)}
                      />
                    }
                    label="Reverse Charge Applicable"
                  />
                )}
              />
            </Grid>
          </Grid>
        </TabPanel>

        {/* Address Tab */}
        <TabPanel value={tabIndex} index={1}>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12 }}>
              <Controller
                name="address_line1"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Address Line 1"
                    required
                    error={!!errors.address_line1}
                    helperText={errors.address_line1?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <Controller
                name="address_line2"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Address Line 2"
                    error={!!errors.address_line2}
                    helperText={errors.address_line2?.message}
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
                    label="City"
                    required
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
                    error={!!errors.district}
                    helperText={errors.district?.message}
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
                    label="State"
                    required
                    error={!!errors.state}
                    helperText={errors.state?.message}
                  >
                    {INDIAN_STATES.map((state) => (
                      <MenuItem key={state} value={state}>
                        {state}
                      </MenuItem>
                    ))}
                  </InputField>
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
                    label="Pincode"
                    required
                    error={!!errors.pincode}
                    helperText={errors.pincode?.message}
                  />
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
                    label="Country"
                    required
                    error={!!errors.country}
                    helperText={errors.country?.message}
                  />
                )}
              />
            </Grid>
          </Grid>
        </TabPanel>

        {/* Bank Details Tab */}
        <TabPanel value={tabIndex} index={2}>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="account_holder_name"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Account Holder Name"
                    error={!!errors.account_holder_name}
                    helperText={errors.account_holder_name?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="bank_name"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Bank Name"
                    error={!!errors.bank_name}
                    helperText={errors.bank_name?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="account_number"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Account Number"
                    error={!!errors.account_number}
                    helperText={errors.account_number?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="ifsc_code"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="IFSC Code"
                    error={!!errors.ifsc_code}
                    helperText={errors.ifsc_code?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="branch_name"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Branch Name"
                    error={!!errors.branch_name}
                    helperText={errors.branch_name?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="upi_id"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="UPI ID"
                    error={!!errors.upi_id}
                    helperText={errors.upi_id?.message}
                  />
                )}
              />
            </Grid>
          </Grid>
        </TabPanel>

        {/* Financials & Business Tab */}
        <TabPanel value={tabIndex} index={3}>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="opening_balance"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    type="number"
                    label="Opening Balance (₹)"
                    error={!!errors.opening_balance}
                    helperText={errors.opening_balance?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="outstanding_balance"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    type="number"
                    label="Outstanding Balance (₹)"
                    error={!!errors.outstanding_balance}
                    helperText={errors.outstanding_balance?.message}
                    disabled
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="credit_days"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    type="number"
                    label="Credit Days"
                    error={!!errors.credit_days}
                    helperText={errors.credit_days?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="payment_terms"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Payment Terms"
                    placeholder="e.g. Net 30"
                    error={!!errors.payment_terms}
                    helperText={errors.payment_terms?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="supply_category"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Supply Category"
                    placeholder="e.g. Raw Materials"
                    error={!!errors.supply_category}
                    helperText={errors.supply_category?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="preferred_vendor"
                control={control}
                render={({ field: { value, onChange } }) => (
                  <Box sx={{ mt: 2 }}>
                    <FormControlLabel
                      control={
                        <Checkbox
                          checked={value}
                          onChange={(e) => onChange(e.target.checked)}
                        />
                      }
                      label="Preferred Vendor"
                    />
                  </Box>
                )}
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <Controller
                name="notes"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Notes"
                    multiline
                    rows={3}
                    error={!!errors.notes}
                    helperText={errors.notes?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <Controller
                name="internal_notes"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Internal Notes"
                    multiline
                    rows={3}
                    error={!!errors.internal_notes}
                    helperText={errors.internal_notes?.message}
                  />
                )}
              />
            </Grid>
          </Grid>
        </TabPanel>

        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 2, mt: 3 }}>
          <SecondaryButton onClick={onCancel} disabled={loading}>
            Cancel
          </SecondaryButton>
          <PrimaryButton type="submit" loading={loading}>
            {vendor ? 'Update Vendor' : 'Add Vendor'}
          </PrimaryButton>
        </Box>
      </Box>
    </form>
  );
};
