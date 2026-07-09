import {
  LayoutDashboard,
  Package as ProductIcon,
  Users as CustomersIcon,
  Truck as VendorsIcon,
  FileBarChart2 as ReportsIcon,
  Building as CompanyIcon,
  Percent,
} from 'lucide-react';

export const visiblePages = [
  { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
  { label: 'Products', path: '/products', icon: ProductIcon },
  { label: 'Customers', path: '/customers', icon: CustomersIcon },
  { label: 'Vendors', path: '/vendors', icon: VendorsIcon },
  { label: 'Reports', path: '/reports', icon: ReportsIcon },
  { label: 'Company Settings', path: '/company', icon: CompanyIcon },
  { label: 'Tax Configuration', path: '/taxes', icon: Percent },
] as const;

export const visiblePagePaths = visiblePages.map((page) => page.path);

export const hasVisiblePageAccess = (
  user: { role?: string | null; visible_pages?: string[] | null } | null | undefined,
  path: string
) => {
  if (!user) return false;
  if (user.role === 'ADMIN') return true;
  if (path === '/change-password') return true;
  return Boolean(user.visible_pages?.includes(path));
};

export const getDefaultVisiblePage = (
  user: { role?: string | null; visible_pages?: string[] | null } | null | undefined
) => {
  if (!user || user.role === 'ADMIN') return '/dashboard';
  return user.visible_pages?.[0] || '/change-password';
};
