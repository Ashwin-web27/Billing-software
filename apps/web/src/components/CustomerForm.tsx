import React, { useState, useEffect } from 'react';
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
  Typography,
} from '@mui/material';
import { customerFormSchema, type CustomerFormValues } from '../utils/customer.validation';
import { InputField } from './Input';
import { PrimaryButton, SecondaryButton } from './Button';
import type { Customer } from '../types/customer';

// List of Indian States for Select Dropdown
export const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
  'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand',
  'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur',
  'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab',
  'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Delhi',
  'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu',
  'Lakshadweep', 'Puducherry', 'Ladakh', 'Jammu and Kashmir'
];

interface CustomerFormProps {
  customer?: Customer | null;
  onSave: (data: CustomerFormValues) => Promise<void>;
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
      id={`customer-form-tabpanel-${index}`}
      aria-labelledby={`customer-form-tab-${index}`}
    >
      {value === index && <Box sx={{ pt: 3 }}>{children}</Box>}
    </div>
  );
};

export const CustomerForm: React.FC<CustomerFormProps> = ({
  customer,
  onSave,
  onCancel,
  loading = false,
}) => {
  const [tabIndex, setTabIndex] = useState(0);

  const defaultValues: Partial<CustomerFormValues> = customer
    ? {
        customer_name: customer.customer_name,
        business_name: customer.business_name || '',
        phone: customer.phone || '',
        alternate_phone: customer.alternate_phone || '',
        email: customer.email || '',
        website: customer.website || '',
        gstin: customer.gstin || '',
        pan: customer.pan || '',
        customer_type: customer.customer_type,
        customer_category: customer.customer_category,
        gst_treatment: customer.gst_treatment || '',
        reverse_charge: customer.reverse_charge,
        billing_address_line1: customer.billing_address_line1,
        billing_address_line2: customer.billing_address_line2 || '',
        billing_city: customer.billing_city,
        billing_district: customer.billing_district || '',
        billing_state: customer.billing_state,
        billing_pincode: customer.billing_pincode,
        billing_country: customer.billing_country || 'India',
        same_as_billing: customer.same_as_billing,
        shipping_address_line1: customer.shipping_address_line1 || '',
        shipping_address_line2: customer.shipping_address_line2 || '',
        shipping_city: customer.shipping_city || '',
        shipping_district: customer.shipping_district || '',
        shipping_state: customer.shipping_state || '',
        shipping_pincode: customer.shipping_pincode || '',
        shipping_country: customer.shipping_country || 'India',
        credit_limit: customer.credit_limit,
        credit_days: customer.credit_days,
        opening_balance: customer.opening_balance,
        outstanding_balance: customer.outstanding_balance,
        payment_terms: customer.payment_terms || '',
        notes: customer.notes || '',
        internal_notes: customer.internal_notes || '',
        status: customer.status,
      }
    : {
        customer_name: '',
        business_name: '',
        phone: '',
        alternate_phone: '',
        email: '',
        website: '',
        gstin: '',
        pan: '',
        customer_type: 'Business',
        customer_category: 'B2B',
        gst_treatment: 'Regular',
        reverse_charge: false,
        billing_address_line1: '',
        billing_address_line2: '',
        billing_city: '',
        billing_district: '',
        billing_state: 'Maharashtra',
        billing_pincode: '',
        billing_country: 'India',
        same_as_billing: true,
        shipping_address_line1: '',
        shipping_address_line2: '',
        shipping_city: '',
        shipping_district: '',
        shipping_state: 'Maharashtra',
        shipping_pincode: '',
        shipping_country: 'India',
        credit_limit: 0,
        credit_days: 0,
        opening_balance: 0,
        outstanding_balance: 0,
        payment_terms: '',
        notes: '',
        internal_notes: '',
        status: 'ACTIVE',
      };

  const {
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CustomerFormValues>({
    resolver: zodResolver(customerFormSchema) as any,
    defaultValues: defaultValues as any,
  });

  const sameAsBilling = watch('same_as_billing');
  const billingAddress1 = watch('billing_address_line1');
  const billingAddress2 = watch('billing_address_line2');
  const billingCity = watch('billing_city');
  const billingDistrict = watch('billing_district');
  const billingState = watch('billing_state');
  const billingPincode = watch('billing_pincode');
  const billingCountry = watch('billing_country');

  // Propagate billing address to shipping if sameAsBilling is toggled
  useEffect(() => {
    if (sameAsBilling) {
      setValue('shipping_address_line1', billingAddress1);
      setValue('shipping_address_line2', billingAddress2);
      setValue('shipping_city', billingCity);
      setValue('shipping_district', billingDistrict);
      setValue('shipping_state', billingState);
      setValue('shipping_pincode', billingPincode);
      setValue('shipping_country', billingCountry);
    }
  }, [
    sameAsBilling,
    billingAddress1,
    billingAddress2,
    billingCity,
    billingDistrict,
    billingState,
    billingPincode,
    billingCountry,
    setValue,
  ]);

  const handleTabChange = (_event: React.SyntheticEvent, newValue: number) => {
    setTabIndex(newValue);
  };

  const onSubmit = async (values: CustomerFormValues) => {
    await onSave(values);
  };

  const hasTabError = (fields: string[]): boolean => {
    return fields.some((field) => errors[field as keyof CustomerFormValues] !== undefined);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <Box sx={{ borderBottom: 1, borderColor: 'divider', px: 1 }}>
        <Tabs
          value={tabIndex}
          onChange={handleTabChange}
          aria-label="Customer details sections"
          variant="scrollable"
          scrollButtons="auto"
        >
          <Tab
            label="Basic Information"
            sx={{
              fontWeight: 700,
              color: hasTabError([
                'customer_name',
                'business_name',
                'phone',
                'alternate_phone',
                'email',
                'website',
              ])
                ? 'error.main'
                : 'inherit',
            }}
          />
          <Tab
            label="Addresses"
            sx={{
              fontWeight: 700,
              color: hasTabError([
                'billing_address_line1',
                'billing_city',
                'billing_state',
                'billing_pincode',
                'shipping_address_line1',
                'shipping_city',
                'shipping_state',
                'shipping_pincode',
              ])
                ? 'error.main'
                : 'inherit',
            }}
          />
          <Tab
            label="Taxation"
            sx={{
              fontWeight: 700,
              color: hasTabError(['gstin', 'pan', 'customer_type', 'customer_category'])
                ? 'error.main'
                : 'inherit',
            }}
          />
          <Tab
            label="Financial & Status"
            sx={{
              fontWeight: 700,
              color: hasTabError(['credit_limit', 'credit_days', 'opening_balance', 'status'])
                ? 'error.main'
                : 'inherit',
            }}
          />
        </Tabs>
      </Box>

      {/* Basic Information Tab */}
      <TabPanel value={tabIndex} index={0}>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 6 }}>
            <Controller
              name="customer_name"
              control={control}
              render={({ field }) => (
                <InputField
                  {...field}
                  label="Customer Display Name *"
                  error={!!errors.customer_name}
                  helperText={errors.customer_name?.message}
                />
              )}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <Controller
              name="business_name"
              control={control}
              render={({ field }) => (
                <InputField
                  {...field}
                  value={field.value || ''}
                  label="Legal Business Name"
                  error={!!errors.business_name}
                  helperText={errors.business_name?.message}
                />
              )}
            />
          </Grid>

          <Grid size={{ xs: 12, md: 6 }}>
            <Controller
              name="phone"
              control={control}
              render={({ field }) => (
                <InputField
                  {...field}
                  value={field.value || ''}
                  label="Primary Phone Number"
                  placeholder="e.g. 9876543210"
                  error={!!errors.phone}
                  helperText={errors.phone?.message}
                />
              )}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <Controller
              name="alternate_phone"
              control={control}
              render={({ field }) => (
                <InputField
                  {...field}
                  value={field.value || ''}
                  label="Alternate Phone Number"
                  error={!!errors.alternate_phone}
                  helperText={errors.alternate_phone?.message}
                />
              )}
            />
          </Grid>

          <Grid size={{ xs: 12, md: 6 }}>
            <Controller
              name="email"
              control={control}
              render={({ field }) => (
                <InputField
                  {...field}
                  value={field.value || ''}
                  label="Contact Email Address"
                  type="email"
                  placeholder="e.g. buyer@example.com"
                  error={!!errors.email}
                  helperText={errors.email?.message}
                />
              )}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <Controller
              name="website"
              control={control}
              render={({ field }) => (
                <InputField
                  {...field}
                  value={field.value || ''}
                  label="Business Website"
                  placeholder="e.g. www.buyer.com"
                  error={!!errors.website}
                  helperText={errors.website?.message}
                />
              )}
            />
          </Grid>
        </Grid>
      </TabPanel>

      {/* Addresses Tab */}
      <TabPanel value={tabIndex} index={1}>
        <Grid container spacing={2}>
          {/* Billing Address */}
          <Grid size={{ xs: 12 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1, color: 'primary.main' }}>
              Billing Address Details
            </Typography>
          </Grid>

          <Grid size={{ xs: 12, md: 8 }}>
            <Controller
              name="billing_address_line1"
              control={control}
              render={({ field }) => (
                <InputField
                  {...field}
                  label="Address Line 1 *"
                  error={!!errors.billing_address_line1}
                  helperText={errors.billing_address_line1?.message}
                />
              )}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <Controller
              name="billing_pincode"
              control={control}
              render={({ field }) => (
                <InputField
                  {...field}
                  label="Postal Pincode *"
                  error={!!errors.billing_pincode}
                  helperText={errors.billing_pincode?.message}
                />
              )}
            />
          </Grid>

          <Grid size={{ xs: 12, md: 8 }}>
            <Controller
              name="billing_address_line2"
              control={control}
              render={({ field }) => (
                <InputField
                  {...field}
                  value={field.value || ''}
                  label="Address Line 2 (Optional)"
                  error={!!errors.billing_address_line2}
                  helperText={errors.billing_address_line2?.message}
                />
              )}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <Controller
              name="billing_district"
              control={control}
              render={({ field }) => (
                <InputField
                  {...field}
                  value={field.value || ''}
                  label="District"
                  error={!!errors.billing_district}
                  helperText={errors.billing_district?.message}
                />
              )}
            />
          </Grid>

          <Grid size={{ xs: 12, md: 4 }}>
            <Controller
              name="billing_city"
              control={control}
              render={({ field }) => (
                <InputField
                  {...field}
                  label="City / Town *"
                  error={!!errors.billing_city}
                  helperText={errors.billing_city?.message}
                />
              )}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <Controller
              name="billing_state"
              control={control}
              render={({ field }) => (
                <InputField
                  {...field}
                  select
                  label="State *"
                  error={!!errors.billing_state}
                  helperText={errors.billing_state?.message}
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
          <Grid size={{ xs: 12, md: 4 }}>
            <Controller
              name="billing_country"
              control={control}
              render={({ field }) => (
                <InputField
                  {...field}
                  label="Country *"
                  error={!!errors.billing_country}
                  helperText={errors.billing_country?.message}
                />
              )}
            />
          </Grid>

          {/* Shipping Address Header & Checkbox */}
          <Grid size={{ xs: 12 }} sx={{ mt: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 800, color: 'primary.main' }}>
                Shipping Address Details
              </Typography>
              <Controller
                name="same_as_billing"
                control={control}
                render={({ field }) => (
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={field.value}
                        onChange={(e) => field.onChange(e.target.checked)}
                      />
                    }
                    label={<Typography variant="body2" sx={{ fontWeight: 600 }}>Same as Billing Address</Typography>}
                  />
                )}
              />
            </Box>
          </Grid>

          {/* Shipping Address Fields (only active if not same_as_billing) */}
          {!sameAsBilling && (
            <>
              <Grid size={{ xs: 12, md: 8 }}>
                <Controller
                  name="shipping_address_line1"
                  control={control}
                  render={({ field }) => (
                    <InputField
                      {...field}
                      value={field.value || ''}
                      label="Shipping Address Line 1"
                      error={!!errors.shipping_address_line1}
                      helperText={errors.shipping_address_line1?.message}
                    />
                  )}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 4 }}>
                <Controller
                  name="shipping_pincode"
                  control={control}
                  render={({ field }) => (
                    <InputField
                      {...field}
                      value={field.value || ''}
                      label="Shipping Pincode"
                      error={!!errors.shipping_pincode}
                      helperText={errors.shipping_pincode?.message}
                    />
                  )}
                />
              </Grid>

              <Grid size={{ xs: 12, md: 8 }}>
                <Controller
                  name="shipping_address_line2"
                  control={control}
                  render={({ field }) => (
                    <InputField
                      {...field}
                      value={field.value || ''}
                      label="Shipping Address Line 2"
                      error={!!errors.shipping_address_line2}
                      helperText={errors.shipping_address_line2?.message}
                    />
                  )}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 4 }}>
                <Controller
                  name="shipping_district"
                  control={control}
                  render={({ field }) => (
                    <InputField
                      {...field}
                      value={field.value || ''}
                      label="Shipping District"
                      error={!!errors.shipping_district}
                      helperText={errors.shipping_district?.message}
                    />
                  )}
                />
              </Grid>

              <Grid size={{ xs: 12, md: 4 }}>
                <Controller
                  name="shipping_city"
                  control={control}
                  render={({ field }) => (
                    <InputField
                      {...field}
                      value={field.value || ''}
                      label="Shipping City"
                      error={!!errors.shipping_city}
                      helperText={errors.shipping_city?.message}
                    />
                  )}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 4 }}>
                <Controller
                  name="shipping_state"
                  control={control}
                  render={({ field }) => (
                    <InputField
                      {...field}
                      value={field.value || ''}
                      select
                      label="Shipping State"
                      error={!!errors.shipping_state}
                      helperText={errors.shipping_state?.message}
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
              <Grid size={{ xs: 12, md: 4 }}>
                <Controller
                  name="shipping_country"
                  control={control}
                  render={({ field }) => (
                    <InputField
                      {...field}
                      value={field.value || ''}
                      label="Shipping Country"
                      error={!!errors.shipping_country}
                      helperText={errors.shipping_country?.message}
                    />
                  )}
                />
              </Grid>
            </>
          )}
        </Grid>
      </TabPanel>

      {/* Taxation Tab */}
      <TabPanel value={tabIndex} index={2}>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 6 }}>
            <Controller
              name="customer_type"
              control={control}
              render={({ field }) => (
                <InputField
                  {...field}
                  select
                  label="Customer Type *"
                  error={!!errors.customer_type}
                  helperText={errors.customer_type?.message}
                >
                  <MenuItem value="Business">Business</MenuItem>
                  <MenuItem value="Individual">Individual</MenuItem>
                </InputField>
              )}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <Controller
              name="customer_category"
              control={control}
              render={({ field }) => (
                <InputField
                  {...field}
                  select
                  label="Customer Category *"
                  error={!!errors.customer_category}
                  helperText={errors.customer_category?.message}
                >
                  <MenuItem value="B2B">B2B (Business to Business)</MenuItem>
                  <MenuItem value="B2C">B2C (Business to Consumer)</MenuItem>
                  <MenuItem value="Export">Export</MenuItem>
                  <MenuItem value="SEZ">SEZ (Special Economic Zone)</MenuItem>
                </InputField>
              )}
            />
          </Grid>

          <Grid size={{ xs: 12, md: 6 }}>
            <Controller
              name="gstin"
              control={control}
              render={({ field }) => (
                <InputField
                  {...field}
                  value={field.value || ''}
                  label="GSTIN Number"
                  placeholder="e.g. 27AAAAA1111A1Z1"
                  error={!!errors.gstin}
                  helperText={errors.gstin?.message}
                />
              )}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <Controller
              name="pan"
              control={control}
              render={({ field }) => (
                <InputField
                  {...field}
                  value={field.value || ''}
                  label="PAN Number"
                  placeholder="e.g. AAAAA1111A"
                  error={!!errors.pan}
                  helperText={errors.pan?.message}
                />
              )}
            />
          </Grid>

          <Grid size={{ xs: 12, md: 6 }}>
            <Controller
              name="gst_treatment"
              control={control}
              render={({ field }) => (
                <InputField
                  {...field}
                  value={field.value || ''}
                  select
                  label="GST Treatment"
                  error={!!errors.gst_treatment}
                  helperText={errors.gst_treatment?.message}
                >
                  <MenuItem value="Regular">Regular Registered</MenuItem>
                  <MenuItem value="Composition">Composition Scheme</MenuItem>
                  <MenuItem value="Unregistered">Unregistered Business</MenuItem>
                  <MenuItem value="Consumer">Consumer</MenuItem>
                </InputField>
              )}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 6 }} sx={{ display: 'flex', alignItems: 'center', mt: 1 }}>
            <Controller
              name="reverse_charge"
              control={control}
              render={({ field }) => (
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={field.value}
                      onChange={(e) => field.onChange(e.target.checked)}
                    />
                  }
                  label={<Typography variant="body2" sx={{ fontWeight: 600 }}>Enable Reverse Charge (RC)</Typography>}
                />
              )}
            />
          </Grid>
        </Grid>
      </TabPanel>

      {/* Financials & Status Tab */}
      <TabPanel value={tabIndex} index={3}>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 6 }}>
            <Controller
              name="credit_limit"
              control={control}
              render={({ field }) => (
                <InputField
                  {...field}
                  type="number"
                  label="Credit Limit (INR)"
                  error={!!errors.credit_limit}
                  helperText={errors.credit_limit?.message}
                />
              )}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <Controller
              name="credit_days"
              control={control}
              render={({ field }) => (
                <InputField
                  {...field}
                  type="number"
                  label="Credit Period (Days)"
                  error={!!errors.credit_days}
                  helperText={errors.credit_days?.message}
                />
              )}
            />
          </Grid>

          <Grid size={{ xs: 12, md: 6 }}>
            <Controller
              name="opening_balance"
              control={control}
              render={({ field }) => (
                <InputField
                  {...field}
                  type="number"
                  label="Opening Balance (INR)"
                  disabled={!!customer} // Disable editing opening balance after creation
                  error={!!errors.opening_balance}
                  helperText={errors.opening_balance?.message}
                />
              )}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <Controller
              name="payment_terms"
              control={control}
              render={({ field }) => (
                <InputField
                  {...field}
                  value={field.value || ''}
                  label="Payment Terms"
                  placeholder="e.g. Net 30, Due on Receipt"
                  error={!!errors.payment_terms}
                  helperText={errors.payment_terms?.message}
                />
              )}
            />
          </Grid>

          <Grid size={{ xs: 12, md: 6 }}>
            <Controller
              name="status"
              control={control}
              render={({ field }) => (
                <InputField
                  {...field}
                  select
                  label="Status"
                  error={!!errors.status}
                  helperText={errors.status?.message}
                >
                  <MenuItem value="ACTIVE">ACTIVE</MenuItem>
                  <MenuItem value="INACTIVE">INACTIVE</MenuItem>
                </InputField>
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
                  value={field.value || ''}
                  label="Public/Customer Notes"
                  multiline
                  rows={2}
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
                  value={field.value || ''}
                  label="Internal Private Notes"
                  multiline
                  rows={2}
                  error={!!errors.internal_notes}
                  helperText={errors.internal_notes?.message}
                />
              )}
            />
          </Grid>
        </Grid>
      </TabPanel>

      {/* Buttons */}
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 2, mt: 4 }}>
        <SecondaryButton type="button" onClick={onCancel} disabled={loading}>
          Cancel
        </SecondaryButton>
        <PrimaryButton type="submit" loading={loading}>
          Save Customer
        </PrimaryButton>
      </Box>
    </form>
  );
};
