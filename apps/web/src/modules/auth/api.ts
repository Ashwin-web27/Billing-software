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

// ── Shared Bearer auth wrapper for master data APIs ──────────────────
import { useAuthStore } from "./store";

function headers() {
  const token = useAuthStore.getState().session?.accessToken;
  return { headers: { Authorization: `Bearer ${token}` } };
}

// Auto log out on token expiry (401 Unauthorized)
client.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      useAuthStore.getState().clearSession();
    }
    return Promise.reject(error);
  }
);

// ── Company Profile & Tax Config ─────────────────────────────────────
export interface CompanyProfile {
  id: string;
  legalName: string;
  gstin: string | null;
  state: string;
  address: string | null;
  logoUrl: string | null;
  bankName: string | null;
  bankAccountNo: string | null;
  bankIfsc: string | null;
}

export async function getCompanyProfile(): Promise<CompanyProfile> {
  return (await client.get<CompanyProfile>("/company", headers())).data;
}

export async function updateCompanyProfile(payload: Omit<CompanyProfile, "id">): Promise<CompanyProfile> {
  return (await client.put<CompanyProfile>("/company", {
    legal_name: payload.legalName,
    gstin: payload.gstin,
    state: payload.state,
    address: payload.address,
    logo_url: payload.logoUrl,
    bank_name: payload.bankName,
    bank_account_no: payload.bankAccountNo,
    bank_ifsc: payload.bankIfsc,
  }, headers())).data;
}

export interface TaxRate {
  id: string;
  companyId: string;
  name: string;
  rate: number;
  isActive: boolean;
}

export async function listTaxRates(): Promise<TaxRate[]> {
  return (await client.get<TaxRate[]>("/tax-rates", headers())).data;
}

export async function createTaxRate(payload: { name: string; rate: number }): Promise<TaxRate> {
  return (await client.post<TaxRate>("/tax-rates", payload, headers())).data;
}

export async function updateTaxRate(id: string, payload: { name: string; rate: number; is_active: boolean }): Promise<TaxRate> {
  return (await client.put<TaxRate>(`/tax-rates/${id}`, payload, headers())).data;
}

// ── Customers ────────────────────────────────────────────────────────
export interface Customer {
  id: string;
  companyId: string;
  name: string;
  gstin: string | null;
  state: string;
  contact: string | null;
  billingAddress: string;
  shippingAddress: string | null;
  creditTerms: string | null;
  creditLimit: number;
  openingBalance: number;
}

export interface CustomerListResponse {
  data: Customer[];
  meta: { page: number; limit: number; total: number };
}

export async function listCustomers(page: number, limit: number, search?: string): Promise<CustomerListResponse> {
  const params = new URLSearchParams();
  params.append("page", String(page));
  params.append("limit", String(limit));
  if (search) params.append("search", search);
  return (await client.get<CustomerListResponse>(`/customers?${params.toString()}`, headers())).data;
}

export async function createCustomer(payload: Omit<Customer, "id" | "companyId">): Promise<Customer> {
  return (await client.post<Customer>("/customers", {
    name: payload.name,
    gstin: payload.gstin,
    state: payload.state,
    contact: payload.contact,
    billing_address: payload.billingAddress,
    shipping_address: payload.shippingAddress,
    credit_terms: payload.creditTerms,
    credit_limit: payload.creditLimit,
    opening_balance: payload.openingBalance,
  }, headers())).data;
}

export async function updateCustomer(id: string, payload: Omit<Customer, "id" | "companyId">): Promise<Customer> {
  return (await client.put<Customer>(`/customers/${id}`, {
    name: payload.name,
    gstin: payload.gstin,
    state: payload.state,
    contact: payload.contact,
    billing_address: payload.billingAddress,
    shipping_address: payload.shippingAddress,
    credit_terms: payload.creditTerms,
    credit_limit: payload.creditLimit,
    opening_balance: payload.openingBalance,
  }, headers())).data;
}

export async function deleteCustomer(id: string): Promise<void> {
  await client.delete(`/customers/${id}`, headers());
}

export async function getCustomerOutstanding(id: string): Promise<number> {
  return (await client.get<number>(`/customers/${id}/outstanding`, headers())).data;
}

// ── Vendors ──────────────────────────────────────────────────────────
export interface Vendor {
  id: string;
  companyId: string;
  name: string;
  gstin: string | null;
  state: string;
  contact: string | null;
  address: string | null;
  bankDetails: string | null;
}

export interface VendorListResponse {
  data: Vendor[];
  meta: { page: number; limit: number; total: number };
}

export async function listVendors(page: number, limit: number, search?: string): Promise<VendorListResponse> {
  const params = new URLSearchParams();
  params.append("page", String(page));
  params.append("limit", String(limit));
  if (search) params.append("search", search);
  return (await client.get<VendorListResponse>(`/vendors?${params.toString()}`, headers())).data;
}

export async function createVendor(payload: Omit<Vendor, "id" | "companyId">): Promise<Vendor> {
  return (await client.post<Vendor>("/vendors", {
    name: payload.name,
    gstin: payload.gstin,
    state: payload.state,
    contact: payload.contact,
    address: payload.address,
    bank_details: payload.bankDetails,
  }, headers())).data;
}

export async function updateVendor(id: string, payload: Omit<Vendor, "id" | "companyId">): Promise<Vendor> {
  return (await client.put<Vendor>(`/vendors/${id}`, {
    name: payload.name,
    gstin: payload.gstin,
    state: payload.state,
    contact: payload.contact,
    address: payload.address,
    bank_details: payload.bankDetails,
  }, headers())).data;
}

export async function deleteVendor(id: string): Promise<void> {
  await client.delete(`/vendors/${id}`, headers());
}

export async function getVendorOutstanding(id: string): Promise<number> {
  return (await client.get<number>(`/vendors/${id}/outstanding`, headers())).data;
}

// ── Products ─────────────────────────────────────────────────────────
export interface Product {
  id: string;
  companyId: string;
  name: string;
  sku: string;
  hsnSacCode: string;
  gstRate: number;
  costPrice: number | null;
  sellingPrice: number;
  barcode: string | null;
  reorderLevel: number;
  unitOfMeasure: string;
  openingStock: number;
  productType: "raw_material" | "finished_good" | "trading_good" | "service";
}

export interface ProductListResponse {
  data: Product[];
  meta: { page: number; limit: number; total: number };
}

export async function listProducts(page: number, limit: number, search?: string): Promise<ProductListResponse> {
  const params = new URLSearchParams();
  params.append("page", String(page));
  params.append("limit", String(limit));
  if (search) params.append("search", search);
  return (await client.get<ProductListResponse>(`/products?${params.toString()}`, headers())).data;
}

export async function createProduct(payload: Omit<Product, "id" | "companyId">): Promise<Product> {
  return (await client.post<Product>("/products", {
    name: payload.name,
    sku: payload.sku,
    hsn_sac_code: payload.hsnSacCode,
    gst_rate: payload.gstRate,
    cost_price: payload.costPrice,
    selling_price: payload.sellingPrice,
    barcode: payload.barcode,
    reorder_level: payload.reorderLevel,
    unit_of_measure: payload.unitOfMeasure,
    opening_stock: payload.openingStock,
    product_type: payload.productType,
  }, headers())).data;
}

export async function updateProduct(id: string, payload: Omit<Product, "id" | "companyId">): Promise<Product> {
  return (await client.put<Product>(`/products/${id}`, {
    name: payload.name,
    sku: payload.sku,
    hsn_sac_code: payload.hsnSacCode,
    gst_rate: payload.gstRate,
    cost_price: payload.costPrice,
    selling_price: payload.sellingPrice,
    barcode: payload.barcode,
    reorder_level: payload.reorderLevel,
    unit_of_measure: payload.unitOfMeasure,
    opening_stock: payload.openingStock,
    product_type: payload.productType,
  }, headers())).data;
}

export async function deleteProduct(id: string): Promise<void> {
  await client.delete(`/products/${id}`, headers());
}

export async function getLowStockProducts(): Promise<Product[]> {
  return (await client.get<Product[]>("/products/low-stock", headers())).data;
}

export async function searchProducts(barcode?: string, q?: string): Promise<Product[]> {
  const params = new URLSearchParams();
  if (barcode) params.append("barcode", barcode);
  if (q) params.append("q", q);
  return (await client.get<Product[]>(`/products/search?${params.toString()}`, headers())).data;
}

export function getBarcodeUrl(id: string): string {
  const token = useAuthStore.getState().session?.accessToken;
  const baseUrl = import.meta.env.VITE_API_URL ?? "http://localhost:8000";
  return `${baseUrl}/products/${id}/barcode?token=${token}`;
}

export async function printBarcode(id: string): Promise<void> {
  await client.post(`/products/${id}/barcode/print`, {}, headers());
}

export interface ProductionInput {
  productId: string;
  productName: string;
  quantityConsumed: number;
}

export interface ProductionBatch {
  id: string;
  finishedProductId: string;
  finishedProductName: string;
  quantityProduced: number;
  notes: string | null;
  createdAt: string;
  inputs: ProductionInput[];
}

export async function listProductionBatches(): Promise<ProductionBatch[]> {
  return (await client.get<ProductionBatch[]>("/production-batches", headers())).data;
}

export async function createProductionBatch(payload: {
  finishedProductId: string;
  quantityProduced: number;
  notes?: string | null;
  inputs: { productId: string; quantityConsumed: number }[];
}): Promise<ProductionBatch> {
  return (await client.post<ProductionBatch>("/production-batches", payload, headers())).data;
}

export interface DashboardSummary {
  total_customers: number;
  total_vendors: number;
  total_products: number;
  low_stock_count: number;
  total_revenue: number;
  total_expenses: number;
  net_profit: number;
  recent_transactions: Array<{
    id: string;
    date: string;
    type: "sale" | "expense";
    name: string;
    amount: number;
    status: "paid" | "pending";
  }>;
  sales_graph_data: Array<{
    label: string;
    value: number;
  }>;
}

export async function getDashboardSummary(): Promise<DashboardSummary> {
  const token = useAuthStore.getState().session?.accessToken;
  const config = { headers: { Authorization: `Bearer ${token}` } };
  return (await client.get<DashboardSummary>("/dashboard", config)).data;
}

import type { CompanyUser } from "./types";

export async function listUsers(): Promise<{ data: CompanyUser[] }> {
  return (await client.get<{ data: CompanyUser[] }>("/users", headers())).data;
}

export async function createUser(payload: Omit<CompanyUser, "id"> & { password?: string }): Promise<CompanyUser> {
  return (await client.post<CompanyUser>("/users", payload, headers())).data;
}

export async function updateUser(id: string, payload: { role: string; permissions: string[] }): Promise<CompanyUser> {
  return (await client.put<CompanyUser>(`/users/${id}`, payload, headers())).data;
}

export async function deleteUser(id: string): Promise<void> {
  await client.delete(`/users/${id}`, headers());
}

// ── Inventory Ledger ──────────────────────────────────────────────────
export interface StockItem {
  productId: string;
  name: string;
  sku: string;
  currentStock: number;
  reorderLevel: number;
  unitOfMeasure: string;
  sellingPrice: number;
}

export interface StockListResponse {
  data: StockItem[];
  meta: { page: number; limit: number; total: number };
}

export interface LedgerItem {
  id: string;
  companyId: string;
  productId: string;
  productName: string;
  productSku: string;
  transactionType: string;
  referenceId: string | null;
  quantityChange: number;
  reason: string | null;
  createdAt: string;
}

export interface LedgerListResponse {
  data: LedgerItem[];
  meta: { page: number; limit: number; total: number };
}

export interface StockSummary {
  productId: string;
  name: string;
  sku: string;
  currentStock: number;
  reorderLevel: number;
  unitOfMeasure: string;
  openingStock: number;
  totalIn: number;
  totalOut: number;
}

export async function listStock(page: number, limit: number, search?: string, lowStockOnly?: boolean): Promise<StockListResponse> {
  const params = new URLSearchParams();
  params.append("page", String(page));
  params.append("limit", String(limit));
  if (search) params.append("search", search);
  if (lowStockOnly) params.append("low_stock_only", "true");
  return (await client.get<StockListResponse>(`/inventory/stock?${params.toString()}`, headers())).data;
}

export async function getStockSummary(productId: string): Promise<StockSummary> {
  return (await client.get<StockSummary>(`/inventory/stock/${productId}`, headers())).data;
}

export async function listLedger(
  page: number,
  limit: number,
  search?: string,
  productId?: string,
  transactionType?: string,
  startDate?: string,
  endDate?: string
): Promise<LedgerListResponse> {
  const params = new URLSearchParams();
  params.append("page", String(page));
  params.append("limit", String(limit));
  if (search) params.append("search", search);
  if (productId) params.append("product_id", productId);
  if (transactionType) params.append("transaction_type", transactionType);
  if (startDate) params.append("start_date", startDate);
  if (endDate) params.append("end_date", endDate);
  return (await client.get<LedgerListResponse>(`/inventory/ledger?${params.toString()}`, headers())).data;
}

export async function getProductLedger(productId: string, page: number, limit: number): Promise<LedgerListResponse> {
  const params = new URLSearchParams();
  params.append("page", String(page));
  params.append("limit", String(limit));
  return (await client.get<LedgerListResponse>(`/inventory/ledger/${productId}?${params.toString()}`, headers())).data;
}

export async function createAdjustment(payload: {
  productId: string;
  quantity: number;
  transactionType: string;
  reason: string;
}): Promise<LedgerItem> {
  return (await client.post<LedgerItem>("/inventory/adjustments", payload, headers())).data;
}

// ── Purchase Orders ──────────────────────────────────────────────────
export interface POItem {
  id: string;
  productId: string;
  productName: string;
  productSku: string;
  productUom: string;
  hsnSacCode: string;
  quantity: number;
  unitPrice: number;
  gstRate: number;
  quantityReceived: number;
}

export interface POReceiptHistory {
  id: string;
  productName: string;
  productSku: string;
  quantityReceived: number;
  receivedBy: string;
  receivedAt: string;
  reason: string | null;
}

export interface PurchaseOrder {
  id: string;
  companyId: string;
  vendorId: string;
  vendorName: string;
  poNumber: string;
  poDate: string;
  status: "draft" | "sent" | "partially_received" | "received" | "closed_with_shortfall";
  notes: string | null;
  closedAt: string | null;
  closedBy: string | null;
  closureReason: string | null;
  outstandingAmount: number;
  paidAmount: number;
  remainingAmount: number;
  items: POItem[];
  createdAt: string;
  updatedAt: string;
  subtotal: number;
  gstTotal: number;
  totalAmount: number;
  receiptHistory?: POReceiptHistory[];
}

export interface POListResponse {
  data: PurchaseOrder[];
  meta: { page: number; limit: number; total: number };
}

export async function listPurchaseOrders(
  page: number,
  limit: number,
  status?: string,
  search?: string
): Promise<POListResponse> {
  const params = new URLSearchParams();
  params.append("page", String(page));
  params.append("limit", String(limit));
  if (status) params.append("status", status);
  if (search) params.append("search", search);
  return (await client.get<POListResponse>(`/purchase-orders?${params.toString()}`, headers())).data;
}

export async function getPurchaseOrder(id: string): Promise<PurchaseOrder> {
  return (await client.get<PurchaseOrder>(`/purchase-orders/${id}`, headers())).data;
}

export async function createPurchaseOrder(payload: {
  vendorId: string;
  notes?: string | null;
  items: { productId: string; quantity: number; unitPrice: number }[];
}): Promise<PurchaseOrder> {
  return (await client.post<PurchaseOrder>("/purchase-orders", payload, headers())).data;
}

export async function updatePurchaseOrder(
  id: string,
  payload: {
    vendorId: string;
    notes?: string | null;
    items: { productId: string; quantity: number; unitPrice: number }[];
  }
): Promise<PurchaseOrder> {
  return (await client.put<PurchaseOrder>(`/purchase-orders/${id}`, payload, headers())).data;
}

export async function deletePurchaseOrder(id: string): Promise<void> {
  await client.delete(`/purchase-orders/${id}`, headers());
}

export async function sendPurchaseOrder(id: string): Promise<PurchaseOrder> {
  return (await client.post<PurchaseOrder>(`/purchase-orders/${id}/send`, {}, headers())).data;
}

export async function receiveGoods(
  id: string,
  items: { productId: string; quantityReceived: number }[]
): Promise<PurchaseOrder> {
  return (await client.post<PurchaseOrder>(`/purchase-orders/${id}/receive`, { items }, headers())).data;
}

export async function closePurchaseOrderWithShortfall(id: string, reason: string): Promise<PurchaseOrder> {
  return (await client.post<PurchaseOrder>(`/purchase-orders/${id}/close-with-shortfall`, { reason }, headers())).data;
}

export async function getPoPdf(id: string): Promise<Blob> {
  const response = await client.get(`/purchase-orders/${id}/pdf`, {
    ...headers(),
    responseType: "blob",
  });
  return response.data;
}

export async function listVendorPurchaseOrders(vendorId: string): Promise<PurchaseOrder[]> {
  // Filter POs for a vendor (using standard list endpoint with a search or separate filter if needed)
  // We can also query `/vendors/{id}/purchase-orders` which is listed in OpenAPI!
  return (await client.get<PurchaseOrder[]>(`/vendors/${vendorId}/purchase-orders`, headers())).data;
}

