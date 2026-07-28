import axios from "axios";
import { Platform } from "react-native";
import Constants from "expo-constants";
import { useAuthStore, type Session } from "./store";

export const getApiBaseUrl = (): string => {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }
  const debuggerHost = Constants.expoConfig?.hostUri || (Constants as any).manifest?.debuggerHost;
  if (debuggerHost) {
    const hostIp = debuggerHost.split(":")[0];
    if (hostIp) {
      return `http://${hostIp}:8000`;
    }
  }
  if (typeof __DEV__ !== "undefined" && !__DEV__) {
    return "https://billingapi.lmsoftwaresolutions.com";
  }
  return Platform.select({
    android: "http://192.168.1.13:8000",
    default: "http://localhost:8000",
  })!;
};

export const BASE_URL = getApiBaseUrl();

const client = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
});

export async function refreshAccessToken(refreshToken: string): Promise<string> {
  const res = await axios.post<{ accessToken: string }>(`${BASE_URL}/auth/refresh`, {
    refreshToken,
  });
  return res.data.accessToken;
}

let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (err: any) => void;
}> = [];

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else if (token) {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

// Automatic silent token refresh on 401 Unauthorized
client.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && originalRequest && !originalRequest._retry) {
      const url = originalRequest.url || "";
      if (url.includes("/auth/login") || url.includes("/auth/refresh") || url.includes("/auth/verify-email")) {
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            return client(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      const session = useAuthStore.getState().session;
      if (session?.refreshToken) {
        try {
          const newAccessToken = await refreshAccessToken(session.refreshToken);
          useAuthStore.getState().updateAccessToken(newAccessToken);
          originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
          processQueue(null, newAccessToken);
          return client(originalRequest);
        } catch (refreshErr) {
          processQueue(refreshErr, null);
          useAuthStore.getState().clearSession();
          return Promise.reject(refreshErr);
        } finally {
          isRefreshing = false;
        }
      } else {
        useAuthStore.getState().clearSession();
      }
    }

    return Promise.reject(error);
  }
);

function headers() {
  const token = useAuthStore.getState().session?.accessToken;
  return { headers: { Authorization: `Bearer ${token}` } };
}

// ── Auth APIs ────────────────────────────────────────────────────────
export async function login(email: string, password: string): Promise<Session> {
  const res = await client.post<Session>("/auth/login", { email, password });
  return res.data;
}

export async function register(payload: any) {
  const res = await client.post<{ userId: string; emailMasked: string }>("/auth/register", payload);
  return res.data;
}

export async function verifyEmail(userId: string, otp: string): Promise<Session> {
  const res = await client.post<Session>("/auth/verify-email", { userId, otp });
  return res.data;
}

export async function resendOtp(userId: string): Promise<void> {
  await client.post("/auth/resend-otp", { userId });
}

export async function forgotPassword(email: string): Promise<{ message: string; emailMasked: string; expiresInSeconds: number }> {
  const res = await client.post<{ message: string; emailMasked: string; expiresInSeconds: number }>("/auth/forgot-password", { email });
  return res.data;
}

export async function resetPassword(payload: any): Promise<void> {
  await client.post("/auth/reset-password", payload);
}


export async function switchCompany(companyId: string) {
  const res = await client.post<{ accessToken: string; company: any }>("/auth/switch-company", { company_id: companyId }, headers());
  return res.data;
}

export async function createCompany(payload: any) {
  const res = await client.post<any>("/companies", payload, headers());
  return res.data;
}

export async function logout(): Promise<void> {
  try {
    const token = useAuthStore.getState().session?.accessToken;
    if (token) {
      await client.post("/auth/logout", undefined, headers());
    }
  } catch { }
}

// ── Company Settings & Tax Config ─────────────────────────────────────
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

export async function getCustomer(id: string): Promise<Customer> {
  const res = await client.get<Customer>(`/customers/${id}`, headers());
  return res.data;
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
  productType?: string;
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

// ── Production Batches ───────────────────────────────────────────────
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
  }, headers())).data;
}

export async function deleteProduct(id: string): Promise<void> {
  await client.delete(`/products/${id}`, headers());
}

export async function searchProducts(barcode?: string, q?: string): Promise<Product[]> {
  const params = new URLSearchParams();
  if (barcode) params.append("barcode", barcode);
  if (q) params.append("q", q);
  const res = await client.get<Product[]>(`/products/search?${params.toString()}`, headers());
  return res.data;
}

export function getBarcodeUrl(id: string): string {
  const token = useAuthStore.getState().session?.accessToken;
  return `${BASE_URL}/products/${id}/barcode?token=${token}`;
}
export function getApiFailure(err: any): string {
  const detail = err.response?.data?.detail;
  if (typeof detail === "string") {
    return detail;
  }
  if (Array.isArray(detail)) {
    return detail
      .map((d: any) => {
        const field = d.loc && d.loc.length > 0 ? d.loc[d.loc.length - 1] : "";
        return field ? `${field}: ${d.msg}` : d.msg;
      })
      .join(", ");
  }
  if (detail?.message) {
    return detail.message;
  }
  return err.response?.data?.message || err.message || "Request failed";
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
  const res = await client.get<DashboardSummary>("/dashboard", headers());
  return res.data;
}

export interface CompanyUser {
  id: string;
  name: string;
  email: string;
  role: string;
  permissions: string[];
}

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
  const res = await client.get<StockListResponse>(`/inventory/stock?${params.toString()}`, headers());
  return res.data;
}

export async function getStockSummary(productId: string): Promise<StockSummary> {
  const res = await client.get<StockSummary>(`/inventory/stock/${productId}`, headers());
  return res.data;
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
  const res = await client.get<LedgerListResponse>(`/inventory/ledger?${params.toString()}`, headers());
  return res.data;
}

export async function getProductLedger(productId: string, page: number, limit: number): Promise<LedgerListResponse> {
  const params = new URLSearchParams();
  params.append("page", String(page));
  params.append("limit", String(limit));
  const res = await client.get<LedgerListResponse>(`/inventory/ledger/${productId}?${params.toString()}`, headers());
  return res.data;
}

export async function createAdjustment(payload: {
  productId: string;
  quantity: number;
  transactionType: string;
  reason: string;
}): Promise<LedgerItem> {
  const res = await client.post<LedgerItem>("/inventory/adjustments", payload, headers());
  return res.data;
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

export interface PurchaseOrder {
  id: string;
  companyId: string;
  vendorId: string;
  vendorName: string;
  poNumber: string;
  poDate: string;
  status: "draft" | "sent" | "partially_received" | "received";
  notes: string | null;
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

export interface POReceiptHistory {
  id: string;
  productName: string;
  productSku: string;
  quantityReceived: number;
  receivedBy: string;
  receivedAt: string;
  reason: string | null;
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
  const res = await client.get<POListResponse>(`/purchase-orders?${params.toString()}`, headers());
  return res.data;
}

export async function listVendorPurchaseOrders(vendorId: string): Promise<PurchaseOrder[]> {
  const res = await client.get<PurchaseOrder[]>(`/vendors/${vendorId}/purchase-orders`, headers());
  return res.data;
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
  const res = await client.get<QuotationListResponse>(`/quotations?${params.toString()}`, headers());
  return res.data;
}

export async function getQuotation(id: string): Promise<Quotation> {
  const res = await client.get<Quotation>(`/quotations/${id}`, headers());
  return res.data;
}

export async function createQuotation(payload: QuotationInput): Promise<Quotation> {
  const res = await client.post<Quotation>("/quotations", payload, headers());
  return res.data;
}

export async function updateQuotation(id: string, payload: QuotationInput): Promise<Quotation> {
  const res = await client.put<Quotation>(`/quotations/${id}`, payload, headers());
  return res.data;
}

export async function deleteQuotation(id: string): Promise<void> {
  await client.delete(`/quotations/${id}`, headers());
}

export async function sendQuotation(id: string, channel: "email" | "whatsapp"): Promise<Quotation> {
  const res = await client.post<Quotation>(`/quotations/${id}/send`, { channel }, headers());
  return res.data;
}

export async function acceptQuotation(id: string): Promise<Quotation> {
  const res = await client.post<Quotation>(`/quotations/${id}/accept`, {}, headers());
  return res.data;
}

export async function rejectQuotation(id: string): Promise<Quotation> {
  const res = await client.post<Quotation>(`/quotations/${id}/reject`, {}, headers());
  return res.data;
}

export async function duplicateQuotation(id: string): Promise<Quotation> {
  const res = await client.post<Quotation>(`/quotations/${id}/duplicate`, {}, headers());
  return res.data;
}

export async function convertQuotationToInvoice(id: string): Promise<Invoice> {
  const res = await client.post<Invoice>(`/quotations/${id}/convert`, {}, headers());
  return res.data;
}

export async function getQuotationPdf(id: string): Promise<any> {
  const res = await client.get(`/quotations/${id}/pdf`, {
    ...headers(),
    responseType: "blob",
  });
  return res.data;
}

export async function getPurchaseOrder(id: string): Promise<PurchaseOrder> {
  const res = await client.get<PurchaseOrder>(`/purchase-orders/${id}`, headers());
  return res.data;
}

export async function createPurchaseOrder(payload: {
  vendorId: string;
  notes?: string | null;
  items: { productId: string; quantity: number; unitPrice: number }[];
}): Promise<PurchaseOrder> {
  const res = await client.post<PurchaseOrder>("/purchase-orders", payload, headers());
  return res.data;
}

export async function updatePurchaseOrder(
  id: string,
  payload: {
    vendorId: string;
    notes?: string | null;
    items: { productId: string; quantity: number; unitPrice: number }[];
  }
): Promise<PurchaseOrder> {
  const res = await client.put<PurchaseOrder>(`/purchase-orders/${id}`, payload, headers());
  return res.data;
}

export async function deletePurchaseOrder(id: string): Promise<void> {
  await client.delete(`/purchase-orders/${id}`, headers());
}

export async function sendPurchaseOrder(id: string): Promise<PurchaseOrder> {
  const res = await client.post<PurchaseOrder>(`/purchase-orders/${id}/send`, {}, headers());
  return res.data;
}

export async function receiveGoods(
  id: string,
  items: { productId: string; quantityReceived: number }[]
): Promise<PurchaseOrder> {
  const res = await client.post<PurchaseOrder>(`/purchase-orders/${id}/receive`, { items }, headers());
  return res.data;
}

export async function getPoPdf(id: string): Promise<any> {
  // Mobile app downloading/viewing PDF - usually handled via base64 or blob depending on Expo DocumentPicker / FileSystem
  const res = await client.get(`/purchase-orders/${id}/pdf`, {
    ...headers(),
    responseType: "blob",
  });
  return res.data;
}

// ── Invoices ──────────────────────────────────────────────────────────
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
  outstandingAmount?: number;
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
  const res = await client.get<InvoiceListResponse>(`/invoices?${params.toString()}`, headers());
  return res.data;
}

export async function getInvoice(id: string): Promise<Invoice> {
  const res = await client.get<Invoice>(`/invoices/${id}`, headers());
  return res.data;
}

export async function createInvoice(payload: InvoiceInput): Promise<Invoice> {
  const res = await client.post<Invoice>("/invoices", payload, headers());
  return res.data;
}

export async function updateInvoice(id: string, payload: InvoiceInput): Promise<Invoice> {
  const res = await client.put<Invoice>(`/invoices/${id}`, payload, headers());
  return res.data;
}

export async function deleteInvoice(id: string): Promise<void> {
  await client.delete(`/invoices/${id}`, headers());
}

export async function finalizeInvoice(id: string): Promise<Invoice> {
  const res = await client.post<Invoice>(`/invoices/${id}/finalize`, {}, headers());
  return res.data;
}

export async function getInvoicePdf(id: string): Promise<any> {
  const res = await client.get(`/invoices/${id}/pdf`, {
    ...headers(),
    responseType: "blob",
  });
  return res.data;
}

export async function sendInvoiceEmail(id: string): Promise<void> {
  await client.post(`/invoices/${id}/send-email`, {}, headers());
}

export async function sendInvoiceWhatsapp(id: string): Promise<void> {
  await client.post(`/invoices/${id}/send-whatsapp`, {}, headers());
}

export async function sendNotification(payload: {
  channel: "email" | "whatsapp";
  recipient: string;
  document_type: string;
  document_id: string;
}): Promise<void> {
  await client.post("/notifications/send", payload, headers());
}

export async function listOutstandingInvoices(page: number, limit: number): Promise<InvoiceListResponse> {
  const params = new URLSearchParams();
  params.append("page", String(page));
  params.append("limit", String(limit));
  const res = await client.get<InvoiceListResponse>(`/invoices/outstanding?${params.toString()}`, headers());
  return res.data;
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
  const res = await client.post<Payment>("/payments", payload, headers());
  return res.data;
}

export async function listInvoicePayments(invoiceId: string): Promise<Payment[]> {
  const res = await client.get<Payment[]>(`/payments/invoice/${invoiceId}`, headers());
  return res.data;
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
  const res = await client.post<InvoiceReturn>("/invoice-returns", payload, headers());
  return res.data;
}

export async function listInvoiceReturns(invoiceId?: string): Promise<InvoiceReturn[]> {
  const url = invoiceId ? `/invoice-returns/invoice/${invoiceId}` : "/invoice-returns";
  const res = await client.get<InvoiceReturn[]>(url, headers());
  return res.data;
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
  const res = await client.post<CreditNote>("/credit-notes", payload, headers());
  return res.data;
}

export async function applyCreditNote(creditNoteId: string, payload: ApplyCreditNoteInput): Promise<CreditNote> {
  const res = await client.post<CreditNote>(`/credit-notes/${creditNoteId}/apply`, payload, headers());
  return res.data;
}

export async function listCreditNotes(): Promise<CreditNote[]> {
  const res = await client.get<CreditNote[]>("/credit-notes", headers());
  return res.data;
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
  const res = await client.post<DebitNote>("/debit-notes", payload, headers());
  return res.data;
}

export async function listDebitNotes(): Promise<DebitNote[]> {
  const res = await client.get<DebitNote[]>("/debit-notes", headers());
  return res.data;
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
  const res = await client.get<KhataLedgerResponse>(`/khata/customer/${customerId}?${params.toString()}`, headers());
  return res.data;
}

// ==========================
// Barcode APIs
// ==========================
export function getBarcodePreviewUrl(productId: string): string {
  const baseUrl = BASE_URL ?? "http://localhost:8000";
  const token = useAuthStore.getState().session?.accessToken;
  return `${baseUrl}/barcode/preview/${productId}?token=${token}`;
}

export async function generateBarcodePdf(payload: {
  items: { productId: string; quantity: number }[];
  columns: number;
}): Promise<Blob> {
  const res = await client.post("/barcode/generate", payload, {
    ...headers(),
    responseType: "blob",
  });
  return res.data;
}

// ==========================
// E-Way Bill APIs
// ==========================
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
  const res = await client.get<EwayBillListResponse>(`/eway-bills?${params.toString()}`, headers());
  return res.data;
}

export async function getEwayBill(id: string): Promise<EwayBill> {
  const res = await client.get<EwayBill>(`/eway-bills/${id}`, headers());
  return res.data;
}

export async function createEwayBill(payload: {
  invoiceId: string;
  vehicleNumber: string;
  transporterName?: string;
  transporterId?: string;
  distanceKm: number;
}): Promise<EwayBill> {
  const res = await client.post<EwayBill>("/eway-bills", payload, headers());
  return res.data;
}

export async function cancelEwayBill(id: string, reason: string): Promise<EwayBill> {
  const res = await client.post<EwayBill>(`/eway-bills/${id}/cancel`, { reason }, headers());
  return res.data;
}

export async function updateEwayBillVehicle(id: string, vehicleNumber: string): Promise<EwayBill> {
  const res = await client.put<EwayBill>(`/eway-bills/${id}/vehicle?vehicleNumber=${encodeURIComponent(vehicleNumber)}`, {}, headers());
  return res.data;
}

// ==========================
// Reports APIs
// ==========================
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
  const res = await client.get<SalesReportResponse>(`/reports/sales?${params.toString()}`, headers());
  return res.data;
}

export async function getPurchaseReport(filters: Parameters<typeof buildReportParams>[0]): Promise<PurchaseReportResponse> {
  const params = buildReportParams(filters);
  const res = await client.get<PurchaseReportResponse>(`/reports/purchases?${params.toString()}`, headers());
  return res.data;
}

export async function getInventoryReport(filters: Parameters<typeof buildReportParams>[0]): Promise<InventoryReportResponse> {
  const params = buildReportParams(filters);
  const res = await client.get<InventoryReportResponse>(`/reports/inventory?${params.toString()}`, headers());
  return res.data;
}

export async function getFinancialReport(filters: Parameters<typeof buildReportParams>[0]): Promise<FinancialReportResponse> {
  const params = buildReportParams(filters);
  const res = await client.get<FinancialReportResponse>(`/reports/financial?${params.toString()}`, headers());
  return res.data;
}

export async function downloadReportFile(
  reportType: "sales" | "purchases" | "inventory" | "financial",
  format: "csv" | "pdf",
  filters: Parameters<typeof buildReportParams>[0]
): Promise<Blob> {
  const params = buildReportParams(filters);
  params.append("format", format);
  const res = await client.get(`/reports/export/${reportType}?${params.toString()}`, {
    ...headers(),
    responseType: "blob",
  });
  return res.data;
}

// ==========================
// GST APIs & Types
// ==========================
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
  const res = await client.get<GSTR1Response>(`/gst/gstr1?${params.toString()}`, headers());
  return res.data;
}

export async function getGstr2Report(filters: { startDate?: string; endDate?: string }): Promise<GSTR2Response> {
  const params = new URLSearchParams();
  if (filters.startDate) params.append("startDate", filters.startDate);
  if (filters.endDate) params.append("endDate", filters.endDate);
  const res = await client.get<GSTR2Response>(`/gst/gstr2?${params.toString()}`, headers());
  return res.data;
}

export async function getHsnSummary(filters: { startDate?: string; endDate?: string }): Promise<HSNSummaryResponse> {
  const params = new URLSearchParams();
  if (filters.startDate) params.append("startDate", filters.startDate);
  if (filters.endDate) params.append("endDate", filters.endDate);
  const res = await client.get<HSNSummaryResponse>(`/gst/hsn-summary?${params.toString()}`, headers());
  return res.data;
}

export async function getGstSummary(filters: { startDate?: string; endDate?: string }): Promise<GSTSummaryResponse> {
  const params = new URLSearchParams();
  if (filters.startDate) params.append("startDate", filters.startDate);
  if (filters.endDate) params.append("endDate", filters.endDate);
  const res = await client.get<GSTSummaryResponse>(`/gst/summary?${params.toString()}`, headers());
  return res.data;
}

export function getGstExportUrl(
  reportType: "gstr1" | "gstr2" | "hsn",
  format: "csv" | "pdf",
  filters: { startDate?: string; endDate?: string }
): string {
  const baseUrl = client.defaults.baseURL ?? "http://localhost:8000";
  const token = useAuthStore.getState().session?.accessToken;
  const params = new URLSearchParams();
  if (filters.startDate) params.append("startDate", filters.startDate);
  if (filters.endDate) params.append("endDate", filters.endDate);
  params.append("format", format);
  if (token) params.append("token", token);
  return `${baseUrl}/gst/export/${reportType}?${params.toString()}`;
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

// ── EXPENSE APIS (MOBILE) ────────────────────────────────────────────
export interface ExpenseCategory {
  id: string;
  company_id: string;
  name: string;
  description: string | null;
  is_system: boolean;
  created_at: string;
  updated_at: string;
}

export interface Expense {
  id: string;
  company_id: string;
  category_id: string;
  category_name: string | null;
  vendor_id: string | null;
  vendor_name: string | null;
  expense_number: string;
  expense_date: string;
  amount: number;
  payment_method: string;
  notes: string | null;
  receipt_url: string | null;
  status: string;
  created_by: string | null;
  created_by_name: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface PaginatedExpenseResponse {
  items: Expense[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export async function listExpenseCategories(): Promise<ExpenseCategory[]> {
  const res = await client.get<ExpenseCategory[]>("/expense-categories", headers());
  return res.data;
}

export async function createExpenseCategory(name: string, description?: string): Promise<ExpenseCategory> {
  const res = await client.post<ExpenseCategory>("/expense-categories", { name, description }, headers());
  return res.data;
}

export async function updateExpenseCategory(id: string, name?: string, description?: string): Promise<ExpenseCategory> {
  const res = await client.put<ExpenseCategory>(`/expense-categories/${id}`, { name, description }, headers());
  return res.data;
}

export async function deleteExpenseCategory(id: string): Promise<void> {
  await client.delete(`/expense-categories/${id}`, headers());
}

export interface ListExpensesParams {
  page?: number;
  limit?: number;
  search?: string;
  categoryId?: string;
  vendorId?: string;
  paymentMethod?: string;
  startDate?: string;
  endDate?: string;
  status?: string;
  includeDeleted?: boolean;
}

export async function listExpenses(params: ListExpensesParams = {}): Promise<PaginatedExpenseResponse> {
  const query = new URLSearchParams();
  if (params.page) query.append("page", String(params.page));
  if (params.limit) query.append("limit", String(params.limit));
  if (params.search) query.append("search", params.search);
  if (params.categoryId) query.append("category_id", params.categoryId);
  if (params.vendorId) query.append("vendor_id", params.vendorId);
  if (params.paymentMethod) query.append("payment_method", params.paymentMethod);
  if (params.startDate) query.append("start_date", params.startDate);
  if (params.endDate) query.append("end_date", params.endDate);
  if (params.status) query.append("status", params.status);
  if (params.includeDeleted) query.append("include_deleted", "true");

  const res = await client.get<PaginatedExpenseResponse>(`/expenses?${query.toString()}`, headers());
  return res.data;
}

export async function createExpense(payload: {
  category_id: string;
  vendor_id?: string;
  expense_date: string;
  amount: number;
  payment_method: string;
  notes?: string;
  receipt_url?: string;
}): Promise<Expense> {
  const res = await client.post<Expense>("/expenses", payload, headers());
  return res.data;
}

export async function updateExpense(id: string, payload: {
  category_id?: string;
  vendor_id?: string;
  expense_date?: string;
  amount?: number;
  payment_method?: string;
  notes?: string;
  receipt_url?: string;
}): Promise<Expense> {
  const res = await client.put<Expense>(`/expenses/${id}`, payload, headers());
  return res.data;
}

export async function deleteExpense(id: string): Promise<Expense> {
  const res = await client.delete<Expense>(`/expenses/${id}`, headers());
  return res.data;
}

export async function restoreExpense(id: string): Promise<Expense> {
  const res = await client.post<Expense>(`/expenses/${id}/restore`, {}, headers());
  return res.data;
}

export async function uploadExpenseReceiptMobile(
  id: string,
  fileUri: string,
  fileName: string,
  fileType: string
): Promise<{ receipt_url: string; message: string }> {
  const formData = new FormData();
  formData.append("file", {
    uri: fileUri,
    name: fileName || "receipt.jpg",
    type: fileType || "image/jpeg",
  } as any);

  const authHeaders = headers().headers;
  const res = await client.post<{ receipt_url: string; message: string }>(
    `/expenses/${id}/receipt`,
    formData,
    {
      headers: {
        ...authHeaders,
        "Content-Type": "multipart/form-data",
      },
    }
  );
  return res.data;
}

export async function deleteExpenseReceipt(id: string): Promise<void> {
  await client.delete(`/expenses/${id}/receipt`, headers());
}






