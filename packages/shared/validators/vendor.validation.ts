import { z } from 'zod';

export const GSTIN_REGEX = /^\d{2}[A-Z]{5}\d{4}[A-Z]\d[Z][A-Z\d]$/;
export const PAN_REGEX = /^[A-Z]{5}\d{4}[A-Z]$/;
export const PINCODE_REGEX = /^\d{6}$/;
export const PHONE_REGEX = /^\d{10,15}$/;
export const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;

export const vendorFormSchema = z.object({
  vendor_name: z.string().min(1, 'Vendor name is required').max(255),
  business_name: z.string().max(255).nullable().optional().or(z.literal('')),
  contact_person: z.string().max(255).nullable().optional().or(z.literal('')),
  phone: z
    .string()
    .refine((v) => !v || PHONE_REGEX.test(v.replace(/[\s-]/g, '')), {
      message: 'Phone must be between 10 and 15 digits',
    })
    .nullable()
    .optional()
    .or(z.literal('')),
  alternate_phone: z
    .string()
    .refine((v) => !v || PHONE_REGEX.test(v.replace(/[\s-]/g, '')), {
      message: 'Alternate phone must be between 10 and 15 digits',
    })
    .nullable()
    .optional()
    .or(z.literal('')),
  email: z
    .string()
    .email('Invalid email address')
    .nullable()
    .optional()
    .or(z.literal('')),
  website: z
    .string()
    .refine((v) => !v || v.startsWith('http://') || v.startsWith('https://') || /^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(v), {
      message: 'Invalid website URL',
    })
    .nullable()
    .optional()
    .or(z.literal('')),
  gstin: z
    .string()
    .refine((v) => !v || GSTIN_REGEX.test(v.toUpperCase()), {
      message: 'Invalid GSTIN format (e.g. 27AAAAA1111A1Z1)',
    })
    .transform((v) => v?.toUpperCase())
    .nullable()
    .optional()
    .or(z.literal('')),
  pan: z
    .string()
    .refine((v) => !v || PAN_REGEX.test(v.toUpperCase()), {
      message: 'Invalid PAN format (e.g. AAAAA1111A)',
    })
    .transform((v) => v?.toUpperCase())
    .nullable()
    .optional()
    .or(z.literal('')),
  vendor_type: z.enum(['Manufacturer', 'Distributor', 'Wholesaler', 'Retailer', 'Service Provider', 'Individual']),
  gst_treatment: z.string().max(100).nullable().optional().or(z.literal('')),
  msme_registered: z.boolean().default(false),
  reverse_charge: z.boolean().default(false),

  // Address
  address_line1: z.string().min(1, 'Address is required').max(255),
  address_line2: z.string().max(255).nullable().optional().or(z.literal('')),
  city: z.string().min(1, 'City is required').max(100),
  district: z.string().max(100).nullable().optional().or(z.literal('')),
  state: z.string().min(1, 'State is required').max(100),
  pincode: z.string().regex(PINCODE_REGEX, 'Pincode must be exactly 6 digits'),
  country: z.string().min(1).default('India'),

  // Bank Details
  account_holder_name: z.string().max(255).nullable().optional().or(z.literal('')),
  bank_name: z.string().max(255).nullable().optional().or(z.literal('')),
  account_number: z.string().max(100).nullable().optional().or(z.literal('')),
  ifsc_code: z
    .string()
    .refine((v) => !v || IFSC_REGEX.test(v.toUpperCase()), {
      message: 'Invalid IFSC code format (e.g. SBIN0001234)',
    })
    .transform((v) => v?.toUpperCase())
    .nullable()
    .optional()
    .or(z.literal('')),
  branch_name: z.string().max(255).nullable().optional().or(z.literal('')),
  upi_id: z.string().max(100).nullable().optional().or(z.literal('')),

  // Financials
  opening_balance: z.coerce.number().default(0),
  outstanding_balance: z.coerce.number().default(0),
  credit_days: z.coerce.number().int().min(0, 'Credit days must be 0 or more').default(0),
  payment_terms: z.string().max(100).nullable().optional().or(z.literal('')),

  // Business Details
  preferred_vendor: z.boolean().default(false),
  supply_category: z.string().max(100).nullable().optional().or(z.literal('')),
  notes: z.string().nullable().optional().or(z.literal('')),
  internal_notes: z.string().nullable().optional().or(z.literal('')),
  status: z.enum(['ACTIVE', 'INACTIVE']).default('ACTIVE'),
});

export type VendorFormValues = z.infer<typeof vendorFormSchema>;
