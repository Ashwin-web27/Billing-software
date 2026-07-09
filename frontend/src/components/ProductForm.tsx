import React, { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Box,
  Tabs,
  Tab,
  Grid,
  MenuItem,
  CircularProgress,
} from '@mui/material';
import { productFormSchema, type ProductFormValues } from '../utils/product.validation';
import { InputField } from './Input';
import { PrimaryButton, SecondaryButton } from './Button';
import { useVendors } from '../hooks/useVendors';
import { useTaxes } from '../hooks/useTaxes';
import type { Product } from '../types/product';

interface ProductFormProps {
  product?: Product | null;
  onSave: (data: ProductFormValues) => Promise<void>;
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
      id={`product-form-tabpanel-${index}`}
      aria-labelledby={`product-form-tab-${index}`}
    >
      {value === index && <Box sx={{ pt: 3 }}>{children}</Box>}
    </div>
  );
};

export const ProductForm: React.FC<ProductFormProps> = ({
  product,
  onSave,
  onCancel,
  loading = false,
}) => {
  const [tabIndex, setTabIndex] = useState(0);

  // Load vendors list for preferred vendor selector
  const { data: vendorsData, isLoading: isLoadingVendors } = useVendors({
    page_size: 1000,
    status: 'ACTIVE',
  });

  // Load active taxes list
  const { data: taxesData } = useTaxes({ status: 'Active', page_size: 100 });
  const activeTaxes = taxesData?.items || [];
  const gstRates = [...activeTaxes];
  
  if (product && product.gst_rate !== undefined) {
    const hasCurrentRate = activeTaxes.some(t => Number(t.tax_percentage) === Number(product.gst_rate));
    if (!hasCurrentRate) {
      gstRates.push({
        id: 'legacy',
        tax_name: `GST ${product.gst_rate}% (Legacy)`,
        tax_percentage: product.gst_rate,
        tax_type: 'GST',
        status: 'Inactive',
        is_default: false,
        display_order: 999
      } as any);
    }
  }

  const defaultValues: Partial<ProductFormValues> = product
    ? {
        sku: product.sku,
        barcode: product.barcode || '',
        qr_code: product.qr_code || '',
        product_name: product.product_name,
        description: product.description || '',
        product_type: product.product_type,
        category: product.category || '',
        sub_category: product.sub_category || '',
        brand: product.brand || '',
        hsn_sac_code: product.hsn_sac_code,
        gst_rate: product.gst_rate,
        purchase_price: product.purchase_price,
        selling_price: product.selling_price,
        mrp: product.mrp,
        discount_percentage: product.discount_percentage,
        unit_of_measure: product.unit_of_measure,
        opening_stock: product.opening_stock,
        reorder_level: product.reorder_level,
        minimum_stock: product.minimum_stock,
        maximum_stock: product.maximum_stock,
        warehouse_name: product.warehouse_name || '',
        rack_number: product.rack_number || '',
        shelf_number: product.shelf_number || '',
        preferred_vendor_id: product.preferred_vendor_id || '',
        status: product.status,
      }
    : {
        sku: '',
        barcode: '',
        qr_code: '',
        product_name: '',
        description: '',
        product_type: 'Product',
        category: '',
        sub_category: '',
        brand: '',
        hsn_sac_code: '',
        gst_rate: 18.00,
        purchase_price: 0,
        selling_price: 0,
        mrp: 0,
        discount_percentage: 0,
        unit_of_measure: 'PCS',
        opening_stock: 0,
        reorder_level: 0,
        minimum_stock: 0,
        maximum_stock: 0,
        warehouse_name: '',
        rack_number: '',
        shelf_number: '',
        preferred_vendor_id: '',
        status: 'ACTIVE',
      };

  const {
    control,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema) as any,
    defaultValues: defaultValues as any,
  });

  const productType = watch('product_type');

  // Map each form field to the tab it belongs to
  const fieldTabMap: Record<string, number> = {
    product_name: 0,
    product_type: 0,
    sku: 0,
    barcode: 0,
    qr_code: 0,
    brand: 0,
    category: 0,
    sub_category: 0,
    preferred_vendor_id: 0,
    status: 0,
    description: 0,
    purchase_price: 1,
    selling_price: 1,
    mrp: 1,
    discount_percentage: 1,
    hsn_sac_code: 1,
    gst_rate: 1,
    unit_of_measure: 2,
    opening_stock: 2,
    reorder_level: 2,
    minimum_stock: 2,
    maximum_stock: 2,
    warehouse_name: 2,
    rack_number: 2,
    shelf_number: 2,
  };

  const onSubmit = async (data: ProductFormValues) => {
    // If it's a service, strip stock and warehouse fields
    if (data.product_type === 'Service') {
      data.opening_stock = 0;
      data.reorder_level = 0;
      data.minimum_stock = 0;
      data.maximum_stock = 0;
      data.warehouse_name = '';
      data.rack_number = '';
      data.shelf_number = '';
    }
    await onSave(data);
  };

  // When validation fails, auto-switch to the first tab that has errors
  const onFormError = (fieldErrors: Record<string, any>) => {
    const errorFields = Object.keys(fieldErrors);
    if (errorFields.length === 0) return;

    let firstErrorTab = tabIndex; // default to current
    let found = false;
    for (const field of errorFields) {
      const tab = fieldTabMap[field];
      if (tab !== undefined && !found) {
        firstErrorTab = tab;
        found = true;
      }
    }
    if (found && firstErrorTab !== tabIndex) {
      setTabIndex(firstErrorTab);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit, onFormError)}>
      <Box sx={{ width: '100%' }}>
        {/* Compute which tabs have errors */}
        {(() => {
          const errorFields = Object.keys(errors);
          const tabHasError = [false, false, false];
          for (const field of errorFields) {
            const tab = fieldTabMap[field];
            if (tab !== undefined) tabHasError[tab] = true;
          }

          const errorDot = (
            <Box
              component="span"
              sx={{
                display: 'inline-block',
                width: 8,
                height: 8,
                borderRadius: '50%',
                bgcolor: 'error.main',
                ml: 1,
              }}
            />
          );

          return (
            <Tabs
              value={tabIndex}
              onChange={(_, index) => setTabIndex(index)}
              variant="scrollable"
              scrollButtons="auto"
              sx={{ borderBottom: 1, borderColor: 'divider' }}
            >
              <Tab
                label={
                  <Box sx={{ display: 'flex', alignItems: 'center' }}>
                    Basic Information{tabHasError[0] && errorDot}
                  </Box>
                }
                id="product-form-tab-0"
              />
              <Tab
                label={
                  <Box sx={{ display: 'flex', alignItems: 'center' }}>
                    Pricing & Taxes{tabHasError[1] && errorDot}
                  </Box>
                }
                id="product-form-tab-1"
              />
              {productType === 'Product' && (
                <Tab
                  label={
                    <Box sx={{ display: 'flex', alignItems: 'center' }}>
                      Stock & Warehouse{tabHasError[2] && errorDot}
                    </Box>
                  }
                  id="product-form-tab-2"
                />
              )}
            </Tabs>
          );
        })()}

        {/* Basic Information Tab */}
        <TabPanel value={tabIndex} index={0}>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="product_name"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Product / Service Name"
                    required
                    error={!!errors.product_name}
                    helperText={errors.product_name?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="product_type"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    select
                    label="Type"
                    required
                    disabled={!!product} // Disable type changes on edit
                    error={!!errors.product_type}
                    helperText={errors.product_type?.message}
                    onChange={(e) => {
                      field.onChange(e);
                      // If user selects Service, switch tabs to avoid orphaned views
                      if (e.target.value === 'Service' && tabIndex === 2) {
                        setTabIndex(0);
                      }
                    }}
                  >
                    <MenuItem value="Product">Product (Inventory Item)</MenuItem>
                    <MenuItem value="Service">Service (Non-Inventory Billing)</MenuItem>
                  </InputField>
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="sku"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="SKU"
                    required
                    error={!!errors.sku}
                    helperText={errors.sku?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="barcode"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Barcode"
                    error={!!errors.barcode}
                    helperText={errors.barcode?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="qr_code"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="QR Code"
                    error={!!errors.qr_code}
                    helperText={errors.qr_code?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="brand"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Brand"
                    error={!!errors.brand}
                    helperText={errors.brand?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="category"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Category"
                    error={!!errors.category}
                    helperText={errors.category?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="sub_category"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Sub-Category"
                    error={!!errors.sub_category}
                    helperText={errors.sub_category?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="preferred_vendor_id"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    select
                    label="Preferred Vendor"
                    error={!!errors.preferred_vendor_id}
                    helperText={errors.preferred_vendor_id?.message}
                    slotProps={{
                      select: {
                        displayEmpty: true,
                      },
                    }}
                  >
                    <MenuItem value="">Select Vendor (None)</MenuItem>
                    {isLoadingVendors ? (
                      <MenuItem disabled>
                        <CircularProgress size={16} sx={{ mr: 1 }} /> Loading vendors...
                      </MenuItem>
                    ) : (
                      vendorsData?.items.map((vendor) => (
                        <MenuItem key={vendor.id} value={vendor.id}>
                          {vendor.vendor_name} ({vendor.vendor_code})
                        </MenuItem>
                      ))
                    )}
                  </InputField>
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
                    <MenuItem value="ACTIVE">ACTIVE</MenuItem>
                    <MenuItem value="INACTIVE">INACTIVE</MenuItem>
                  </InputField>
                )}
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <Controller
                name="description"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="Description"
                    multiline
                    rows={2}
                    error={!!errors.description}
                    helperText={errors.description?.message}
                  />
                )}
              />
            </Grid>
          </Grid>
        </TabPanel>

        {/* Pricing & Taxes Tab */}
        <TabPanel value={tabIndex} index={1}>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="purchase_price"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    type="number"
                    label="Purchase Price (₹)"
                    required
                    error={!!errors.purchase_price}
                    helperText={errors.purchase_price?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="selling_price"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    type="number"
                    label="Selling Price (₹)"
                    required
                    error={!!errors.selling_price}
                    helperText={errors.selling_price?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="mrp"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    type="number"
                    label="Maximum Retail Price (MRP - ₹)"
                    required
                    error={!!errors.mrp}
                    helperText={errors.mrp?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="discount_percentage"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    type="number"
                    label="Default Discount (%)"
                    error={!!errors.discount_percentage}
                    helperText={errors.discount_percentage?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="hsn_sac_code"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    label="HSN / SAC Code"
                    required
                    error={!!errors.hsn_sac_code}
                    helperText={errors.hsn_sac_code?.message}
                  />
                )}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Controller
                name="gst_rate"
                control={control}
                render={({ field }) => (
                  <InputField
                    {...field}
                    select
                    label="GST Rate (%)"
                    required
                    error={!!errors.gst_rate}
                    helperText={errors.gst_rate?.message}
                  >
                    {gstRates.map((t) => (
                      <MenuItem key={t.id} value={Number(t.tax_percentage)}>
                        {t.tax_name} ({Number(t.tax_percentage)}%)
                      </MenuItem>
                    ))}
                  </InputField>
                )}
              />
            </Grid>
          </Grid>
        </TabPanel>

        {/* Stock & Warehouse Tab */}
        {productType === 'Product' && (
          <TabPanel value={tabIndex} index={2}>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Controller
                  name="unit_of_measure"
                  control={control}
                  render={({ field }) => (
                    <InputField
                      {...field}
                      select
                      label="Unit of Measure"
                      required
                      error={!!errors.unit_of_measure}
                      helperText={errors.unit_of_measure?.message}
                    >
                      <MenuItem value="PCS">Piece (PCS)</MenuItem>
                      <MenuItem value="BOX">Box</MenuItem>
                      <MenuItem value="PKT">Packet (PKT)</MenuItem>
                      <MenuItem value="KG">Kilogram (KG)</MenuItem>
                      <MenuItem value="G">Gram (G)</MenuItem>
                      <MenuItem value="L">Liter (L)</MenuItem>
                      <MenuItem value="M">Meter (M)</MenuItem>
                      <MenuItem value="BDL">Bundle (BDL)</MenuItem>
                      <MenuItem value="DZ">Dozen (DZ)</MenuItem>
                      <MenuItem value="NOS">Numbers (NOS)</MenuItem>
                    </InputField>
                  )}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Controller
                  name="opening_stock"
                  control={control}
                  render={({ field }) => (
                    <InputField
                      {...field}
                      type="number"
                      label="Opening Stock"
                      disabled={!!product} // Read-only on updates
                      error={!!errors.opening_stock}
                      helperText={errors.opening_stock?.message}
                    />
                  )}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Controller
                  name="reorder_level"
                  control={control}
                  render={({ field }) => (
                    <InputField
                      {...field}
                      type="number"
                      label="Reorder Level"
                      error={!!errors.reorder_level}
                      helperText={errors.reorder_level?.message}
                    />
                  )}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Controller
                  name="minimum_stock"
                  control={control}
                  render={({ field }) => (
                    <InputField
                      {...field}
                      type="number"
                      label="Minimum Stock"
                      error={!!errors.minimum_stock}
                      helperText={errors.minimum_stock?.message}
                    />
                  )}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Controller
                  name="maximum_stock"
                  control={control}
                  render={({ field }) => (
                    <InputField
                      {...field}
                      type="number"
                      label="Maximum Stock"
                      error={!!errors.maximum_stock}
                      helperText={errors.maximum_stock?.message}
                    />
                  )}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Controller
                  name="warehouse_name"
                  control={control}
                  render={({ field }) => (
                    <InputField
                      {...field}
                      label="Warehouse Name"
                      error={!!errors.warehouse_name}
                      helperText={errors.warehouse_name?.message}
                    />
                  )}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Controller
                  name="rack_number"
                  control={control}
                  render={({ field }) => (
                    <InputField
                      {...field}
                      label="Rack Number"
                      error={!!errors.rack_number}
                      helperText={errors.rack_number?.message}
                    />
                  )}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Controller
                  name="shelf_number"
                  control={control}
                  render={({ field }) => (
                    <InputField
                      {...field}
                      label="Shelf Number"
                      error={!!errors.shelf_number}
                      helperText={errors.shelf_number?.message}
                    />
                  )}
                />
              </Grid>
            </Grid>
          </TabPanel>
        )}

        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 2, mt: 3 }}>
          <SecondaryButton onClick={onCancel} disabled={loading}>
            Cancel
          </SecondaryButton>
          <PrimaryButton type="submit" loading={loading}>
            {product ? 'Update Product' : 'Save Product'}
          </PrimaryButton>
        </Box>
      </Box>
    </form>
  );
};
