import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { SEED_COMPANY_SETTINGS } from '../../data/seedData';
import {
  fetchAllCollectionDocs,
  fetchCompanySettings,
  logAdminAction,
} from '../../services/firestoreService';
import {
  Appointment,
  AuditLog,
  CctvRequest,
  CompanySettings,
  ConnectionRequest,
  CustomerProfile,
  InternetPlan,
  InventoryTransaction,
  Invoice,
  Order,
  Payment,
  Product,
  ProductCategory,
  ServiceArea,
  StaffInvite,
  Subscription,
  TechnicianJob,
  Ticket,
  UserAccount,
  UserRole,
} from '../../types/models';

export interface AdminActor {
  uid: string;
  email: string;
  role: UserRole;
}

export interface AdminDataContextValue {
  actor: AdminActor;
  loading: boolean;
  errorMsg: string;
  users: Array<UserAccount & { id: string }>;
  customerProfiles: Array<CustomerProfile & { id: string }>;
  staffInvites: Array<StaffInvite & { id: string }>;
  serviceAreas: Array<ServiceArea & { id: string }>;
  internetPlans: Array<InternetPlan & { id: string }>;
  subscriptions: Array<Subscription & { id: string }>;
  connectionRequests: Array<ConnectionRequest & { id: string }>;
  cctvRequests: Array<CctvRequest & { id: string }>;
  tickets: Array<Ticket & { id: string }>;
  appointments: Array<Appointment & { id: string }>;
  technicianJobs: Array<TechnicianJob & { id: string }>;
  categories: Array<ProductCategory & { id: string }>;
  products: Array<Product & { id: string }>;
  inventoryTx: Array<InventoryTransaction & { id: string }>;
  orders: Array<Order & { id: string }>;
  invoices: Array<Invoice & { id: string }>;
  payments: Array<Payment & { id: string }>;
  auditLogs: Array<AuditLog & { id: string }>;
  settings: CompanySettings;
  refreshAll: () => Promise<void>;
  audit: (action: string, targetCollection: string, targetId: string, summary: string) => Promise<void>;
}

const AdminDataContext = createContext<AdminDataContextValue | null>(null);

export const AdminDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { firebaseUser, userAccount } = useAuth();
  const actor: AdminActor = {
    uid: firebaseUser?.uid || 'admin',
    email: firebaseUser?.email || userAccount?.email || 'admin@anamnetworks.com',
    role: userAccount?.role || UserRole.ADMIN,
  };

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [users, setUsers] = useState<Array<UserAccount & { id: string }>>([]);
  const [customerProfiles, setCustomerProfiles] = useState<Array<CustomerProfile & { id: string }>>([]);
  const [staffInvites, setStaffInvites] = useState<Array<StaffInvite & { id: string }>>([]);
  const [serviceAreas, setServiceAreas] = useState<Array<ServiceArea & { id: string }>>([]);
  const [internetPlans, setInternetPlans] = useState<Array<InternetPlan & { id: string }>>([]);
  const [subscriptions, setSubscriptions] = useState<Array<Subscription & { id: string }>>([]);
  const [connectionRequests, setConnectionRequests] = useState<Array<ConnectionRequest & { id: string }>>([]);
  const [cctvRequests, setCctvRequests] = useState<Array<CctvRequest & { id: string }>>([]);
  const [tickets, setTickets] = useState<Array<Ticket & { id: string }>>([]);
  const [appointments, setAppointments] = useState<Array<Appointment & { id: string }>>([]);
  const [technicianJobs, setTechnicianJobs] = useState<Array<TechnicianJob & { id: string }>>([]);
  const [categories, setCategories] = useState<Array<ProductCategory & { id: string }>>([]);
  const [products, setProducts] = useState<Array<Product & { id: string }>>([]);
  const [inventoryTx, setInventoryTx] = useState<Array<InventoryTransaction & { id: string }>>([]);
  const [orders, setOrders] = useState<Array<Order & { id: string }>>([]);
  const [invoices, setInvoices] = useState<Array<Invoice & { id: string }>>([]);
  const [payments, setPayments] = useState<Array<Payment & { id: string }>>([]);
  const [auditLogs, setAuditLogs] = useState<Array<AuditLog & { id: string }>>([]);
  const [settings, setSettings] = useState<CompanySettings>({
    ...SEED_COMPANY_SETTINGS,
    createdAt: '',
    updatedAt: '',
  });

  const refreshAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const [
        u,
        cp,
        si,
        sa,
        ip,
        sub,
        cr,
        cctv,
        tkt,
        appt,
        jobs,
        cat,
        prod,
        invTx,
        ord,
        inv,
        pay,
        aud,
        sett,
      ] = await Promise.all([
        fetchAllCollectionDocs<UserAccount>('users', 100),
        fetchAllCollectionDocs<CustomerProfile>('customerProfiles', 100),
        fetchAllCollectionDocs<StaffInvite>('staffInvites', 50),
        fetchAllCollectionDocs<ServiceArea>('serviceAreas', 50),
        fetchAllCollectionDocs<InternetPlan>('internetPlans', 50),
        fetchAllCollectionDocs<Subscription>('subscriptions', 100),
        fetchAllCollectionDocs<ConnectionRequest>('connectionRequests', 100),
        fetchAllCollectionDocs<CctvRequest>('cctvRequests', 100),
        fetchAllCollectionDocs<Ticket>('tickets', 100),
        fetchAllCollectionDocs<Appointment>('appointments', 100),
        fetchAllCollectionDocs<TechnicianJob>('technicianJobs', 100),
        fetchAllCollectionDocs<ProductCategory>('productCategories', 40),
        fetchAllCollectionDocs<Product>('products', 100),
        fetchAllCollectionDocs<InventoryTransaction>('inventoryTransactions', 80),
        fetchAllCollectionDocs<Order>('orders', 100),
        fetchAllCollectionDocs<Invoice>('invoices', 100),
        fetchAllCollectionDocs<Payment>('payments', 100),
        fetchAllCollectionDocs<AuditLog>('auditLogs', 80),
        fetchCompanySettings(),
      ]);

      setUsers(u);
      setCustomerProfiles(cp);
      setStaffInvites(si);
      setServiceAreas(sa);
      setInternetPlans(ip.sort((a, b) => a.monthlyPriceInr - b.monthlyPriceInr));
      setSubscriptions(sub);
      setConnectionRequests(cr);
      setCctvRequests(cctv);
      setTickets(tkt);
      setAppointments(appt);
      setTechnicianJobs(jobs);
      setCategories(cat.sort((a, b) => a.sortOrder - b.sortOrder));
      setProducts(prod);
      setInventoryTx(invTx);
      setOrders(ord);
      setInvoices(inv);
      setPayments(pay);
      setAuditLogs(aud);
      setSettings(sett);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Failed loading admin collections. Verify admin permissions.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const audit = useCallback(
    async (action: string, targetCollection: string, targetId: string, summary: string) => {
      await logAdminAction(actor, action, targetCollection, targetId, summary);
    },
    [actor]
  );

  return (
    <AdminDataContext.Provider
      value={{
        actor,
        loading,
        errorMsg,
        users,
        customerProfiles,
        staffInvites,
        serviceAreas,
        internetPlans,
        subscriptions,
        connectionRequests,
        cctvRequests,
        tickets,
        appointments,
        technicianJobs,
        categories,
        products,
        inventoryTx,
        orders,
        invoices,
        payments,
        auditLogs,
        settings,
        refreshAll,
        audit,
      }}
    >
      {children}
    </AdminDataContext.Provider>
  );
};

export function useAdminData(): AdminDataContextValue {
  const ctx = useContext(AdminDataContext);
  if (!ctx) throw new Error('useAdminData must be used inside AdminDataProvider');
  return ctx;
}
