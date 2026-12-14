import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { getMessaging, getToken, isSupported as isMessagingSupported } from 'firebase/messaging';
import {
  auth,
  db,
  firebaseApp,
  handleFirestoreError,
  OperationType,
  storage,
} from '../firebase';
import {
  SEED_COMPANY_SETTINGS,
  SEED_INTERNET_PLANS,
  SEED_PRODUCT_CATEGORIES,
  SEED_PRODUCTS,
  SEED_SERVICE_AREAS,
} from '../data/seedData';
import {
  Address,
  Appointment,
  AuditLog,
  Cart,
  CartItem,
  CctvRequest,
  CompanySettings,
  ConnectionRequest,
  CustomerProfile,
  InternetPlan,
  InventoryTransaction,
  Invoice,
  Order,
  Payment,
  PortalNotification,
  Product,
  ProductCategory,
  ServiceArea,
  StaffInvite,
  Subscription,
  TechnicianJob,
  Ticket,
  TicketMessage,
  UserAccount,
  UserRole,
  ValidationLimits,
} from '../types/models';

function clampStr(val: string | undefined, max: number): string | undefined {
  if (val === undefined) return undefined;
  return val.trim().slice(0, max);
}

function withAuditCreate<T extends Record<string, unknown>>(data: T, uid?: string) {
  const actor = uid || auth.currentUser?.uid || 'system';
  return {
    ...data,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    createdBy: actor,
    updatedBy: actor,
  };
}

function withAuditUpdate<T extends Record<string, unknown>>(data: T, uid?: string) {
  const actor = uid || auth.currentUser?.uid || 'system';
  return {
    ...data,
    updatedAt: serverTimestamp(),
    updatedBy: actor,
  };
}

export async function uploadFileToStorage(storagePath: string, file: File): Promise<string> {
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('File exceeds 5 MB upload limit.');
  }
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
  const fullRef = ref(storage, `${storagePath}/${Date.now()}_${safeName}`);
  await uploadBytes(fullRef, file);
  return getDownloadURL(fullRef);
}

export async function requestFcmToken(): Promise<{ token: string | null; reason?: string }> {
  const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined;
  if (!vapidKey) {
    return {
      token: null,
      reason: 'Configuration required: VITE_FIREBASE_VAPID_KEY is not configured.',
    };
  }
  const supported = await isMessagingSupported().catch(() => false);
  if (!supported || typeof Notification === 'undefined') {
    return {
      token: null,
      reason: 'Firebase Cloud Messaging is not supported in this browser.',
    };
  }
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return { token: null, reason: 'Notification permission was not granted.' };
  }
  const messaging = getMessaging(firebaseApp);
  const token = await getToken(messaging, { vapidKey });
  return { token: token || null };
}

// Public Catalog Reads (with graceful empty/fallback support)
export async function fetchCompanySettings(): Promise<CompanySettings> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'company'));
    if (snap.exists()) {
      return { id: snap.id, ...(snap.data() as CompanySettings) };
    }
    return {
      ...SEED_COMPANY_SETTINGS,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    console.warn('Using bundled company settings:', error);
    return {
      ...SEED_COMPANY_SETTINGS,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }
}

export async function fetchServiceAreas(): Promise<ServiceArea[]> {
  try {
    const q = query(collection(db, 'serviceAreas'), limit(50));
    const snap = await getDocs(q);
    if (snap.empty) {
      return SEED_SERVICE_AREAS.map((a) => ({
        ...a,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }));
    }
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as ServiceArea) }));
  } catch {
    return SEED_SERVICE_AREAS.map((a) => ({
      ...a,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }));
  }
}

export async function fetchInternetPlans(): Promise<InternetPlan[]> {
  try {
    const q = query(collection(db, 'internetPlans'), limit(50));
    const snap = await getDocs(q);
    if (snap.empty) {
      return SEED_INTERNET_PLANS.map((p) => ({
        ...p,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }));
    }
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as InternetPlan) }))
      .sort((a, b) => a.monthlyPriceInr - b.monthlyPriceInr);
  } catch {
    return SEED_INTERNET_PLANS.map((p) => ({
      ...p,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }));
  }
}

export async function fetchProductCategories(): Promise<ProductCategory[]> {
  try {
    const q = query(collection(db, 'productCategories'), limit(30));
    const snap = await getDocs(q);
    if (snap.empty) {
      return SEED_PRODUCT_CATEGORIES.map((c) => ({
        ...c,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }));
    }
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as ProductCategory) }))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  } catch {
    return SEED_PRODUCT_CATEGORIES.map((c) => ({
      ...c,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }));
  }
}

export async function fetchProducts(): Promise<Product[]> {
  try {
    const q = query(collection(db, 'products'), limit(100));
    const snap = await getDocs(q);
    if (snap.empty) {
      return SEED_PRODUCTS.map((p) => ({
        ...p,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }));
    }
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Product) }));
  } catch {
    return SEED_PRODUCTS.map((p) => ({
      ...p,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }));
  }
}

export async function fetchProductById(productId: string): Promise<Product | null> {
  const seedMatch = SEED_PRODUCTS.find((p) => p.id === productId);
  try {
    const snap = await getDoc(doc(db, 'products', productId));
    if (snap.exists()) {
      return { id: snap.id, ...(snap.data() as Product) };
    }
    return seedMatch
      ? { ...seedMatch, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
      : null;
  } catch {
    return seedMatch
      ? { ...seedMatch, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
      : null;
  }
}

// Admin Seeding Action (guarded, explicit trigger)
export async function seedCatalogToFirestore(actorUid: string): Promise<number> {
  try {
    const batch = writeBatch(db);
    let count = 0;

    const settingsRef = doc(db, 'settings', 'company');
    batch.set(settingsRef, withAuditCreate(SEED_COMPANY_SETTINGS, actorUid));
    count++;

    for (const area of SEED_SERVICE_AREAS) {
      const { id, ...rest } = area;
      batch.set(doc(db, 'serviceAreas', id), withAuditCreate(rest, actorUid));
      count++;
    }

    for (const plan of SEED_INTERNET_PLANS) {
      const { id, ...rest } = plan;
      batch.set(doc(db, 'internetPlans', id), withAuditCreate(rest, actorUid));
      count++;
    }

    for (const cat of SEED_PRODUCT_CATEGORIES) {
      const { id, ...rest } = cat;
      batch.set(doc(db, 'productCategories', id), withAuditCreate(rest, actorUid));
      count++;
    }

    for (const prod of SEED_PRODUCTS) {
      const { id, ...rest } = prod;
      batch.set(doc(db, 'products', id), withAuditCreate(rest, actorUid));
      count++;
    }

    await batch.commit();
    return count;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seedCatalog');
  }
}

// Generic User / Profile / Address Operations
export async function saveCustomerProfile(
  userId: string,
  payload: Omit<CustomerProfile, 'userId' | 'createdAt' | 'updatedAt' | 'createdBy' | 'updatedBy'>,
  existsAlready: boolean
): Promise<void> {
  const path = `customerProfiles/${userId}`;
  try {
    const clean = {
      userId,
      fullName: clampStr(payload.fullName, ValidationLimits.maxDisplayNameLength) || 'Customer',
      email: clampStr(payload.email, ValidationLimits.maxEmailLength) || '',
      phone: clampStr(payload.phone, ValidationLimits.maxPhoneLength) || '',
      alternatePhone: clampStr(payload.alternatePhone, ValidationLimits.maxPhoneLength) || '',
      customerType: payload.customerType,
      gstin: clampStr(payload.gstin?.toUpperCase(), 20) || '',
    };
    if (existsAlready) {
      await updateDoc(doc(db, 'customerProfiles', userId), withAuditUpdate(clean, userId));
    } else {
      await setDoc(doc(db, 'customerProfiles', userId), withAuditCreate(clean, userId));
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchUserAddresses(userId: string): Promise<Address[]> {
  try {
    const q = query(
      collection(db, 'addresses'),
      where('userId', '==', userId),
      orderBy('createdAt', 'desc'),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Address) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'addresses');
  }
}

export async function createAddress(
  userId: string,
  payload: Omit<Address, 'id' | 'userId' | 'createdAt' | 'updatedAt' | 'createdBy' | 'updatedBy'>
): Promise<string> {
  try {
    const refDoc = await addDoc(
      collection(db, 'addresses'),
      withAuditCreate(
        {
          userId,
          label: clampStr(payload.label, 60) || 'Home',
          line1: clampStr(payload.line1, 200) || '',
          line2: clampStr(payload.line2, 200) || '',
          landmark: clampStr(payload.landmark, 120) || '',
          city: clampStr(payload.city, 80) || '',
          state: clampStr(payload.state, 80) || '',
          pincode: clampStr(payload.pincode, 10) || '',
          serviceAreaId: payload.serviceAreaId || '',
          isDefault: Boolean(payload.isDefault),
        },
        userId
      )
    );
    return refDoc.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'addresses');
  }
}

export async function deleteAddress(addressId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'addresses', addressId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `addresses/${addressId}`);
  }
}

// Cart Sync
export async function fetchUserCart(userId: string): Promise<Cart | null> {
  try {
    const snap = await getDoc(doc(db, 'carts', userId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Cart) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `carts/${userId}`);
  }
}

export async function saveUserCart(userId: string, items: CartItem[], subtotalInr: number): Promise<void> {
  try {
    const existingSnap = await getDoc(doc(db, 'carts', userId));
    const bounded = items.slice(0, ValidationLimits.maxCartItems);
    if (existingSnap.exists()) {
      await updateDoc(
        doc(db, 'carts', userId),
        withAuditUpdate({ userId, items: bounded, subtotalInr }, userId)
      );
    } else {
      await setDoc(
        doc(db, 'carts', userId),
        withAuditCreate({ userId, items: bounded, subtotalInr }, userId)
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `carts/${userId}`);
  }
}

// Customer Requests, Subscriptions, Tickets, Orders, Invoices, Payments, Notifications
export async function fetchCustomerSubscriptions(userId: string): Promise<Subscription[]> {
  try {
    const q = query(
      collection(db, 'subscriptions'),
      where('userId', '==', userId),
      orderBy('createdAt', 'desc'),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Subscription) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'subscriptions');
  }
}

export async function createConnectionRequest(
  payload: Omit<ConnectionRequest, 'id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'updatedBy'>
): Promise<string> {
  try {
    const refDoc = await addDoc(
      collection(db, 'connectionRequests'),
      withAuditCreate(
        {
          ...payload,
          customerName: clampStr(payload.customerName, 120) || '',
          phone: clampStr(payload.phone, 20) || '',
          addressText: clampStr(payload.addressText, 400) || '',
          pincode: clampStr(payload.pincode, 10) || '',
        },
        payload.userId
      )
    );
    return refDoc.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'connectionRequests');
  }
}

export async function fetchCustomerConnectionRequests(userId: string): Promise<ConnectionRequest[]> {
  try {
    const q = query(
      collection(db, 'connectionRequests'),
      where('userId', '==', userId),
      orderBy('createdAt', 'desc'),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as ConnectionRequest) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'connectionRequests');
  }
}

export async function createCctvRequest(
  payload: Omit<CctvRequest, 'id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'updatedBy'>
): Promise<string> {
  try {
    const refDoc = await addDoc(
      collection(db, 'cctvRequests'),
      withAuditCreate(
        {
          ...payload,
          customerName: clampStr(payload.customerName, 120) || '',
          phone: clampStr(payload.phone, 20) || '',
          addressText: clampStr(payload.addressText, 400) || '',
          description: clampStr(payload.description, 1000) || '',
        },
        payload.userId
      )
    );
    return refDoc.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'cctvRequests');
  }
}

export async function fetchCustomerCctvRequests(userId: string): Promise<CctvRequest[]> {
  try {
    const q = query(
      collection(db, 'cctvRequests'),
      where('userId', '==', userId),
      orderBy('createdAt', 'desc'),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as CctvRequest) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'cctvRequests');
  }
}

export async function createTicket(
  payload: Omit<Ticket, 'id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'updatedBy'>
): Promise<string> {
  try {
    const refDoc = await addDoc(
      collection(db, 'tickets'),
      withAuditCreate(
        {
          ...payload,
          subject: clampStr(payload.subject, 200) || '',
          description: clampStr(payload.description, 2000) || '',
          addressText: clampStr(payload.addressText, 400) || '',
          attachmentUrls: (payload.attachmentUrls || []).slice(0, 5),
        },
        payload.userId
      )
    );
    return refDoc.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'tickets');
  }
}

export async function fetchCustomerTickets(userId: string): Promise<Ticket[]> {
  try {
    const q = query(
      collection(db, 'tickets'),
      where('userId', '==', userId),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Ticket) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'tickets');
  }
}

export async function fetchTicketMessagesForRole(
  ticketId: string,
  role: UserRole,
  uid: string
): Promise<TicketMessage[]> {
  try {
    let q;
    if (role === UserRole.ADMIN) {
      q = query(
        collection(db, 'ticketMessages'),
        where('ticketId', '==', ticketId),
        orderBy('createdAt', 'asc'),
        limit(100)
      );
    } else if (role === UserRole.TECHNICIAN) {
      q = query(
        collection(db, 'ticketMessages'),
        where('ticketId', '==', ticketId),
        where('assignedTechnicianId', '==', uid),
        orderBy('createdAt', 'asc'),
        limit(100)
      );
    } else {
      q = query(
        collection(db, 'ticketMessages'),
        where('ticketId', '==', ticketId),
        where('ticketOwnerId', '==', uid),
        orderBy('createdAt', 'asc'),
        limit(100)
      );
    }
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as TicketMessage) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'ticketMessages');
  }
}

export async function sendTicketMessage(
  payload: Omit<TicketMessage, 'id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'updatedBy'>
): Promise<string> {
  try {
    const refDoc = await addDoc(
      collection(db, 'ticketMessages'),
      withAuditCreate(
        {
          ...payload,
          message: clampStr(payload.message, 2000) || '',
        },
        payload.senderId
      )
    );
    return refDoc.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'ticketMessages');
  }
}

export async function fetchCustomerAppointments(userId: string): Promise<Appointment[]> {
  try {
    const q = query(
      collection(db, 'appointments'),
      where('userId', '==', userId),
      orderBy('scheduledDate', 'asc'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Appointment) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'appointments');
  }
}

export async function fetchCustomerJobsForConfirmation(userId: string): Promise<TechnicianJob[]> {
  try {
    const q = query(
      collection(db, 'technicianJobs'),
      where('customerId', '==', userId),
      orderBy('updatedAt', 'desc'),
      limit(25)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as TechnicianJob) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'technicianJobs');
  }
}

export async function confirmJobCompletionByCustomer(
  jobId: string,
  userId: string,
  note: string
): Promise<void> {
  try {
    await updateDoc(
      doc(db, 'technicianJobs', jobId),
      withAuditUpdate(
        {
          customerConfirmed: true,
          customerConfirmationNote: clampStr(note, 500) || 'Confirmed by customer',
        },
        userId
      )
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `technicianJobs/${jobId}`);
  }
}

export async function createOrderWithInvoice(
  orderPayload: Omit<Order, 'id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'updatedBy'>,
  invoicePayload: Omit<Invoice, 'id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'updatedBy'>,
  manualPayment?: Omit<Payment, 'id' | 'invoiceId' | 'orderId' | 'createdAt' | 'updatedAt' | 'createdBy' | 'updatedBy'>
): Promise<{ orderId: string; invoiceId: string; paymentId?: string }> {
  try {
    const orderRef = doc(collection(db, 'orders'));
    const invoiceRef = doc(collection(db, 'invoices'));
    const batch = writeBatch(db);

    batch.set(
      invoiceRef,
      withAuditCreate(
        {
          ...invoicePayload,
          sourceId: orderRef.id,
        },
        orderPayload.userId
      )
    );

    batch.set(
      orderRef,
      withAuditCreate(
        {
          ...orderPayload,
          invoiceId: invoiceRef.id,
        },
        orderPayload.userId
      )
    );

    let paymentId: string | undefined;
    if (manualPayment) {
      const payRef = doc(collection(db, 'payments'));
      paymentId = payRef.id;
      batch.set(
        payRef,
        withAuditCreate(
          {
            ...manualPayment,
            invoiceId: invoiceRef.id,
            orderId: orderRef.id,
          },
          orderPayload.userId
        )
      );
    }

    await batch.commit();
    return { orderId: orderRef.id, invoiceId: invoiceRef.id, paymentId };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'orders');
  }
}

export async function fetchCustomerOrders(userId: string): Promise<Order[]> {
  try {
    const q = query(
      collection(db, 'orders'),
      where('userId', '==', userId),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Order) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function fetchCustomerInvoices(userId: string): Promise<Invoice[]> {
  try {
    const q = query(
      collection(db, 'invoices'),
      where('userId', '==', userId),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Invoice) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'invoices');
  }
}

export async function fetchCustomerPayments(userId: string): Promise<Payment[]> {
  try {
    const q = query(
      collection(db, 'payments'),
      where('userId', '==', userId),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Payment) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'payments');
  }
}

export async function submitManualPayment(
  payload: Omit<Payment, 'id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'updatedBy'>
): Promise<string> {
  try {
    const payRef = doc(collection(db, 'payments'));
    const batch = writeBatch(db);
    batch.set(payRef, withAuditCreate(payload, payload.userId));
    batch.update(
      doc(db, 'invoices', payload.invoiceId),
      withAuditUpdate({ status: 'verification_pending' }, payload.userId)
    );
    await batch.commit();
    return payRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'payments');
  }
}

export async function fetchUserNotifications(userId: string): Promise<PortalNotification[]> {
  try {
    const q = query(
      collection(db, 'notifications'),
      where('userId', '==', userId),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as PortalNotification) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notifications');
  }
}

export async function markNotificationRead(notificationId: string, userId: string): Promise<void> {
  try {
    await updateDoc(
      doc(db, 'notifications', notificationId),
      withAuditUpdate({ isRead: true }, userId)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

// Technician Queries & Updates
export async function fetchTechnicianJobs(technicianId: string): Promise<TechnicianJob[]> {
  try {
    const q = query(
      collection(db, 'technicianJobs'),
      where('technicianId', '==', technicianId),
      orderBy('updatedAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as TechnicianJob) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'technicianJobs');
  }
}

export async function fetchTechnicianTickets(technicianId: string): Promise<Ticket[]> {
  try {
    const q = query(
      collection(db, 'tickets'),
      where('assignedTechnicianId', '==', technicianId),
      orderBy('updatedAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Ticket) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'tickets');
  }
}

export async function fetchTechnicianAppointments(technicianId: string): Promise<Appointment[]> {
  try {
    const q = query(
      collection(db, 'appointments'),
      where('technicianId', '==', technicianId),
      orderBy('scheduledDate', 'asc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Appointment) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'appointments');
  }
}

export async function updateTechnicianJobProgress(
  jobId: string,
  technicianId: string,
  updates: Partial<
    Pick<
      TechnicianJob,
      | 'status'
      | 'workNotes'
      | 'beforeImageUrls'
      | 'afterImageUrls'
      | 'materialsUsed'
      | 'deviceSerialNumbers'
      | 'installationDetails'
    >
  >
): Promise<void> {
  try {
    await updateDoc(doc(db, 'technicianJobs', jobId), withAuditUpdate(updates, technicianId));
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `technicianJobs/${jobId}`);
  }
}

// Admin Operations & Audit Trail
export async function logAdminAction(
  actor: { uid: string; email: string; role: UserRole },
  action: string,
  targetCollection: string,
  targetId: string,
  summary: string
): Promise<void> {
  try {
    await addDoc(
      collection(db, 'auditLogs'),
      withAuditCreate(
        {
          actorUid: actor.uid,
          actorEmail: actor.email,
          actorRole: actor.role,
          action: clampStr(action, 100) || action,
          targetCollection: clampStr(targetCollection, 80) || targetCollection,
          targetId: clampStr(targetId, 128) || targetId,
          summary: clampStr(summary, 400) || summary,
        },
        actor.uid
      )
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'auditLogs');
  }
}

export async function createUserNotification(
  payload: Omit<PortalNotification, 'id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'updatedBy'>,
  actorUid: string
): Promise<void> {
  try {
    await addDoc(collection(db, 'notifications'), withAuditCreate(payload, actorUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'notifications');
  }
}

export async function fetchAllCollectionDocs<T>(
  colName: string,
  maxDocs = 100
): Promise<Array<T & { id: string }>> {
  try {
    const q = query(collection(db, colName), limit(maxDocs));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as T) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colName);
  }
}

export async function adminUpsertDoc(
  colName: string,
  docId: string | null,
  data: Record<string, unknown>,
  actorUid: string
): Promise<string> {
  try {
    if (docId) {
      await setDoc(doc(db, colName, docId), withAuditUpdate(data, actorUid), { merge: true });
      return docId;
    }
    const created = await addDoc(collection(db, colName), withAuditCreate(data, actorUid));
    return created.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docId ? `${colName}/${docId}` : colName);
  }
}

export async function adminCreateDoc(
  colName: string,
  docId: string | null,
  data: Record<string, unknown>,
  actorUid: string
): Promise<string> {
  try {
    if (docId) {
      await setDoc(doc(db, colName, docId), withAuditCreate(data, actorUid));
      return docId;
    }
    const created = await addDoc(collection(db, colName), withAuditCreate(data, actorUid));
    return created.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docId ? `${colName}/${docId}` : colName);
  }
}

export async function adminUpdateDoc(
  colName: string,
  docId: string,
  data: Record<string, unknown>,
  actorUid: string
): Promise<void> {
  try {
    await updateDoc(doc(db, colName, docId), withAuditUpdate(data, actorUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${colName}/${docId}`);
  }
}

export async function adminDeleteDoc(colName: string, docId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, colName, docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${colName}/${docId}`);
  }
}

export async function adminRecordInventoryChange(
  product: Product & { id: string },
  quantityDelta: number,
  type: InventoryTransaction['type'],
  reason: string,
  referenceId: string,
  actorUid: string
): Promise<void> {
  try {
    const previousStock = product.stockQuantity;
    const newStock = Math.max(0, previousStock + quantityDelta);
    const batch = writeBatch(db);
    batch.update(
      doc(db, 'products', product.id),
      withAuditUpdate({ stockQuantity: newStock }, actorUid)
    );
    const txRef = doc(collection(db, 'inventoryTransactions'));
    batch.set(
      txRef,
      withAuditCreate(
        {
          productId: product.id,
          productName: product.name,
          sku: product.sku,
          type,
          quantityDelta,
          previousStock,
          newStock,
          referenceId,
          reason,
        },
        actorUid
      )
    );
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'inventoryTransactions');
  }
}

export async function fetchAllStaffInvites(): Promise<Array<StaffInvite & { id: string }>> {
  return fetchAllCollectionDocs<StaffInvite>('staffInvites', 50);
}

export async function fetchAllUsers(): Promise<Array<UserAccount & { id: string }>> {
  return fetchAllCollectionDocs<UserAccount>('users', 100);
}
