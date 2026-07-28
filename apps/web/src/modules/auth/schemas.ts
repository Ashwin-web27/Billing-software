import { z } from "zod";

const requiredText = (label: string) => z.string().trim().min(2, `${label} is required.`);

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

export const registerSchema = z.object({
  owner_name: requiredText("Your name")
    .refine((val) => !/^\d+$/.test(val), "Name cannot contain only numbers."),
  email: z.email("Enter a valid email address."),
  password: z.string()
    .min(8, "Password must be at least 8 characters.")
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter (A-Z).")
    .regex(/[a-z]/, "Password must contain at least one lowercase letter (a-z).")
    .regex(/[0-9]/, "Password must contain at least one numeric digit (0-9).")
    .regex(/[^A-Za-z0-9]/, "Password must contain at least one special character."),
  phone: z.string().trim()
    .refine((val) => !val || /^[0-9]{10}$/.test(val), "Phone number must be exactly 10 digits.")
    .optional(),
  company_name: requiredText("Company name")
    .refine((val) => !/^\d+$/.test(val), "Business name cannot contain only numbers."),
  company_gstin: z.string().trim()
    .transform((val) => val.toUpperCase())
    .refine((val) => !val || GSTIN_REGEX.test(val), "Enter a valid 15-character GSTIN (e.g. 27ABCDE1234F1Z5).")
    .optional(),
  company_state: requiredText("Company state"),
});

export const loginSchema = z.object({
  email: z.email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

export type RegisterFormValues = z.infer<typeof registerSchema>;
export type LoginFormValues = z.infer<typeof loginSchema>;
