import React from 'react';
import { Route, Routes } from 'react-router-dom';
import {
  ClipboardList,
  CreditCard,
  LayoutDashboard,
  MapPin,
  Package,
  Settings,
  Users,
  Wifi,
} from 'lucide-react';
import { PortalNavItem, PortalShell } from '../../components/PortalShell';
import { AdminDataProvider } from './adminContext';
import {
  AdminAreasPlansPage,
  AdminCatalogPage,
  AdminDashboardPage,
} from './AdminDashboardAndCatalog';
import { AdminRequestsPage, AdminTicketsJobsPage } from './AdminOperationsPages';
import {
  AdminOrdersBillingPage,
  AdminSettingsExportsPage,
  AdminStaffPage,
} from './AdminBillingStaffSettings';

const ADMIN_NAV: PortalNavItem[] = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/requests', label: 'Fiber & CCTV Requests', icon: Wifi },
  { to: '/admin/tickets-jobs', label: 'Tickets & Field Jobs', icon: ClipboardList },
  { to: '/admin/catalog', label: 'Products & Inventory', icon: Package },
  { to: '/admin/orders-billing', label: 'Orders, Invoices & UPI', icon: CreditCard },
  { to: '/admin/areas-plans', label: 'Areas & Fiber Plans', icon: MapPin },
  { to: '/admin/staff', label: 'Customers & Staff', icon: Users },
  { to: '/admin/settings', label: 'Settings, CSV & Audit', icon: Settings },
];

export const AdminPortal: React.FC = () => {
  return (
    <AdminDataProvider>
      <Routes>
        <Route
          index
          element={
            <PortalShell title="Operations Overview" portalLabel="Admin Console" navItems={ADMIN_NAV}>
              <AdminDashboardPage />
            </PortalShell>
          }
        />
        <Route
          path="requests"
          element={
            <PortalShell title="Connection & CCTV Requests" portalLabel="Admin Console" navItems={ADMIN_NAV}>
              <AdminRequestsPage />
            </PortalShell>
          }
        />
        <Route
          path="tickets-jobs"
          element={
            <PortalShell title="Tickets, Jobs & Appointments" portalLabel="Admin Console" navItems={ADMIN_NAV}>
              <AdminTicketsJobsPage />
            </PortalShell>
          }
        />
        <Route
          path="catalog"
          element={
            <PortalShell title="Hardware Catalog & Stock" portalLabel="Admin Console" navItems={ADMIN_NAV}>
              <AdminCatalogPage />
            </PortalShell>
          }
        />
        <Route
          path="orders-billing"
          element={
            <PortalShell title="Orders, Invoices & Payment Verification" portalLabel="Admin Console" navItems={ADMIN_NAV}>
              <AdminOrdersBillingPage />
            </PortalShell>
          }
        />
        <Route
          path="areas-plans"
          element={
            <PortalShell title="Service Areas & Internet Plans" portalLabel="Admin Console" navItems={ADMIN_NAV}>
              <AdminAreasPlansPage />
            </PortalShell>
          }
        />
        <Route
          path="staff"
          element={
            <PortalShell title="Customers & Staff Management" portalLabel="Admin Console" navItems={ADMIN_NAV}>
              <AdminStaffPage />
            </PortalShell>
          }
        />
        <Route
          path="settings"
          element={
            <PortalShell title="Company Settings, CSV Exports & Audit Log" portalLabel="Admin Console" navItems={ADMIN_NAV}>
              <AdminSettingsExportsPage />
            </PortalShell>
          }
        />
      </Routes>
    </AdminDataProvider>
  );
};
