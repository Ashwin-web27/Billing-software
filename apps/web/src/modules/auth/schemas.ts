import { z } from "zod";

const requiredText = (label: string) => z.string().trim().min(2, `${label} is required.`);

export const registerSchema = z.object({
  owner_name: requiredText("Your name"),
  email: z.email("Enter a valid email address."),
  password: z.string().min(8, "Password must be at least 8 characters."),
  phone: z.string().trim().max(30).optional(),
  company_name: requiredText("Company name"),
  company_gstin: z.string().trim().max(15).optional(),
  company_state: requiredText("Company state"),
});

export const loginSchema = z.object({
  email: z.email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

export type RegisterFormValues = z.infer<typeof registerSchema>;
export type LoginFormValues = z.infer<typeof loginSchema>;
