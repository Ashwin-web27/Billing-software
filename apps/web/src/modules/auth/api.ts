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

export interface ForgotPasswordResponse {
  message: string;
  emailMasked: string;
  expiresInSeconds: number;
}

export async function forgotPassword(email: string): Promise<ForgotPasswordResponse> {
  return (await client.post<ForgotPasswordResponse>("/auth/forgot-password", { email })).data;
}

export async function resetPassword(payload: { email: string; otp: string; newPassword: string }): Promise<void> {
  await client.post("/auth/reset-password", payload);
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

export async function deactivateCompany(accessToken: string, companyId: string): Promise<CompanyMembership> {
  return (await client.post<CompanyMembership>(`/companies/${companyId}/deactivate`, undefined, authConfig(accessToken))).data;
}

export async function reactivateCompany(accessToken: string, companyId: string): Promise<CompanyMembership> {
  return (await client.post<CompanyMembership>(`/companies/${companyId}/reactivate`, undefined, authConfig(accessToken))).data;
}

export interface DeletionPreview {
  products: number;
  customers: number;
  vendors: number;
  purchaseOrders: number;
  invoices: number;
  payments: number;
  ledgerEntries: number;
  users: number;
}

export async function getDeletionPreview(accessToken: string, companyId: string): Promise<DeletionPreview> {
  return (await client.get<DeletionPreview>(`/companies/${companyId}/deletion-preview`, authConfig(accessToken))).data;
}

export async function deleteCompany(accessToken: string, companyId: string): Promise<void> {
  await client.delete(`/companies/${companyId}`, authConfig(accessToken));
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

export async function getCustomer(id: string): Promise<Customer> {
  return (await client.get<Customer>(`/customers/${id}`, headers())).data;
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
  currentStock?: number;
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

// ── Quotations ───────────────────────────────────────────────────────
export interface QuotationItem {
  id: string;
  productId: string;
  productName: string;
  productSku: string;
  productUom: string;
  hsnSacCode: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  gstRate: number;
  taxAmount: number;
  total: number;
}

export interface Quotation {
  id: string;
  companyId: string;
  customerId: string;
  customerName: string;
  quotationNumber: string;
  quotationDate: string;
  expiryDate: string | null;
  subtotal: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalAmount: number;
  placeOfSupply: string;
  status: "draft" | "sent" | "accepted" | "rejected" | "expired" | "converted";
  notes: string | null;
  items: QuotationItem[];
  createdAt: string;
  updatedAt: string;
}

export interface QuotationListResponse {
  data: Quotation[];
  meta: { page: number; limit: number; total: number };
}

export interface QuotationInput {
  customerId: string;
  quotationDate: string;
  expiryDate: string | null;
  placeOfSupply: string;
  notes?: string | null;
  items: {
    productId: string;
    quantity: number;
    unitPrice: number;
    discount?: number;
  }[];
}



export async function listQuotations(
  page: number,
  limit: number,
  status?: string,
  search?: string
): Promise<QuotationListResponse> {
  const params = new URLSearchParams();
  params.append("page", String(page));
  params.append("limit", String(limit));
  if (status) params.append("status", status);
  if (search) params.append("search", search);
  return (await client.get<QuotationListResponse>(`/quotations?${params.toString()}`, headers())).data;
}

export async function getQuotation(id: string): Promise<Quotation> {
  return (await client.get<Quotation>(`/quotations/${id}`, headers())).data;
}

export async function createQuotation(payload: QuotationInput): Promise<Quotation> {
  return (await client.post<Quotation>("/quotations", payload, headers())).data;
}

export async function updateQuotation(id: string, payload: QuotationInput): Promise<Quotation> {
  return (await client.put<Quotation>(`/quotations/${id}`, payload, headers())).data;
}

export async function deleteQuotation(id: string): Promise<void> {
  await client.delete(`/quotations/${id}`, headers());
}

export async function sendQuotation(id: string, channel: "email" | "whatsapp"): Promise<Quotation> {
  return (await client.post<Quotation>(`/quotations/${id}/send`, { channel }, headers())).data;
}

export async function acceptQuotation(id: string): Promise<Quotation> {
  return (await client.post<Quotation>(`/quotations/${id}/accept`, {}, headers())).data;
}

export async function rejectQuotation(id: string): Promise<Quotation> {
  return (await client.post<Quotation>(`/quotations/${id}/reject`, {}, headers())).data;
}

export async function duplicateQuotation(id: string): Promise<Quotation> {
  return (await client.post<Quotation>(`/quotations/${id}/duplicate`, {}, headers())).data;
}

export async function convertQuotationToInvoice(id: string): Promise<Invoice> {
  return (await client.post<Invoice>(`/quotations/${id}/convert`, {}, headers())).data;
}

export async function getQuotationPdf(id: string): Promise<Blob> {
  const response = await client.get(`/quotations/${id}/pdf`, {
    ...headers(),
    responseType: "blob",
  });
  return response.data;
}

// ── Invoices ──────────────────────────────────────────────────────────
export interface InvoiceItem {
  id: string;
  productId: string;
  productName: string;
  productSku: string;
  productUom: string;
  hsnSacCode: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  gstRate: number;
  taxAmount: number;
  total: number;
}

export interface Invoice {
  id: string;
  customerId: string;
  customerName: string;
  quotationId: string | null;
  invoiceNumber: string | null;
  invoiceDate: string;
  dueDate: string;
  status: "draft" | "finalized" | "partially_paid" | "paid" | "overdue";
  placeOfSupply: string;
  subtotal: number;
  discount: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalAmount: number;
  notes: string | null;
  items: InvoiceItem[];
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceListResponse {
  data: Invoice[];
  meta: { page: number; limit: number; total: number };
}

export interface InvoiceInput {
  customerId: string;
  invoiceDate: string;
  dueDate: string;
  placeOfSupply: string;
  notes?: string | null;
  items: {
    productId: string;
    quantity: number;
    unitPrice: number;
    discount?: number;
  }[];
}

export async function listInvoices(
  page: number,
  limit: number,
  status?: string,
  search?: string
): Promise<InvoiceListResponse> {
  const params = new URLSearchParams();
  params.append("page", String(page));
  params.append("limit", String(limit));
  if (status) params.append("status", status);
  if (search) params.append("search", search);
  return (await client.get<InvoiceListResponse>(`/invoices?${params.toString()}`, headers())).data;
}

export async function getInvoice(id: string): Promise<Invoice> {
  return (await client.get<Invoice>(`/invoices/${id}`, headers())).data;
}

export async function createInvoice(payload: InvoiceInput): Promise<Invoice> {
  return (await client.post<Invoice>("/invoices", payload, headers())).data;
}

export async function updateInvoice(id: string, payload: InvoiceInput): Promise<Invoice> {
  return (await client.put<Invoice>(`/invoices/${id}`, payload, headers())).data;
}

export async function deleteInvoice(id: string): Promise<void> {
  await client.delete(`/invoices/${id}`, headers());
}

export async function finalizeInvoice(id: string): Promise<Invoice> {
  return (await client.post<Invoice>(`/invoices/${id}/finalize`, {}, headers())).data;
}

export async function getInvoicePdf(id: string): Promise<Blob> {
  const response = await client.get(`/invoices/${id}/pdf`, {
    ...headers(),
    responseType: "blob",
  });
  return response.data;
}

export async function sendInvoiceEmail(id: string): Promise<void> {
  await client.post(`/invoices/${id}/send-email`, {}, headers());
}

export async function sendInvoiceWhatsapp(id: string): Promise<void> {
  await client.post(`/invoices/${id}/send-whatsapp`, {}, headers());
}

export async function listOutstandingInvoices(page: number, limit: number): Promise<InvoiceListResponse> {
  const params = new URLSearchParams();
  params.append("page", String(page));
  params.append("limit", String(limit));
  return (await client.get<InvoiceListResponse>(`/invoices/outstanding?${params.toString()}`, headers())).data;
}

export interface NotificationSendInput {
  channel: "email" | "whatsapp";
  recipient: string;
  documentType: "invoice" | "quotation" | "credit_note" | "debit_note" | "khata_statement" | "customer_statement" | "pdf";
  documentId: string;
}

export async function sendNotification(payload: {
  channel: "email" | "whatsapp";
  recipient: string;
  document_type: string;
  document_id: string;
}): Promise<void> {
  await client.post("/notifications/send", payload, headers());
}

// ==========================
// Payments API
// ==========================
export interface Payment {
  id: string;
  invoiceId: string;
  amount: number;
  paymentDate: string;
  paymentMethod: string;
  referenceNo?: string;
  createdAt: string;
}

export interface PaymentInput {
  invoiceId: string;
  amount: number;
  paymentDate: string;
  paymentMethod: string;
  referenceNo?: string;
}

export async function recordPayment(payload: PaymentInput): Promise<Payment> {
  return (await client.post<Payment>("/payments", payload, headers())).data;
}

export async function listInvoicePayments(invoiceId: string): Promise<Payment[]> {
  return (await client.get<Payment[]>(`/payments/invoice/${invoiceId}`, headers())).data;
}

// ==========================
// Invoice Returns API
// ==========================
export interface InvoiceReturnItemInput {
  productId: string;
  quantity: number;
}

export interface InvoiceReturnInput {
  invoiceId: string;
  returnDate: string;
  returnType: "saleable" | "defective";
  items: InvoiceReturnItemInput[];
  notes?: string;
}

export interface InvoiceReturnItem {
  productId: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  gstRate: number;
  taxAmount: number;
  total: number;
}

export interface InvoiceReturn {
  id: string;
  invoiceId: string;
  returnNumber: string;
  returnDate: string;
  returnType: "saleable" | "defective";
  subtotal: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalAmount: number;
  notes?: string;
  items: InvoiceReturnItem[];
  createdAt: string;
}

export async function createInvoiceReturn(payload: InvoiceReturnInput): Promise<InvoiceReturn> {
  return (await client.post<InvoiceReturn>("/invoice-returns", payload, headers())).data;
}

export async function listInvoiceReturns(invoiceId?: string): Promise<InvoiceReturn[]> {
  const url = invoiceId ? `/invoice-returns/invoice/${invoiceId}` : "/invoice-returns";
  return (await client.get<InvoiceReturn[]>(url, headers())).data;
}

// ==========================
// Credit Notes API
// ==========================
export interface CreditNoteInput {
  customerId: string;
  invoiceId?: string;
  creditNoteDate: string;
  totalAmount: number;
  notes?: string;
}

export interface ApplyCreditNoteInput {
  invoiceId: string;
  amount: number;
}

export interface CreditNote {
  id: string;
  customerId: string;
  invoiceId?: string;
  invoiceReturnId?: string;
  creditNoteNumber: string;
  creditNoteDate: string;
  type: "return" | "overpayment" | "manual";
  status: "open" | "partially_applied" | "fully_applied";
  totalAmount: number;
  appliedAmount: number;
  balanceAmount: number;
  notes?: string;
  createdAt: string;
}

export async function createCreditNote(payload: CreditNoteInput): Promise<CreditNote> {
  return (await client.post<CreditNote>("/credit-notes", payload, headers())).data;
}

export async function applyCreditNote(creditNoteId: string, payload: ApplyCreditNoteInput): Promise<CreditNote> {
  return (await client.post<CreditNote>(`/credit-notes/${creditNoteId}/apply`, payload, headers())).data;
}

export async function listCreditNotes(): Promise<CreditNote[]> {
  return (await client.get<CreditNote[]>("/credit-notes", headers())).data;
}

// ==========================
// Debit Notes API
// ==========================
export interface DebitNoteInput {
  customerId: string;
  invoiceId?: string;
  debitNoteDate: string;
  reason: "freight" | "packing" | "penalty" | "correction" | "other";
  subtotal: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalAmount: number;
  notes?: string;
}

export interface DebitNote {
  id: string;
  customerId: string;
  invoiceId?: string;
  debitNoteNumber: string;
  debitNoteDate: string;
  reason: string;
  subtotal: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalAmount: number;
  notes?: string;
  createdAt: string;
}

export async function createDebitNote(payload: DebitNoteInput): Promise<DebitNote> {
  return (await client.post<DebitNote>("/debit-notes", payload, headers())).data;
}

export async function listDebitNotes(): Promise<DebitNote[]> {
  return (await client.get<DebitNote[]>("/debit-notes", headers())).data;
}

export async function getDebitNotePdf(id: string): Promise<Blob> {
  const response = await client.get(`/debit-notes/${id}/pdf`, {
    ...headers(),
    responseType: "blob",
  });
  return response.data;
}

// ==========================
// Khata Ledger API
// ==========================
export interface KhataEntry {
  id: string;
  companyId: string;
  customerId: string;
  entryType: "opening_balance" | "invoice" | "payment" | "credit_note" | "credit_note_applied" | "debit_note" | "adjustment";
  amount: number;
  entryDate: string;
  referenceType?: string;
  referenceId?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface KhataLedgerResponse {
  entries: KhataEntry[];
  openingBalance: number;
  closingBalance: number;
  totalDebit: number;
  totalCredit: number;
}

export async function getKhataLedger(customerId: string, startDate?: string, endDate?: string): Promise<KhataLedgerResponse> {
  const params = new URLSearchParams();
  if (startDate) params.append("start_date", startDate);
  if (endDate) params.append("end_date", endDate);
  return (await client.get<KhataLedgerResponse>(`/khata/customer/${customerId}?${params.toString()}`, headers())).data;
}

export async function getKhataLedgerPdf(customerId: string, startDate?: string, endDate?: string): Promise<Blob> {
  const params = new URLSearchParams();
  if (startDate) params.append("start_date", startDate);
  if (endDate) params.append("end_date", endDate);
  const response = await client.get(`/khata/customer/${customerId}/pdf?${params.toString()}`, {
    ...headers(),
    responseType: "blob",
  });
  return response.data;
}

// Vendor Ledger API
// ==========================
export interface VendorLedgerEntry {
  id: string;
  companyId: string;
  vendorId: string;
  entryType: string;
  referenceType?: string;
  referenceId?: string;
  referenceNumber?: string;
  amount: number;
  runningBalance: number;
  entryDate: string;
  createdAt: string;
}

export interface VendorLedgerResponse {
  entries: VendorLedgerEntry[];
  openingBalance: number;
  closingBalance: number;
  totalDebit: number;
  totalCredit: number;
}

export interface VendorPaymentInput {
  amount: number;
  paymentDate: string;
  paymentMethod: string;
  referenceNumber?: string;
  remarks?: string;
}

export interface VendorPaymentResponse {
  id: string;
  companyId: string;
  purchaseOrderId: string;
  vendorId: string;
  amount: number;
  paymentDate: string;
  paymentMethod: string;
  referenceNumber?: string;
  remarks?: string;
  createdAt: string;
}

export async function getVendorLedger(vendorId: string, startDate?: string, endDate?: string): Promise<VendorLedgerResponse> {
  const params = new URLSearchParams();
  if (startDate) params.append("start_date", startDate);
  if (endDate) params.append("end_date", endDate);
  return (await client.get<VendorLedgerResponse>(`/vendor-ledger/vendor/${vendorId}?${params.toString()}`, headers())).data;
}

export async function getVendorLedgerPdf(vendorId: string, startDate?: string, endDate?: string): Promise<Blob> {
  const params = new URLSearchParams();
  if (startDate) params.append("start_date", startDate);
  if (endDate) params.append("end_date", endDate);
  const response = await client.get(`/vendor-ledger/vendor/${vendorId}/pdf?${params.toString()}`, {
    ...headers(),
    responseType: "blob",
  });
  return response.data;
}

export async function recordVendorPayment(poId: string, payload: VendorPaymentInput): Promise<VendorPaymentResponse> {
  return (await client.post<VendorPaymentResponse>(`/purchase-orders/${poId}/payments`, payload, headers())).data;
}

// ── REPORTS TYPES & APIS ─────────────────────────────────────────────

export interface SalesReportRow {
  period: string;
  invoiceCount: number;
  subtotal: number;
  discount: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalAmount: number;
  paidAmount: number;
  outstanding: number;
}

export interface SalesReportResponse {
  data: SalesReportRow[];
  summary: {
    total_invoices: number;
    total_subtotal: number;
    total_discount: number;
    total_cgst: number;
    total_sgst: number;
    total_igst: number;
    total_amount: number;
    total_paid: number;
    total_outstanding: number;
  };
}

export interface PurchaseReportRow {
  period: string;
  poCount: number;
  totalAmount: number;
  paidAmount: number;
  outstanding: number;
}

export interface PurchaseReportResponse {
  data: PurchaseReportRow[];
  summary: {
    total_pos: number;
    total_amount: number;
    total_paid: number;
    total_outstanding: number;
  };
}

export interface InventoryReportRow {
  productId: string;
  productName: string;
  sku: string;
  openingStock: number;
  stockIn: number;
  stockOut: number;
  currentStock: number;
  valuation: number;
}

export interface InventoryReportResponse {
  data: InventoryReportRow[];
  summary: {
    total_products: number;
    total_stock_value: number;
    total_qty_in: number;
    total_qty_out: number;
  };
}

export interface OutstandingRow {
  customerId: string;
  customerName: string;
  totalInvoiced: number;
  totalPaid: number;
  outstanding: number;
  overdueCount: number;
}

export interface FinancialReportResponse {
  data: OutstandingRow[];
  summary: {
    total_receivables: number;
    total_collected: number;
    total_billing: number;
  };
}

function buildReportParams(filters: {
  startDate?: string;
  endDate?: string;
  customerId?: string;
  vendorId?: string;
  productId?: string;
  status?: string;
  groupBy?: string;
}): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.startDate) params.append("startDate", filters.startDate);
  if (filters.endDate) params.append("endDate", filters.endDate);
  if (filters.customerId) params.append("customerId", filters.customerId);
  if (filters.vendorId) params.append("vendorId", filters.vendorId);
  if (filters.productId) params.append("productId", filters.productId);
  if (filters.status) params.append("status", filters.status);
  if (filters.groupBy) params.append("groupBy", filters.groupBy);
  return params;
}

export async function getSalesReport(filters: Parameters<typeof buildReportParams>[0]): Promise<SalesReportResponse> {
  const params = buildReportParams(filters);
  return (await client.get<SalesReportResponse>(`/reports/sales?${params.toString()}`, headers())).data;
}

export async function getPurchaseReport(filters: Parameters<typeof buildReportParams>[0]): Promise<PurchaseReportResponse> {
  const params = buildReportParams(filters);
  return (await client.get<PurchaseReportResponse>(`/reports/purchases?${params.toString()}`, headers())).data;
}

export async function getInventoryReport(filters: Parameters<typeof buildReportParams>[0]): Promise<InventoryReportResponse> {
  const params = buildReportParams(filters);
  return (await client.get<InventoryReportResponse>(`/reports/inventory?${params.toString()}`, headers())).data;
}

export async function getFinancialReport(filters: Parameters<typeof buildReportParams>[0]): Promise<FinancialReportResponse> {
  const params = buildReportParams(filters);
  return (await client.get<FinancialReportResponse>(`/reports/financial?${params.toString()}`, headers())).data;
}

export async function downloadReportFile(
  reportType: "sales" | "purchases" | "inventory" | "financial",
  format: "csv" | "pdf",
  filters: Parameters<typeof buildReportParams>[0]
): Promise<Blob> {
  const params = buildReportParams(filters);
  params.append("format", format);
  const response = await client.get(`/reports/export/${reportType}?${params.toString()}`, {
    ...headers(),
    responseType: "blob",
  });
  return response.data;
}

// ── GST TYPES & APIS ─────────────────────────────────────────────────
export interface GSTR1Row {
  invoiceNumber: string;
  invoiceDate: string;
  customerName: string;
  customerGstin: string | null;
  placeOfSupply: string;
  taxableValue: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalAmount: number;
}

export interface StateSummaryRow {
  state: string;
  supplyType: string;
  taxableValue: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalAmount: number;
}

export interface GSTR1Response {
  data: GSTR1Row[];
  b2b: GSTR1Row[];
  b2c: GSTR1Row[];
  hsnSummary: HSNSummaryRow[];
  stateSummary: StateSummaryRow[];
  summary: {
    total_invoices: number;
    total_taxable_value: number;
    total_cgst: number;
    total_sgst: number;
    total_igst: number;
    total_amount: number;
  };
}

export interface GSTR2Row {
  poNumber: string;
  poDate: string;
  vendorName: string;
  vendorGstin: string | null;
  state: string;
  taxableValue: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalAmount: number;
}

export interface GSTR2GroupedRow {
  vendorGstin: string | null;
  vendorName: string;
  hsnSacCode: string;
  taxType: string;
  taxableValue: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalAmount: number;
}

export interface GSTR2Response {
  data: GSTR2Row[];
  groupedData: GSTR2GroupedRow[];
  hsnSummary: HSNSummaryRow[];
  summary: {
    total_pos: number;
    total_taxable_value: number;
    total_cgst: number;
    total_sgst: number;
    total_igst: number;
    total_amount: number;
  };
}

export interface HSNSummaryRow {
  hsnSacCode: string;
  description: string | null;
  uom: string;
  totalQuantity: number;
  totalValue: number;
  taxableValue: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalAmount: number;
}

export interface HSNSummaryResponse {
  data: HSNSummaryRow[];
  summary: {
    total_hsn_codes: number;
    total_quantity: number;
    total_taxable_value: number;
    total_cgst: number;
    total_sgst: number;
    total_igst: number;
    total_amount: number;
  };
}

export interface GSTSummaryResponse {
  totalSalesTaxable: number;
  totalSalesCgst: number;
  totalSalesSgst: number;
  totalSalesIgst: number;
  totalSalesGst: number;
  totalPurchaseTaxable: number;
  totalPurchaseCgst: number;
  totalPurchaseSgst: number;
  totalPurchaseIgst: number;
  totalPurchaseGst: number;
  netCgstLiability: number;
  netSgstLiability: number;
  netIgstLiability: number;
  netTotalLiability: number;
}

export async function getGstr1Report(filters: { startDate?: string; endDate?: string }): Promise<GSTR1Response> {
  const params = new URLSearchParams();
  if (filters.startDate) params.append("startDate", filters.startDate);
  if (filters.endDate) params.append("endDate", filters.endDate);
  return (await client.get<GSTR1Response>(`/gst/gstr1?${params.toString()}`, headers())).data;
}

export async function getGstr2Report(filters: { startDate?: string; endDate?: string }): Promise<GSTR2Response> {
  const params = new URLSearchParams();
  if (filters.startDate) params.append("startDate", filters.startDate);
  if (filters.endDate) params.append("endDate", filters.endDate);
  return (await client.get<GSTR2Response>(`/gst/gstr2?${params.toString()}`, headers())).data;
}

export async function getHsnSummary(filters: { startDate?: string; endDate?: string }): Promise<HSNSummaryResponse> {
  const params = new URLSearchParams();
  if (filters.startDate) params.append("startDate", filters.startDate);
  if (filters.endDate) params.append("endDate", filters.endDate);
  return (await client.get<HSNSummaryResponse>(`/gst/hsn-summary?${params.toString()}`, headers())).data;
}

export async function getGstSummary(filters: { startDate?: string; endDate?: string }): Promise<GSTSummaryResponse> {
  const params = new URLSearchParams();
  if (filters.startDate) params.append("startDate", filters.startDate);
  if (filters.endDate) params.append("endDate", filters.endDate);
  return (await client.get<GSTSummaryResponse>(`/gst/summary?${params.toString()}`, headers())).data;
}

export async function downloadGstFile(
  reportType: "gstr1" | "gstr2" | "hsn",
  format: "csv" | "pdf",
  filters: { startDate?: string; endDate?: string }
): Promise<Blob> {
  const params = new URLSearchParams();
  if (filters.startDate) params.append("startDate", filters.startDate);
  if (filters.endDate) params.append("endDate", filters.endDate);
  params.append("format", format);
  const response = await client.get(`/gst/export/${reportType}?${params.toString()}`, {
    ...headers(),
    responseType: "blob",
  });
  return response.data;
}

// ── BARCODE APIS ─────────────────────────────────────────────────────
export function getBarcodePreviewUrl(productId: string): string {
  const baseUrl = client.defaults.baseURL ?? "http://localhost:8000";
  const token = useAuthStore.getState().session?.accessToken;
  return `${baseUrl}/barcode/preview/${productId}?token=${token}`;
}

export async function generateBarcodePdf(payload: {
  items: { productId: string; quantity: number }[];
  columns: number;
}): Promise<Blob> {
  const response = await client.post("/barcode/generate", payload, {
    ...headers(),
    responseType: "blob",
  });
  return response.data;
}

// ── E-WAY BILL TYPES & APIS ──────────────────────────────────────────
export interface EwayBill {
  id: string;
  companyId: string;
  invoiceId: string;
  invoiceNumber: string | null;
  customerName: string | null;
  ewayBillNumber: string | null;
  status: string;
  vehicleNumber: string;
  transporterName: string | null;
  transporterId: string | null;
  distanceKm: number;
  generatedAt: string;
  validUntil: string;
  cancelledAt: string | null;
  cancelReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EwayBillListResponse {
  data: EwayBill[];
  meta: { page: number; limit: number; total: number };
}

export async function listEwayBills(
  page: number,
  limit: number,
  status?: string,
  search?: string
): Promise<EwayBillListResponse> {
  const params = new URLSearchParams();
  params.append("page", String(page));
  params.append("limit", String(limit));
  if (status) params.append("status", status);
  if (search) params.append("search", search);
  return (await client.get<EwayBillListResponse>(`/eway-bills?${params.toString()}`, headers())).data;
}

export async function getEwayBill(id: string): Promise<EwayBill> {
  return (await client.get<EwayBill>(`/eway-bills/${id}`, headers())).data;
}

export async function createEwayBill(payload: {
  invoiceId: string;
  vehicleNumber: string;
  transporterName?: string;
  transporterId?: string;
  distanceKm: number;
}): Promise<EwayBill> {
  return (await client.post<EwayBill>("/eway-bills", payload, headers())).data;
}

export async function cancelEwayBill(id: string, reason: string): Promise<EwayBill> {
  return (await client.post<EwayBill>(`/eway-bills/${id}/cancel`, { reason }, headers())).data;
}

export async function updateEwayBillVehicle(id: string, vehicleNumber: string): Promise<EwayBill> {
  return (await client.put<EwayBill>(`/eway-bills/${id}/vehicle?vehicleNumber=${encodeURIComponent(vehicleNumber)}`, {}, headers())).data;
}




