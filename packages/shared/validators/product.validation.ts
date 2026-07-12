import { z } from 'zod';

export const HSN_SAC_REGEX = /^\d{4,10}$/;

export const productFormSchema = z.object({
  sku: z.string().min(1, 'SKU is required').max(100),
  barcode: z.string().max(100).nullable().optional().or(z.literal('')),
  qr_code: z.string().max(255).nullable().optional().or(z.literal('')),
  
  product_name: z.string().min(1, 'Product/Service name is required').max(255),
  description: z.string().max(500).nullable().optional().or(z.literal('')),
  product_type: z.enum(['Product', 'Service']),
  category: z.string().max(100).nullable().optional().or(z.literal('')),
  sub_category: z.string().max(100).nullable().optional().or(z.literal('')),
  brand: z.string().max(100).nullable().optional().or(z.literal('')),

  hsn_sac_code: z.string().regex(HSN_SAC_REGEX, 'HSN/SAC must be between 4 and 10 digits'),
  gst_rate: z.coerce.number().min(0, 'GST rate must be 0% or more').max(100, 'GST rate cannot exceed 100%'),

  purchase_price: z.coerce.number().min(0, 'Purchase price must be 0 or more').default(0),
  selling_price: z.coerce.number().min(0, 'Selling price must be 0 or more').default(0),
  mrp: z.coerce.number().min(0, 'MRP must be 0 or more').default(0),
  discount_percentage: z.coerce.number().min(0, 'Discount must be 0% or more').max(100, 'Discount cannot exceed 100%').default(0),

  unit_of_measure: z.string().min(1, 'Unit of measure is required').max(20).default('PCS'),
  opening_stock: z.coerce.number().int().min(0, 'Opening stock must be 0 or more').default(0),
  reorder_level: z.coerce.number().int().min(0, 'Reorder level must be 0 or more').default(0),
  minimum_stock: z.coerce.number().int().min(0, 'Minimum stock must be 0 or more').default(0),
  maximum_stock: z.coerce.number().int().min(0, 'Maximum stock must be 0 or more').default(0),

  warehouse_name: z.string().max(255).nullable().optional().or(z.literal('')),
  rack_number: z.string().max(100).nullable().optional().or(z.literal('')),
  shelf_number: z.string().max(100).nullable().optional().or(z.literal('')),

  preferred_vendor_id: z.string().uuid('Invalid Vendor ID').nullable().optional().or(z.literal('')),
  status: z.enum(['ACTIVE', 'INACTIVE']).default('ACTIVE'),
}).refine((data) => data.selling_price >= data.purchase_price, {
  message: 'Selling price cannot be less than purchase price',
  path: ['selling_price'],
}).refine((data) => data.mrp >= data.selling_price, {
  message: 'MRP cannot be less than selling price',
  path: ['mrp'],
});

export type ProductFormValues = z.infer<typeof productFormSchema>;
