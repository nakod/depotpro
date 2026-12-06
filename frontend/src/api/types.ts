/**
 * Types des réponses de l'API utilisés par les écrans. Le schéma complet est
 * généré depuis openapi.json (`npm run api:types` → schema.d.ts).
 */
export interface AuthResponse {
  token: string;
  refresh_token: string;
  company: { id: string; name: string } | null;
  site: { id: string; name: string } | null;
  roles: string[];
  mustChangePassword: boolean;
}

export interface Hydra<T> {
  member: T[];
  totalItems?: number;
  view?: { next?: string; previous?: string };
}

export interface Ref {
  '@id': string;
  id: string;
}

export interface DepotResume {
  id: string;
  name: string;
  city?: string | null;
  /** Compagnie du site. */
  company?: string | null;
  role: string;
}

/** Compagnie du compte et son rôle principal dans celle-ci (GET /api/me). */
export interface CompagnieResume {
  id: string;
  name: string;
  role: string;
}

export interface Company extends Ref {
  name: string;
  legalId: string | null;
  tradeRegister: string | null;
  countryIso?: string | null;
  currency: string | null;
  logo: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  status: 'active' | 'suspended';
  created?: string;
}

export interface Me extends Ref {
  name: string;
  firstName: string | null;
  fullName: string;
  phone: string | null;
  email: string | null;
  roles: string[];
  platform: boolean;
  shift: string | null;
  mustChangePassword: boolean;
  pinSet: boolean;
  pinDigest: string | null;
  activeCompany: (Ref & { name: string; countryIso?: string | null }) | null;
  companies: CompagnieResume[];
  activeSite: (Ref & { name: string; city: string | null; crateDeposit: number; countryIso: string | null; settings?: ReglagesSite }) | null;
  sites: DepotResume[];
  device: (Ref & { label: string; ticketPrefix: string; lastTicketCounter: number; active: boolean }) | null;
  currentImpersonation: { id: string; impersonator: string; writeAllowed: boolean; expiresAt: string } | null;
}

/** Produit GÉNÉRIQUE (point 10) : le prix et le stock vivent dans SiteProduct. */
export interface Product extends Ref {
  name: string;
  format: string | null;
  category: string;
  categoryLabel?: string;
  unitsPerCrate: number;
  deposit: boolean;
  barcode: string | null;
  color: string | null;
  textColor: string | null;
  abbreviation: string | null;
  image?: string | null;
  active: boolean;
  createdBySite?: string | null;
  version: number;
  deletedAt: string | null;
  updated: string;
}

/** Catégorie commune à la plateforme. */
export interface Categorie extends Ref {
  label: string;
  slug: string;
  sortOrder: number;
  active: boolean;
  traces?: unknown[];
  updated?: string;
}

/** Catalogue du site : produit générique + prix, stock et réglages du site. */
export interface SiteProduct extends Ref {
  product: string;
  productId?: string;
  site?: string;
  name: string;
  productName?: string;
  format: string | null;
  category: string;
  categoryLabel: string;
  unitsPerCrate: number;
  deposit: boolean;
  barcode: string | null;
  color: string | null;
  textColor: string | null;
  abbreviation: string | null;
  salePrice: number;
  purchasePrice?: number;
  fullCrates?: number;
  emptyCrates?: number;
  alertThreshold?: number;
  status?: 'ok' | 'bas' | 'rupture_proche';
  purchaseValue?: number | null;
  customName: string | null;
  sortOrder: number;
  active: boolean;
  traces?: unknown[];
  version: number;
  updatedAt?: string;
  updated: string;
  deletedAt?: string | null;
}

export interface Customer extends Ref {
  name: string;
  type: string;
  typeDetail?: string | null;
  district: string | null;
  phone: string | null;
  creditLimit: number;
  moneyBalance: number;
  crateBalance: number;
  oldestDebtAt: string | null;
  daysLate: number;
  state: 'a_jour' | 'retard' | 'credit_limit_exceeded';
  availableCredit: number;
  version: number;
  deletedAt: string | null;
  updated: string;
}

export interface Supplier extends Ref {
  name: string;
  phone: string | null;
  deliveryDays: string | null;
  /** Solde dû pour le site actif (gérant et plus uniquement). */
  balance?: number | null;
  deletedAt: string | null;
}

export interface SupplierPayment extends Ref {
  supplier: string;
  purchaseReceipt: string | null;
  mode: string;
  amount: number;
  externalReference: string | null;
  occurredAt: string;
  createdByName?: string | null;
}

/** Ancien nom du catalogue du site, conservé pour les écrans à venir. */
export type Stock = SiteProduct;

export interface Mouvement extends Ref {
  productName: string;
  type: string;
  deltaFull: number;
  deltaEmpty: number;
  label: string | null;
  userName: string | null;
  occurredAt: string;
}

export interface Payment extends Ref {
  mode: string;
  amount: number;
  externalReference: string | null;
  reconciled: boolean;
  status: string;
  saleNumber?: string | null;
  occurredAt?: string;
}

export interface SaleLine {
  product: string;
  siteProduct: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  amount: number;
  margin?: number;
}

export interface Sale extends Ref {
  number: string;
  customer: string | null;
  customerName: string;
  lines: SaleLine[];
  payments: Payment[];
  subtotal: number;
  depositedCrates: number;
  returnedEmpty: number;
  missingCrates: number;
  crateMode: string;
  depositAmount: number;
  total: number;
  status: 'valid' | 'cancelled';
  paymentMethod: string | null;
  items: string;
  sellerName: string | null;
  occurredAt: string;
  cancellationReason: string | null;
}

export interface CashSession extends Ref {
  sellerName: string | null;
  openedAt: string;
  closedAt: string | null;
  openingFloat: number;
  expectedCash: number;
  expectedMtn: number;
  expectedMoov: number;
  expectedTransfer: number;
  totalCredit: number;
  countedCash: number | null;
  discrepancy: number | null;
  justification: string | null;
  status: 'open' | 'closed' | 'validated';
}

export interface RapportCaisse {
  session: string;
  seller: string | null;
  status: string;
  openedAt: string;
  closedAt: string | null;
  openingFloat: number;
  expected: Record<'cash' | 'mtn_momo' | 'moov_money' | 'bank_transfer' | 'credit', number>;
  countedCash: number | null;
  discrepancy: number | null;
  justification: string | null;
  salesCount: number;
  revenue: number;
  creditSales: { sale: string; customer: string; amount: number }[];
  collectedReceivables: { customer: string; mode: string; amount: number }[];
  crateFlows: { depositsOut: number; returnedEmpty: number; depositPaid: number; cratesOnAccount: number };
  unmatchedMobilePayments: number;
}

export interface PurchaseReceiptLine {
  product: string;
  siteProduct: string;
  productName: string;
  countedQuantity: number;
  invoicedQuantity?: number | null;
  discrepancy?: number | null;
  unitPurchasePrice?: number;
}

export interface PurchaseReceipt extends Ref {
  number: string;
  supplier: (Ref & { name: string }) | null;
  deliveryNoteNumber: string | null;
  invoiceNumber: string | null;
  orderNumber: string | null;
  truckPlate: string | null;
  returnedEmpty: number;
  status: 'draft' | 'counted' | 'validated';
  countedByName?: string | null;
  validatedByName?: string | null;
  totalCountedCrates: number;
  totalAmount?: number;
  depositAmount?: number;
  goodsAmount?: number;
  comment: string | null;
  lines: PurchaseReceiptLine[];
  occurredAt: string;
  document: { contentUrl: string | null } | null;
}

export interface StockCountLine {
  product: string;
  siteProduct: string;
  siteProductId: string;
  productName: string;
  format: string | null;
  deposit: boolean;
  countedFull: number;
  countedEmpty: number | null;
  countedAt: string;
  clockCorrected: boolean;
  recount: boolean;
  expectedFull?: number | null;
  expectedEmpty?: number | null;
  discrepancyFull?: number | null;
  discrepancyEmpty?: number | null;
  discrepancyValue?: number | null;
  sinceFull?: number | null;
  firstCountFull?: number | null;
  firstCountEmpty?: number | null;
  firstCountedAt?: string | null;
  correctedFromFull?: number | null;
  reason: string | null;
}

export interface StockCount extends Ref {
  number: string;
  blind: boolean;
  status: 'in_progress' | 'counted' | 'to_recount' | 'validated';
  scope: 'full' | 'partial';
  categories: string[];
  zoneLabel: string | null;
  selfValidated: boolean;
  withDiscrepancy?: boolean;
  countedByName: string | null;
  validatedByName: string | null;
  validatedAt: string | null;
  comment: string | null;
  discrepanciesValue?: number;
  lines: StockCountLine[];
  occurredAt: string;
}

export interface StockZone extends Ref {
  label: string;
  sortOrder: number;
}

export interface Alert extends Ref {
  type: string;
  typeLabel: string;
  severity: 'info' | 'warning' | 'critical';
  message: string;
  occurredAt: string;
  readAt: string | null;
  whatsappSentAt: string | null;
}

export interface Ecriture extends Ref {
  type: string;
  amount: number;
  crates: number;
  label: string | null;
  date: string;
}

export interface User extends Ref {
  name: string;
  firstName: string | null;
  fullName: string;
  phone: string | null;
  email: string | null;
  shift: string | null;
  active: boolean;
  lastLoginAt: string | null;
  platform: boolean;
  /** Code perdu : demande en attente. */
  codeRequestedAt?: string | null;
}

export interface Membre extends Ref {
  user: User;
  role: string;
  /** Site du rôle ; null pour un rôle de compagnie (tous les sites). */
  siteName: string | null;
  status: 'active' | 'suspended';
}

export interface Device extends Ref {
  label: string;
  ticketPrefix: string;
  lastTicketCounter: number;
  lastSyncAt: string | null;
  active: boolean;
  siteName?: string;
}

export interface Site extends Ref {
  name: string;
  city: string | null;
  countryIso?: string | null;
  phone: string | null;
  address: string | null;
  companyName?: string | null;
  crateDeposit: number;
  returnDelayDays: number;
  shiftHours: Record<string, string>;
  alertPreferences: { types: string[]; recipients: string[]; reportTime: string };
  settings: ReglagesSite;
  status: 'active' | 'suspended';
}

/** Réglages du site (Paramètres, lot 11). */
export interface ReglagesSite {
  ifu: string | null;
  openingTime: string | null;
  closingTime: string | null;
  paymentMethods: string[];
  defaultFloat: number;
  blockOverLimit: boolean;
}

export interface ImpersonationSession extends Ref {
  impersonatorName: string;
  targetName: string;
  targetRole: string;
  targetUuid: string;
  siteName: string | null;
  reason: string;
  writeAllowed: boolean;
  startsAt: string;
  expiresAt: string;
  endsAt: string | null;
  durationMinutes: number;
  ip: string | null;
  token?: string;
}

export interface TableauDeBord {
  date: string;
  /** Valeur d'achat des casiers pleins (lot 9). */
  stockValue: number;
  /** Ce que le site doit à ses fournisseurs (lot 9). */
  supplierDebt: number;
  /** Carte « À traiter » de l'accueil (lot 9). */
  toHandle: {
    receiptsToValidate: number;
    stockCountsToValidate: number;
    lowStock: { product: string; format: string | null; site: string | null; fullCrates: number; threshold: number }[];
    customersOverLimit: { id: string; name: string; balance: number; creditLimit: number }[];
  };
  sites: { id: string; name: string }[];
  /** Vue « Tous les sites » : chiffres du jour de chaque site (vide pour un seul site). */
  bySite: { id: string; name: string; city: string | null; revenue: number; saleCount: number; crates: number; openCashSessions: number; lowStock: number; unreadAlerts: number }[];
  todaySales: { revenue: number; saleCount: number; crates: number };
  todayPaymentMethods: Record<string, number>;
  outsideCash: { seller: string; mode: string; amount: number }[];
  last7Days: { date: string; revenue: number }[];
  totalFullCrates: number;
  emptyAtSite: number;
  emptyAtCustomers: number;
  receivables: number;
  customersOverLimit: number;
  todayAlerts: { id: string; type: string; typeLabel: string; severity: string; message: string; occurredAt: string; read: boolean }[];
  latestSales: { id: string; number: string; time: string; customer: string; items: string; total: number; paymentMethod: string | null; seller: string | null }[];
  stockLevels: { product: string; site: string | null; format: string | null; color: string | null; textColor: string | null; abbreviation: string | null; fullCrates: number; threshold: number; status: string }[];
}

export interface RapportVentes {
  period: string;
  from: string;
  to: string;
  sites: { id: string; name: string }[];
  revenue: number;
  margin: number;
  marginRate: number;
  salesCount: number;
  crates: number;
  averageBasket: number;
  paymentMethods: Record<string, number>;
  salesByProduct: { product: string; format: string | null; crates: number; revenue: number; margin: number }[];
  crateFlows: { issued: number; returned: number; depositPaid: number; onAccount: number };
  sellers: { seller: string; sales: number; revenue: number }[];
  losses: {
    value: number;
    /** Nombre d'écarts d'inventaire validés sur la période. */
    stockCountLines: number;
    daily: { date: string; type: string; product: string; format: string | null; fullCrates: number; emptyCrates: number; value: number; label: string | null; user: string | null; stockCount: string | null; reason: string | null; validatedBy: string | null }[];
  };
  trend: { date: string; revenue: number }[];
  /** Graphique de la maquette : par heure, par jour ou par semaine selon la période (lot 10). */
  chart: { label: string; revenue: number }[];
  /** Ce que les clients doivent aujourd'hui. */
  receivables: number;
}

export interface Subscription extends Ref {
  /** IRI, ou objet incorporé selon la sérialisation. */
  company: string | { '@id': string; id?: string };
  companyName: string | null;
  sitesAllowed: number;
  plan: 'essential' | 'control' | 'premium';
  modules: string[] | null;
  activeModules: string[];
  startsAt: string;
  endsAt: string | null;
  status: 'trial' | 'active' | 'suspended';
}

export interface SyncOperation extends Ref {
  type: string;
  status: string;
  message: string | null;
  receivedAt: string;
  userName: string | null;
  device: (Ref & { label: string }) | null;
}

export interface AuditLog extends Ref {
  userName: string | null;
  impersonatorName: string | null;
  action: string;
  resource: string | null;
  resourceId: string | null;
  oldValues: Record<string, unknown> | null;
  newValues: Record<string, unknown> | null;
  ip: string | null;
  occurredAt: string;
  siteName: string | null;
}
