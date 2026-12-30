export type UserRole = 'STUDENT' | 'ADMIN';
export type ProductType = 'MERCH' | 'INTERMED_PACKAGE';
export type OrderStatus = 'PENDING' | 'PAID' | 'CANCELED' | 'EXPIRED' | 'REFUNDED';
export type OrderItemType = 'PRODUCT_VARIANT' | 'MEMBERSHIP_PLAN';
export type MembershipStatus = 'PENDING' | 'ACTIVE' | 'EXPIRED' | 'CANCELED';
export type CouponDiscountType = 'PERCENT' | 'FIXED_CENTS';
export type BoardRole =
  | 'PRESIDENTE'
  | 'VICE_PRESIDENTE'
  | 'SECRETARIO'
  | 'FINANCEIRO'
  | 'ESPORTES'
  | 'EVENTOS';
export type BoardPermission =
  | 'ORDERS'
  | 'CATALOG'
  | 'COUPONS'
  | 'PLANS'
  | 'SPORTS'
  | 'FINANCE'
  | 'EVENTS'
  | 'SITE'
  | 'USERS'
  | 'AUDIT_LOGS';
export type SportCategory = 'INDIVIDUAL' | 'COLLECTIVE';
export type SportGender = 'MASCULINO' | 'FEMININO' | 'MISTO';
export type EnrollmentStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type CashEntryType = 'INCOME' | 'EXPENSE';
export type CostCenter =
  | 'LOJINHA'
  | 'EVENTOS'
  | 'VIAGENS'
  | 'ESPORTES'
  | 'BATERIA'
  | 'ASSOCIACAO'
  | 'ADMINISTRATIVO';
export type PaymentMethod = 'PIX' | 'CASH' | 'CARD_DEBIT' | 'CARD_CREDIT' | 'TRANSFER';
export type InstallmentStatus = 'OPEN' | 'SUBMITTED' | 'PARTIAL' | 'PAID' | 'REJECTED';
export type InstallmentPlanSetupStatus = 'PENDING_SETUP' | 'ACTIVE';
export type PosShiftStatus = 'OPEN' | 'CLOSED';
export type TicketStatus = 'ACTIVE' | 'CHECKED_IN' | 'CANCELLED';

export interface UserProfile {
  id: number;
  name: string;
  email: string;
  cpf: string | null;
  rg: string | null;
  phone: string | null;
  ra: string | null;
  role: UserRole;
  boardRole: BoardRole | null;
  boardPermissions: BoardPermission[];
  activeMember: boolean;
  activePlanName: string | null;
  membershipEndsAt: string | null;
}

export interface AuthResponse {
  token: string;
  user: UserProfile;
}

export interface ProductVariant {
  id: number;
  label: string;
  batchOrder: number;
  priceCents: number;
  memberPriceCents: number;
  stockTotal: number;
  stockReserved: number;
  stockSold: number;
  stockAvailable: number;
  active: boolean;
}

export interface ProductImage {
  id: number;
  imageUrl: string;
  sortOrder: number;
}

export interface Product {
  id: number;
  slug: string;
  name: string;
  category: string;
  description: string;
  type: ProductType;
  priceCents: number;
  memberPriceCents: number;
  imageUrl: string;
  featured: boolean;
  active: boolean;
  totalStockAvailable: number;
  variants: ProductVariant[];
  images: ProductImage[];
}

export interface MembershipPlan {
  id: number;
  code: string;
  name: string;
  description: string;
  priceCents: number;
  durationDays: number;
  benefits: string[];
}

export interface MembershipRecord {
  id: number;
  planCode: string;
  planName: string;
  status: MembershipStatus;
  startsAt: string | null;
  endsAt: string | null;
  currentlyActive: boolean;
}

export interface OrderItem {
  id: number;
  itemType: OrderItemType;
  referenceId: number;
  title: string;
  variantLabel: string | null;
  quantity: number;
  unitPriceCents: number;
  metadataJson: string | null;
}

export interface Order {
  id: number;
  code: string;
  status: OrderStatus;
  totalCents: number;
  couponCode: string | null;
  discountCents: number;
  memberDiscountApplied: boolean;
  delivered: boolean;
  deliveredAt: string | null;
  checkoutUrl: string | null;
  sandboxPayment: boolean;
  expiresAt: string;
  createdAt: string;
  buyerName: string | null;
  buyerEmail: string | null;
  buyerCpf: string | null;
  buyerRa: string | null;
  items: OrderItem[];
}

export interface DashboardSummary {
  totalOrders: number;
  paidOrders: number;
  pendingOrders: number;
  totalRevenueCents: number;
  activeMembersCount: number;
  lowStockVariantsCount: number;
}

export interface AdminPlan {
  id: number;
  code: string;
  name: string;
  description: string;
  priceCents: number;
  durationDays: number;
  benefits: string[];
  active: boolean;
}

export interface AdminUser {
  id: number;
  name: string;
  email: string;
  cpf: string | null;
  ra: string | null;
  role: UserRole;
  boardRole: BoardRole | null;
  boardPermissions: BoardPermission[];
  activeMember: boolean;
  activePlanName: string | null;
  membershipEndsAt: string | null;
}

export interface AuditLog {
  id: number;
  actorId: number | null;
  actorName: string;
  actorEmail: string;
  actorBoardRole: string | null;
  action: string;
  targetType: string;
  targetId: string | null;
  summary: string;
  createdAt: string;
}

export interface Coupon {
  id: number;
  code: string;
  description: string;
  discountType: CouponDiscountType;
  discountValue: number;
  minOrderCents: number;
  maxUses: number | null;
  usedCount: number;
  expiresAt: string | null;
  active: boolean;
  createdAt: string;
}

export interface CouponValidation {
  valid: boolean;
  code: string;
  description: string;
  discountType: CouponDiscountType;
  discountValue: number;
  discountCents: number;
  finalTotalCents: number;
}

export interface Sport {
  id: number;
  slug: string;
  name: string;
  category: SportCategory;
  gender: SportGender;
  scheduleInfo: string | null;
  directorName: string | null;
  active: boolean;
  athletesCount: number;
  trainingsCount: number;
}

export interface AthleteEnrollment {
  id: number;
  sportId: number;
  sportName: string;
  userId: number;
  athleteName: string;
  athleteEmail: string;
  athleteCpf: string | null;
  athleteRg: string | null;
  athleteRa: string | null;
  athletePhone: string | null;
  status: EnrollmentStatus;
  photoIdUrl: string | null;
  enrollmentProofUrl: string | null;
  notes: string | null;
  presences: number;
  totalSessions: number;
  attendancePercent: number;
  createdAt: string;
}

export interface TrainingAttendanceItem {
  enrollmentId: number;
  athleteName: string;
  present: boolean;
}

export interface TrainingSession {
  id: number;
  sportId: number;
  sessionDate: string;
  title: string;
  createdByName: string;
  presentCount: number;
  attendances: TrainingAttendanceItem[];
  createdAt: string;
}

export interface CartItem {
  key: string;
  itemType: OrderItemType;
  referenceId: number;
  productName: string;
  variantLabel: string;
  priceCents: number;
  memberPriceCents: number;
  quantity: number;
  maxStock: number;
  imageUrl: string;
  metadataJson?: string;
}

export interface CashEntry {
  id: number;
  entryType: CashEntryType;
  costCenter: CostCenter;
  paymentMethod: PaymentMethod;
  grossCents: number;
  feeCents: number;
  netCents: number;
  description: string;
  entryDate: string;
  referenceCode: string | null;
  createdByName: string;
  createdAt: string;
}

export interface CashbookSummary {
  totalIncomeNetCents: number;
  totalExpenseNetCents: number;
  balanceCents: number;
  totalFeesCents: number;
  balanceByCostCenter: Record<string, number>;
  entries: CashEntry[];
}

export interface InstallmentItem {
  id: number;
  planId: number;
  planTitle: string;
  userId: number | null;
  userName: string;
  userEmail: string | null;
  userPhone: string | null;
  installmentNumber: number;
  totalInstallments: number;
  amountCents: number;
  paidCents: number;
  remainingCents: number;
  dueDate: string;
  overdue: boolean;
  daysOverdue: number;
  status: InstallmentStatus;
  receiptUrl: string | null;
  receiptSubmittedAt: string | null;
  reviewNotes: string | null;
  reviewedByName: string | null;
  reviewedAt: string | null;
}

export interface InstallmentPlan {
  id: number;
  userId: number | null;
  userName: string;
  userEmail: string | null;
  userPhone: string | null;
  publicToken: string | null;
  setupStatus: InstallmentPlanSetupStatus;
  maxDueDate: string | null;
  title: string;
  description: string | null;
  totalCents: number;
  installmentsCount: number;
  createdAt: string;
  installments: InstallmentItem[];
}

export interface PublicInstallmentPlan {
  publicToken: string;
  setupStatus: InstallmentPlanSetupStatus;
  title: string;
  description: string | null;
  totalCents: number;
  installmentsCount: number;
  maxDueDate: string | null;
  payerName: string | null;
  payerPhone: string | null;
  suggestedAmountsCents: number[];
  installments: InstallmentItem[];
}

export interface ReceivablesOverview {
  openTotalCents: number;
  currentCents: number;
  overdue1To15Cents: number;
  overdue16To30Cents: number;
  overdue31PlusCents: number;
  pendingReceiptReviewCount: number;
  installments: InstallmentItem[];
}

export interface PosSale {
  id: number;
  shiftId: number;
  operatorName: string;
  buyerName: string | null;
  paymentMethod: PaymentMethod;
  grossCents: number;
  feeCents: number;
  netCents: number;
  itemsSummary: string;
  createdAt: string;
}

export interface PosShift {
  id: number;
  operatorName: string;
  status: PosShiftStatus;
  openingFloatCents: number;
  expectedCashCents: number;
  countedCashCents: number | null;
  differenceCents: number | null;
  salesCount: number;
  totalSalesGrossCents: number;
  totalFeesCents: number;
  notes: string | null;
  openedAt: string;
  closedAt: string | null;
  sales: PosSale[];
}

export interface EventBatch {
  id: number;
  name: string;
  batchOrder: number;
  priceCents: number;
  memberPriceCents: number;
  quantityTotal: number;
  quantitySold: number;
  available: number;
  combo: boolean;
  comboSize: number;
  active: boolean;
  currentForSale: boolean;
}

export interface EventItem {
  id: number;
  slug: string;
  title: string;
  description: string | null;
  venue: string;
  eventDate: string;
  bannerUrl: string | null;
  active: boolean;
  totalSold: number;
  checkedInCount: number;
  batches: EventBatch[];
}

export interface EventTicket {
  id: number;
  eventId: number;
  eventTitle: string;
  eventVenue: string;
  eventDate: string;
  batchName: string;
  holderName: string;
  holderCpf: string | null;
  holderEmail: string | null;
  qrToken: string;
  unitPriceCents: number;
  status: TicketStatus;
  promoterCode: string | null;
  checkedInAt: string | null;
  checkedInByName: string | null;
  transferredAt: string | null;
  createdAt: string;
}

export interface CheckInResult {
  valid: boolean;
  alreadyUsed: boolean;
  message: string;
  ticket: EventTicket | null;
}

export interface PromoterReport {
  id: number;
  name: string;
  code: string;
  email: string | null;
  phone: string | null;
  commissionPercent: number;
  active: boolean;
  ticketsSold: number;
  grossRevenueCents: number;
  commissionCents: number;
  sharePath: string;
}
