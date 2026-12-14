/**
 * Anam Networks Service Portal - Domain Models & Validation Constants
 * Synchronized with firebase-blueprint.json and firestore.rules
 */

export enum UserRole {
  CUSTOMER = 'customer',
  TECHNICIAN = 'technician',
  ADMIN = 'admin',
}

export enum PlanCategory {
  HOME = 'home',
  BUSINESS = 'business',
}

export enum PlanAvailability {
  AVAILABLE = 'available',
  LIMITED = 'limited',
  DISCONTINUED = 'discontinued',
}

export enum SubscriptionStatus {
  PENDING_ACTIVATION = 'pending_activation',
  ACTIVE = 'active',
  SUSPENDED = 'suspended',
  CANCELLED = 'cancelled',
}

export enum ConnectionRequestStatus {
  PENDING = 'pending',
  FEASIBILITY_CHECK = 'feasibility_check',
  APPROVED = 'approved',
  SCHEDULED = 'scheduled',
  ACTIVATED = 'activated',
  REJECTED = 'rejected',
}

export enum CctvRequestType {
  SURVEY = 'survey',
  INSTALLATION = 'installation',
  REPAIR = 'repair',
  AMC = 'amc',
}

export enum CctvPropertyType {
  HOME = 'home',
  SHOP = 'shop',
  OFFICE = 'office',
  WAREHOUSE = 'warehouse',
}

export enum CctvRequestStatus {
  PENDING = 'pending',
  SURVEY_SCHEDULED = 'survey_scheduled',
  QUOTED = 'quoted',
  APPROVED = 'approved',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

export enum TicketCategory {
  INTERNET_DOWN = 'internet_down',
  SLOW_SPEED = 'slow_speed',
  BILLING = 'billing',
  CCTV_NO_SIGNAL = 'cctv_no_signal',
  CCTV_RECORDING = 'cctv_recording',
  HARDWARE_WARRANTY = 'hardware_warranty',
  OTHER = 'other',
}

export enum TicketPriority {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical',
}

export enum TicketStatus {
  OPEN = 'open',
  ASSIGNED = 'assigned',
  IN_PROGRESS = 'in_progress',
  WAITING_CUSTOMER = 'waiting_customer',
  RESOLVED = 'resolved',
  CLOSED = 'closed',
}

export enum AppointmentStatus {
  SCHEDULED = 'scheduled',
  RESCHEDULED = 'rescheduled',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

export enum TechnicianJobType {
  INTERNET_INSTALL = 'internet_install',
  INTERNET_REPAIR = 'internet_repair',
  CCTV_SURVEY = 'cctv_survey',
  CCTV_INSTALL = 'cctv_install',
  CCTV_REPAIR = 'cctv_repair',
  CCTV_AMC = 'cctv_amc',
}

export enum TechnicianJobStatus {
  ASSIGNED = 'assigned',
  ACCEPTED = 'accepted',
  ON_THE_WAY = 'on_the_way',
  WORK_STARTED = 'work_started',
  WAITING_FOR_MATERIAL = 'waiting_for_material',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

export enum FulfilmentType {
  DELIVERY = 'delivery',
  STORE_PICKUP = 'store_pickup',
}

export enum OrderPaymentMethod {
  MANUAL_UPI = 'manual_upi',
  BANK_TRANSFER = 'bank_transfer',
  CASH_ON_PICKUP = 'cash_on_pickup',
  GATEWAY = 'gateway',
}

export enum PaymentStatus {
  PENDING = 'pending',
  VERIFICATION_PENDING = 'verification_pending',
  PAID = 'paid',
  FAILED = 'failed',
  REFUNDED = 'refunded',
}

export enum OrderStatus {
  PLACED = 'placed',
  CONFIRMED = 'confirmed',
  PACKED = 'packed',
  DISPATCHED = 'dispatched',
  READY_FOR_PICKUP = 'ready_for_pickup',
  DELIVERED = 'delivered',
  CANCELLED = 'cancelled',
}

export enum InvoiceStatus {
  UNPAID = 'unpaid',
  PARTIALLY_PAID = 'partially_paid',
  VERIFICATION_PENDING = 'verification_pending',
  PAID = 'paid',
  VOID = 'void',
}

export enum ManualPaymentStatus {
  SUBMITTED = 'submitted',
  VERIFIED = 'verified',
  REJECTED = 'rejected',
}

export const ValidationLimits = {
  idPattern: /^[a-zA-Z0-9_-]+$/,
  maxIdLength: 128,
  maxDisplayNameLength: 120,
  maxEmailLength: 200,
  maxPhoneLength: 20,
  maxAddressLength: 400,
  maxDescriptionLength: 2000,
  maxShortDescriptionLength: 300,
  maxFcmTokens: 5,
  maxAttachments: 5,
  maxCartItems: 25,
  maxMaterials: 15,
} as const;

export type FirestoreTimestampLike = unknown;

export interface BaseAuditFields {
  id?: string;
  createdAt: FirestoreTimestampLike;
  updatedAt: FirestoreTimestampLike;
  createdBy?: string;
  updatedBy?: string;
}

/** Collection: users */
export interface UserAccount extends BaseAuditFields {
  uid: string;
  email: string;
  displayName: string;
  phone?: string;
  role: UserRole;
  isActive: boolean;
  fcmTokens?: string[];
}

/** Collection: staffInvites */
export interface StaffInvite extends BaseAuditFields {
  email: string;
  displayName: string;
  phone?: string;
  role: 'technician' | 'admin';
  status: 'pending' | 'claimed' | 'revoked';
}

/** Collection: customerProfiles */
export interface CustomerProfile extends BaseAuditFields {
  userId: string;
  fullName: string;
  email?: string;
  phone: string;
  alternatePhone?: string;
  customerType: 'residential' | 'commercial';
  gstin?: string;
  notes?: string;
}

/** Collection: addresses */
export interface Address extends BaseAuditFields {
  userId: string;
  label: string;
  line1: string;
  line2?: string;
  landmark?: string;
  city: string;
  state: string;
  pincode: string;
  serviceAreaId?: string;
  isDefault: boolean;
}

/** Collection: serviceAreas */
export interface ServiceArea extends BaseAuditFields {
  name: string;
  city: string;
  pincode: string;
  fiberAvailable: boolean;
  cctvAvailable: boolean;
  maxSpeedMbps?: number;
  estimatedInstallHours?: number;
  isActive: boolean;
}

/** Collection: internetPlans */
export interface InternetPlan extends BaseAuditFields {
  name: string;
  slug: string;
  category: PlanCategory;
  speedMbps: number;
  uploadMbps?: number;
  monthlyPriceInr: number;
  installationFeeInr: number;
  fupDataGb: number;
  postFupSpeedMbps?: number;
  availabilityStatus: PlanAvailability;
  description?: string;
  features?: string[];
  isActive: boolean;
}

/** Collection: subscriptions */
export interface Subscription extends BaseAuditFields {
  userId: string;
  planId: string;
  planName: string;
  addressId?: string;
  serviceAreaId?: string;
  connectionCode: string;
  status: SubscriptionStatus;
  activationDate?: string;
  renewalDate?: string;
  monthlyFeeInr: number;
  staticIp?: string;
  routerSerial?: string;
}

/** Collection: connectionRequests */
export interface ConnectionRequest extends BaseAuditFields {
  userId: string;
  customerName: string;
  phone: string;
  email?: string;
  addressText: string;
  pincode: string;
  serviceAreaId?: string;
  planId: string;
  planName: string;
  preferredSlot?: string;
  status: ConnectionRequestStatus;
  assignedTechnicianId?: string;
  adminNotes?: string;
}

/** Collection: cctvRequests */
export interface CctvRequest extends BaseAuditFields {
  userId: string;
  customerName: string;
  phone: string;
  email?: string;
  requestType: CctvRequestType;
  propertyType: CctvPropertyType;
  cameraCountEstimate?: number;
  addressText: string;
  pincode: string;
  description?: string;
  status: CctvRequestStatus;
  quotedAmountInr?: number;
  assignedTechnicianId?: string;
}

/** Collection: tickets */
export interface Ticket extends BaseAuditFields {
  ticketNumber: string;
  userId: string;
  customerName?: string;
  customerPhone?: string;
  category: TicketCategory;
  priority: TicketPriority;
  subject: string;
  description: string;
  addressText?: string;
  attachmentUrls?: string[];
  status: TicketStatus;
  assignedTechnicianId?: string;
}

/** Collection: ticketMessages */
export interface TicketMessage extends BaseAuditFields {
  ticketId: string;
  ticketOwnerId: string;
  assignedTechnicianId?: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  message: string;
  attachmentUrl?: string;
}

/** Collection: appointments */
export interface Appointment extends BaseAuditFields {
  userId: string;
  customerName?: string;
  customerPhone?: string;
  addressText?: string;
  relatedType: 'connection' | 'cctv' | 'ticket';
  relatedId: string;
  technicianId?: string;
  technicianName?: string;
  scheduledDate: string;
  timeSlot: string;
  status: AppointmentStatus;
  notes?: string;
}

export interface MaterialUsedItem {
  name: string;
  quantity: number;
  unit: string;
}

/** Collection: technicianJobs */
export interface TechnicianJob extends BaseAuditFields {
  jobNumber: string;
  technicianId: string;
  technicianName?: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  serviceAddress: string;
  jobType: TechnicianJobType;
  relatedCollection?: string;
  relatedId?: string;
  status: TechnicianJobStatus;
  workNotes?: string;
  beforeImageUrls?: string[];
  afterImageUrls?: string[];
  materialsUsed?: MaterialUsedItem[];
  deviceSerialNumbers?: string[];
  installationDetails?: string;
  customerConfirmed: boolean;
  customerConfirmationNote?: string;
}

/** Collection: productCategories */
export interface ProductCategory extends BaseAuditFields {
  name: string;
  slug: string;
  description?: string;
  sortOrder: number;
  isActive: boolean;
}

/** Collection: products */
export interface Product extends BaseAuditFields {
  sku: string;
  name: string;
  slug: string;
  categoryId?: string;
  categoryName: string;
  brand: string;
  priceInr: number;
  mrpInr?: number;
  gstRatePercent: number;
  stockQuantity: number;
  lowStockThreshold: number;
  unit?: string;
  imageUrls?: string[];
  specs?: Record<string, string>;
  shortDescription?: string;
  description?: string;
  isActive: boolean;
  isFeatured?: boolean;
}

/** Collection: inventoryTransactions */
export interface InventoryTransaction extends BaseAuditFields {
  productId: string;
  productName?: string;
  sku?: string;
  type: 'purchase' | 'sale' | 'job_issue' | 'adjustment' | 'return';
  quantityDelta: number;
  previousStock: number;
  newStock: number;
  referenceId?: string;
  reason?: string;
}

export interface CartItem {
  productId: string;
  sku: string;
  name: string;
  brand: string;
  priceInr: number;
  gstRatePercent: number;
  quantity: number;
  imageUrl?: string;
}

/** Collection: carts */
export interface Cart extends BaseAuditFields {
  userId: string;
  items: CartItem[];
  subtotalInr: number;
}

/** Collection: orders */
export interface Order extends BaseAuditFields {
  orderNumber: string;
  userId: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  fulfilmentType: FulfilmentType;
  shippingAddressText?: string;
  pincode?: string;
  items: CartItem[];
  subtotalInr: number;
  gstTotalInr: number;
  deliveryFeeInr?: number;
  totalInr: number;
  paymentMethod: OrderPaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  trackingNote?: string;
  invoiceId?: string;
}

export interface InvoiceLineItem {
  description: string;
  hsnSac?: string;
  quantity: number;
  unitPriceInr: number;
  gstRatePercent: number;
  taxableValueInr: number;
  gstAmountInr: number;
  totalInr: number;
}

/** Collection: invoices */
export interface Invoice extends BaseAuditFields {
  invoiceNumber: string;
  userId: string;
  customerName?: string;
  customerPhone?: string;
  customerGstin?: string;
  sourceType: 'order' | 'subscription' | 'cctv_service' | 'installation';
  sourceId?: string;
  lineItems: InvoiceLineItem[];
  subtotalInr: number;
  cgstInr: number;
  sgstInr: number;
  totalInr: number;
  amountPaidInr: number;
  balanceDueInr: number;
  status: InvoiceStatus;
  issueDate: string;
  dueDate?: string;
  terms?: string;
}

/** Collection: payments */
export interface Payment extends BaseAuditFields {
  paymentNumber: string;
  invoiceId: string;
  orderId?: string;
  userId: string;
  customerName?: string;
  amountInr: number;
  method: 'upi_manual' | 'bank_transfer' | 'cash' | 'gateway';
  upiReferenceNumber?: string;
  bankReference?: string;
  receiptImageUrl?: string;
  payerNote?: string;
  status: ManualPaymentStatus;
  verifiedBy?: string;
  rejectionReason?: string;
}

/** Collection: notifications */
export interface PortalNotification extends BaseAuditFields {
  userId: string;
  title: string;
  body: string;
  category: 'ticket' | 'order' | 'payment' | 'job' | 'connection' | 'system';
  linkPath?: string;
  isRead: boolean;
}

/** Collection: settings */
export interface CompanySettings extends BaseAuditFields {
  companyName: string;
  domain: string;
  gstin: string;
  supportEmail: string;
  salesEmail?: string;
  supportPhone: string;
  whatsappPhone?: string;
  registeredAddress?: string;
  storePickupAddress?: string;
  upiId: string;
  upiMerchantName?: string;
  bankName?: string;
  bankAccountName?: string;
  bankAccountNumber?: string;
  bankIfsc?: string;
  invoiceTerms?: string;
  paymentGatewayProvider?: string;
  paymentGatewayConfigured?: boolean;
  fcmVapidConfigured?: boolean;
}

/** Collection: auditLogs */
export interface AuditLog extends BaseAuditFields {
  actorUid: string;
  actorEmail?: string;
  actorRole: UserRole;
  action: string;
  targetCollection: string;
  targetId: string;
  summary: string;
}
