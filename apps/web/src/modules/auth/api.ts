import axios, { AxiosError } from "axios";

import type { CompanyMembership, RegisterPayload, RegisterPending, Session } from "./types";

const client = axios.create({ baseURL: import.meta.env.VITE_API_URL ?? "http://localhost:8000" });

export interface ApiFailure {
  status?: number;
  code?: string;
  message: string;
  userId?: string;
}

export function toApiFailure(error: unknown): ApiFailure {
  if (error instanceof AxiosError) {
    const detail = error.response?.data?.detail;
    return {
      status: error.response?.status,
      code: detail?.code,
      message: detail?.message ?? "Something went wrong. Please try again.",
      userId: detail?.userId,
    };
  }
  return { message: "Something went wrong. Please try again." };
}

export async function register(payload: RegisterPayload): Promise<RegisterPending> {
  return (await client.post<RegisterPending>("/auth/register", payload)).data;
}

export async function verifyEmail(userId: string, otp: string): Promise<Omit<Session, "companies">> {
  return (await client.post<Omit<Session, "companies">>("/auth/verify-email", { userId, otp })).data;
}

export async function resendOtp(userId: string): Promise<void> {
  await client.post("/auth/resend-otp", { userId });
}

export async function login(email: string, password: string): Promise<Session> {
  return (await client.post<Session>("/auth/login", { email, password })).data;
}

export async function listCompanies(accessToken: string): Promise<CompanyMembership[]> {
  return (await client.get<{ data: CompanyMembership[] }>("/auth/companies", authConfig(accessToken))).data.data;
}

export async function switchCompany(accessToken: string, companyId: string) {
  return (await client.post<{ accessToken: string; company: CompanyMembership }>(
    "/auth/switch-company", { company_id: companyId }, authConfig(accessToken),
  )).data;
}

export async function createCompany(accessToken: string, payload: Omit<RegisterPayload, "owner_name" | "email" | "password" | "phone">) {
  return (await client.post<CompanyMembership>("/companies", payload, authConfig(accessToken))).data;
}

export async function logout(accessToken: string): Promise<void> {
  await client.post("/auth/logout", undefined, authConfig(accessToken));
}

function authConfig(accessToken: string) {
  return { headers: { Authorization: `Bearer ${accessToken}` } };
}
