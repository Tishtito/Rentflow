/**
 * API shapes mirroring the Laravel models (see backend docs/SCHEMA.md).
 * Money arrives as decimal strings ("15000.00"), dates as "YYYY-MM-DD",
 * timestamps as ISO 8601. Keep these in sync with the API Resources.
 */

export type Money = string;
export type ISODate = string;
export type ISODateTime = string;

/** super_admin = platform (no account); staff = works in a landlord account (what they may do comes from their roles). */
export type UserRole = 'super_admin' | 'staff';
export type UnitStatus = 'vacant' | 'occupied' | 'reserved' | 'maintenance';
export type TenantStatus = 'invited' | 'active' | 'inactive';
export type LeaseStatus = 'active' | 'notice' | 'ended';
export type BillingType = 'metered' | 'fixed';
export type InvoiceStatus = 'draft' | 'issued' | 'partially_paid' | 'paid' | 'overdue' | 'void';
export type PaymentMethod = 'mpesa' | 'bank' | 'cash' | 'cheque' | 'other';
export type PaymentStatus = 'pending' | 'confirmed' | 'reversed';
export type Channel = 'email' | 'sms' | 'whatsapp';
export type DeliveryStatus = 'queued' | 'sent' | 'delivered' | 'failed';
export type AccountStatus = 'active' | 'suspended' | 'closed';

export interface Account {
  id: number;
  name: string;
  slug: string;
  currency: string;
  /** Day of the month every lease is billed (1–28). */
  billing_day: number;
  payment_due_days: number;
  invoice_prefix: string;
  status: AccountStatus;
}

export interface User {
  id: number;
  account_id: number | null;
  role: UserRole;
  name: string;
  email: string;
  phone: string | null;
}

export type PropertyStatus = 'active' | 'inactive';

/** How tenants of a property pay, as the landlord enters it. A method left out or null isn't used. */
export interface PaymentDetails {
  /** account: each tenant's house number, or one fixed account_number for everyone. */
  paybill?: { number: string; account: 'house' | 'fixed'; account_number?: string } | null;
  till?: { number: string; name?: string } | null;
  phone?: { number: string; name?: string } | null;
  bank?: { bank: string; branch?: string; account_name: string; account_number: string } | null;
  note?: string | null;
}

/** The same, worded for one house by the API (App\Support\PaymentInstructions). */
export interface PaymentInstructions {
  methods: Array<{ key: string; title: string; lines: Array<{ label: string; value: string; copy: boolean }> }>;
  note: string | null;
}

export interface Property {
  id: number;
  name: string;
  code: string | null;
  address?: string | null;
  town: string | null;
  county: string | null;
  status?: PropertyStatus;
  notes?: string | null;
  caretaker?: Pick<User, 'id' | 'name' | 'phone'> | null;
  units_count?: number;
  occupied_count?: number;
  vacant_count?: number;
  /** What tenants in this property owe (positive lease balances). */
  arrears_total?: Money;
  /** This property's own billing day (1–28); null = the account's. */
  billing_day?: number | null;
  /** The day its units bill on unless they have their own. */
  effective_billing_day?: number;
  /** null = not set. */
  payment_details?: PaymentDetails | null;
}

export interface Meter {
  id: number;
  unit_id: number;
  charge_code: string;
  meter_number: string | null;
  initial_reading: Money;
  is_active: boolean;
}

/** The lease on a unit, as listed with the property's units. */
export interface UnitLease {
  id: number;
  tenant_id: number;
  tenant_name: string;
  tenant_status: TenantStatus;
  start_date: ISODate;
  monthly_rent: Money;
  next_billing_date: ISODate;
  /** A monthly bill is due and not made yet (skipped by the billing run): "Bill now" makes it. */
  bill_due?: boolean;
  status: LeaseStatus;
  /** Running balance: positive = owes, negative = credit. */
  balance: Money | null;
}

export interface Unit {
  id: number;
  property_id: number;
  unit_number: string;
  type: string | null;
  bedrooms?: number | null;
  floor?: number | null;
  default_rent: Money;
  default_deposit?: Money;
  status: UnitStatus;
  notes?: string | null;
  /** This unit's own billing day (1–28); null = its property's / the account's. */
  billing_day?: number | null;
  /** The day it actually bills on. */
  effective_billing_day?: number;
  property?: Pick<Property, 'id' | 'name'>;
  current_lease?: UnitLease | null;
  meters?: Meter[];
  /** How each of the property's metered utilities is billed for this unit (GET properties/{id}/units). */
  utilities?: UnitUtility[];
}

/** A metered utility for one unit: by meter, or a fixed amount a month (no readings). */
export interface UnitUtility {
  charge_code: string;
  label: string;
  unit_of_measure: string | null;
  billing_type: BillingType;
  /** Fixed only: KES a month. */
  amount: Money | null;
  /** Price per unit when billed by meter. */
  metered_rate: Money;
  /** A change waiting for the unit's next bill. */
  pending: { billing_type: BillingType; amount: Money | null; from: string } | null;
}

export interface Tenant {
  id: number;
  first_name: string;
  last_name: string;
  full_name: string;
  email: string | null;
  national_id: string | null;
  phone: string;
  status: TenantStatus;
  notification_channels: Channel[] | null;
}

export interface Lease {
  id: number;
  unit_id: number;
  tenant_id: number;
  start_date: ISODate;
  end_date: ISODate | null;
  monthly_rent: Money;
  deposit_amount: Money;
  next_billing_date: ISODate;
  status: LeaseStatus;
  /** Running balance: positive = owes, negative = credit. */
  balance?: Money;
  tenant?: Tenant;
  unit?: Unit;
}

export interface ChargeRate {
  id: number;
  property_id: number;
  unit_id: number | null; // null = property-wide
  charge_code: string; // electricity | water | garbage | ...
  label: string;
  billing_type: BillingType;
  rate: Money;
  unit_of_measure: string | null; // kWh, m³
  effective_from: ISODate;
  effective_to: ISODate | null; // null = current
  created_by_name?: string | null;
  unit_number?: string | null;
}

export interface InvoiceItem {
  /** Not sent by the API (items are snapshots of the bill); present in fixtures only. */
  id?: number;
  charge_code: string;
  description: string;
  previous_reading: Money | null;
  current_reading: Money | null;
  quantity: Money;
  rate: Money;
  amount: Money;
  unit_of_measure?: string | null;
}

export interface Invoice {
  id: number;
  invoice_number: string;
  lease_id: number;
  tenant_id: number;
  unit_id: number;
  period_start: ISODate;
  period_end: ISODate;
  issue_date: ISODate;
  due_date: ISODate;
  current_charges: Money;
  balance_brought_forward: Money;
  /** Arrears added by hand that this bill is the first to carry, with the landlord's note (shown under the arrears). */
  arrears_notes: Array<{ amount: Money; note: string }>;
  total_due: Money;
  amount_paid: Money;
  /** Admin only: how much of this bill was excused. */
  amount_excused?: Money;
  /** What is still owed on this bill after payments (and anything excused). */
  balance_remaining: Money;
  status: InvoiceStatus;
  /** move_in (deposit + prorated rent), monthly (billing day) or adjustment. */
  type?: InvoiceType;
  items?: InvoiceItem[];
  tenant?: Pick<Tenant, 'id' | 'full_name' | 'phone' | 'email'>;
  unit?: Pick<Unit, 'id' | 'unit_number'> & { property_name: string };
  /** How to pay (one bill only, not lists); null when the property has no payment details. */
  payment_instructions?: PaymentInstructions | null;
  /** Every time the bill was sent (GET /api/admin/invoices/{id}), newest first. */
  deliveries?: NotificationDelivery[];
  sent_at?: ISODateTime | null;
  voided_at?: ISODateTime | null;
  void_reason?: string | null;
  /** Name of who voided it. */
  voided_by?: string | null;
  /** The void bill this one was re-made from (re-bill). */
  replaces_invoice_id?: number | null;
  replaces_invoice_number?: string | null;
  /** The bill that replaced this void one (re-bill); only on the bill page. */
  replaced_by?: { id: number; invoice_number: string } | null;
}

/** meta.summary of GET /api/admin/invoices: totals for the filtered bills (void bills add no money). */
export interface InvoiceSummary {
  count: number;
  total_due: Money;
  amount_paid: Money;
  outstanding: Money;
}

export type InvoiceType = 'move_in' | 'monthly' | 'adjustment';

export type InvoiceListStatus = 'unpaid' | InvoiceStatus;

export interface Payment {
  id: number;
  lease_id: number;
  tenant_id: number;
  invoice_id: number | null;
  amount: Money;
  /** Lease balance right after this payment (negative = credit); null on payments from before receipts. */
  balance_after: Money | null;
  method: PaymentMethod;
  reference: string | null;
  /** RCT-2026-000001; null until confirmed. The receipt PDF: GET /api/admin/payments/{id}/receipt. */
  receipt_number: string | null;
  payer_phone: string | null;
  paid_at: ISODateTime;
  status: PaymentStatus;
  notes: string | null;
  recorded_by_name?: string | null;
  tenant?: Pick<Tenant, 'id' | 'full_name'>;
  unit_number?: string;
  invoice_number?: string | null;
  /** Bill outcome after this payment, computed by the API. */
  outcome?: { kind: 'paid' | 'partial' | 'credit'; remaining?: Money; credit?: Money };
}

/** M-Pesa payment that arrived with an account number that matched no unit (planned mpesa_transactions table). */
export interface UnmatchedMpesaPayment {
  id: number;
  amount: Money;
  trans_id: string;
  msisdn_masked: string;
  bill_ref: string; // what the payer typed as account number
  received_at: ISODateTime;
  suggestion?: { lease_id: number; unit_number: string; tenant_name: string; reason: string } | null;
}

export interface MeterReadingTask {
  unit_id: number;
  unit_number: string;
  property_id?: number;
  property_name?: string;
  lease_id?: number;
  tenant_name: string;
  bills_on: ISODate;
  /** Every meter has a reading for this bill. */
  done?: boolean;
  meters: Array<{
    meter_id: number;
    meter_number?: string | null;
    charge_code: string;
    label: string;
    unit_of_measure: string;
    rate: Money;
    /** The reading the bill counts from (last billed / move-in / initial). */
    previous_reading: Money;
    previous_date: ISODate | null;
    current_reading: Money | null; // null = still to capture
    current_date?: ISODate | null;
    /** Last usage before a fixed amount: billed if read, left off the bill if not. */
    optional?: boolean;
  }>;
}

/** GET /api/admin/meters/{id}/readings */
export interface MeterReadingEntry {
  id: number;
  reading_date: ISODate;
  reading: Money;
  is_estimated: boolean;
  recorded_by: string | null;
  /** The bill that used this reading (it can't change any more). */
  invoice: { id: number; invoice_number: string } | null;
  editable: boolean;
}

/** GET /api/admin/properties/{id}/meter-setup */
export interface MeterSetup {
  charges: Array<{ charge_code: string; label: string; unit_of_measure: string | null }>;
  units: Array<{
    unit_id: number;
    unit_number: string;
    status: UnitStatus;
    /** charge_code → fitted meter, or null when still to fit. */
    meters: Record<string, { id: number; meter_number: string | null; initial_reading: Money } | null>;
    /** Charges this unit pays a fixed amount for: no meter needed. */
    fixed: string[];
  }>;
  missing: number;
}

/** GET /api/admin/setup: the getting-started checklist. */
export interface SetupProgress {
  complete: boolean;
  steps: Array<{
    key: 'property' | 'prices' | 'units' | 'meters' | 'billing_day' | 'tenants';
    title: string;
    done: boolean;
    detail: string;
    link: string;
  }>;
}

/**
 * One channel of a send action (invitation, bill, receipt, resend), from the 202 response's `messages`.
 * `sending` = queued to go out (not yet delivered); otherwise `note` says why it was skipped.
 * Resend-all on the platform gives `count` instead of `to`.
 */
export interface MessagePlan {
  channel: Channel;
  to?: string | null;
  count?: number;
  sending: boolean;
  note?: string | null;
}

/** 202 body of a send action. */
export interface SentResponse {
  message: string;
  messages: MessagePlan[];
}

/** 202 body of POST invoices/{id}/rebill and leases/{id}/bill: the new bill and where it's sent. */
export interface RebillResponse extends SentResponse {
  invoice_id: number;
}

/** GET /api/admin/leases/{id}/balance-excusals: an amount the tenant was excused from paying. */
export interface BalanceExcusal {
  id: number;
  amount: Money;
  reason: string;
  created_by: string | null;
  created_at: ISODateTime;
  undone_by: string | null;
  /** Set = put back on the balance. */
  undone_at: ISODateTime | null;
}

/** GET /api/admin/leases/{id}/balance-adjustments: arrears added (+) to or taken off (−) the balance by hand. */
export interface BalanceAdjustment {
  id: number;
  /** Signed: positive = added to what they owe. */
  amount: Money;
  /** Private: the tenant never sees it. */
  reason: string;
  /** What the tenant sees on their bill (additions only), else null. */
  bill_note: string | null;
  /** The bill that showed the note; null = not on a bill yet. */
  billed_invoice: { id: number; invoice_number: string } | null;
  created_by: string | null;
  created_at: ISODateTime;
  undone_by: string | null;
  /** Set = no longer counts. */
  undone_at: ISODateTime | null;
}

/** One charge of a tenant's house and whether they pay it (GET leases/{id}/charges). */
export interface LeaseCharge {
  charge_code: string;
  label: string;
  billing_type: 'metered' | 'fixed';
  rate: Money;
  unit_of_measure: string | null;
  /** Excused on the next bill. */
  excluded: boolean;
  /** First bill the excuse applies to (in the future = from the next bill). */
  excluded_from: ISODate | null;
  reason: string | null;
  /** The excused spell ends and the charge comes back on this bill. */
  charged_again_from: ISODate | null;
  history: Array<{
    id: number;
    starts_on: ISODate;
    ends_on: ISODate | null;
    reason: string | null;
    created_by: string | null;
    ended_by: string | null;
  }>;
}

/** One rent change on a lease (GET leases/{id}/rent-changes). */
export interface LeaseRentChange {
  id: number;
  old_rent: string;
  new_rent: string;
  reason: string | null;
  changed_by: string | null;
  created_at: string;
}

export interface NotificationDelivery {
  id: number;
  /** bill_issued (automatic) or bill_resent (sent again by hand). */
  type?: string;
  channel: Channel;
  recipient: string; // masked by the API for phones
  status: DeliveryStatus;
  error: string | null;
  sent_at: ISODateTime | null;
  delivered_at?: ISODateTime | null;
  created_at?: ISODateTime;
}

/** Why a message failed: who refused it, their error code and their words. */
export interface MessageFailure {
  /** sms = Africa's Talking */
  source: 'whatsapp' | 'email' | 'sms' | 'rentflow';
  code: string | null;
  message: string;
}

/** One try at sending a message. */
export interface MessageTry {
  id: number;
  status: 'sent' | 'failed';
  recipient: string;
  source: MessageFailure['source'] | null;
  code: string | null;
  http_status: number | null;
  message: string | null;
  /** The other service's extra fields (WhatsApp: type, subcode, details, trace_id…). */
  details: Record<string, string>;
  created_at: ISODateTime;
}

/** GET /api/admin/messages/failed and /messages/{id}: a bill, receipt or invitation sent to a tenant. */
export interface TenantMessage {
  id: number;
  type: 'bill_issued' | 'bill_resent' | 'payment_receipt' | 'tenant_invitation';
  channel: Channel;
  recipient: string;
  /** Where a resend would go: the tenant's contact now. */
  send_to: string | null;
  status: DeliveryStatus;
  tenant: { id: number; full_name: string } | null;
  unit_number: string | null;
  property_name: string | null;
  /** Bill or receipt number. */
  reference: string | null;
  invoice_id: number | null;
  failure: MessageFailure | null;
  /** Why it can't be resent and what to fix first. */
  blocked: { reason: 'status' | 'void' | 'invitation' | 'whatsapp' | 'sms' | 'contact'; message: string } | null;
  attempts: number;
  created_at: ISODateTime;
  updated_at: ISODateTime;
  dismissed_at: ISODateTime | null;
  /** Every try, newest first; only on messages/{id}. */
  tries?: MessageTry[];
}

export interface StatementLine {
  date: ISODate;
  label: string; // "INV-…0123" or "M-Pesa SIK2…"
  amount: Money; // + charge, − payment
}

/** Laravel paginator envelope (API Resource collections). */
export interface Paginated<T> {
  data: T[];
  meta: { current_page: number; last_page: number; per_page: number; total: number; from: number | null; to: number | null };
  links: { first: string | null; last: string | null; prev: string | null; next: string | null };
}

/** `{ data: T }` wrapper of a single API Resource. */
export interface Wrapped<T> {
  data: T;
}

/** Admin-portal login (users table): GET /api/admin/user, POST /api/admin/auth/login. */
export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  account_id: number | null;
  /** Role names in the account, e.g. ["Owner"]. */
  roles: string[];
  /** Permission names (see PermissionName); super admins get ["*"]. */
  permissions: string[];
  is_owner: boolean;
  /** The account's Rentflow subscription; null for super admins. */
  subscription?: SubscriptionSummary | null;
}

/* ---------- Landlord subscriptions ---------- */

/** none = not limited; grace = ended, still full access; ended = view only. */
export type SubscriptionState = 'none' | 'trial' | 'active' | 'grace' | 'ended';

export interface SubscriptionSummary {
  state: SubscriptionState;
  /** Last day covered. */
  ends_on: ISODate | null;
  view_only_from: ISODate | null;
  /** Negative once it has ended. */
  days_left: number | null;
  ending_soon: boolean;
}

export interface SubscriptionRenewal {
  id: number;
  price: Money;
  starts_on: ISODate;
  ends_on: ISODate;
  reference: string | null;
  renewed_at: ISODateTime;
}

/** GET /api/admin/subscription (Owners) */
export interface Subscription extends SubscriptionSummary {
  price: Money | null;
  period_months: number | null;
  renewals: SubscriptionRenewal[];
}

export interface SubscriptionChange {
  id: number;
  type: 'trial' | 'set' | 'edited' | 'renewed' | 'removed';
  price: Money | null;
  starts_on: ISODate | null;
  ends_on: ISODate | null;
  reference: string | null;
  note: string | null;
  by: string | null;
  created_at: ISODateTime;
}

export interface SubscriptionNotice {
  id: number;
  type: string;
  ends_on: ISODate;
  status: 'queued' | 'sent' | 'failed' | 'skipped';
  sent_to: string[];
  error: string | null;
  sent_at: ISODateTime | null;
  created_at: ISODateTime;
}

/** The subscription part of GET /api/platform/accounts/{id} */
export interface PlatformSubscription extends SubscriptionSummary {
  price: Money | null;
  period_months: number | null;
  starts_on: ISODate | null;
  grace_days: number | null;
  is_trial: boolean;
  next_period: { starts_on: ISODate; ends_on: ISODate } | null;
  leases_behind: number;
  history: SubscriptionChange[];
  notices: SubscriptionNotice[];
}

/** Everything a role can allow (backend App\Enums\Permission). */
export type PermissionName =
  | 'dashboard.view'
  | 'properties.view'
  | 'properties.view_all'
  | 'properties.manage'
  | 'tenants.view'
  | 'tenants.manage'
  | 'leases.manage'
  | 'readings.view'
  | 'readings.record'
  | 'payments.view'
  | 'payments.record'
  | 'invoices.view'
  | 'invoices.manage'
  | 'balances.excuse'
  | 'balances.adjust'
  | 'billing.view'
  | 'billing.run'
  | 'rates.view'
  | 'rates.manage'
  | 'settings.billing'
  | 'whatsapp.manage'
  | 'sms.manage'
  | 'team.view'
  | 'team.manage'
  | 'roles.manage';

/** GET /api/admin/permissions */
export interface PermissionGroup {
  group: string;
  permissions: Array<{ name: PermissionName; label: string }>;
}

/** GET /api/admin/roles, /api/platform/role-templates */
export interface Role {
  id: number;
  name: string;
  /** Built-in, shared by every account (only super admins change it). */
  is_template: boolean;
  /** Owner: always every permission. */
  is_locked: boolean;
  description: string | null;
  permissions: PermissionName[];
  users_count?: number;
}

/** GET /api/admin/team */
export interface TeamMember {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  status: 'active' | 'invited' | 'suspended';
  last_login_at: ISODateTime | null;
  roles: Array<{ id: number; name: string }>;
  properties: Array<{ id: number; name: string }>;
  is_me: boolean;
}

/** GET /api/platform/accounts */
export interface PlatformAccount {
  id: number;
  name: string;
  slug: string;
  email: string | null;
  phone: string | null;
  status: AccountStatus;
  owner_name: string | null;
  owner_phone: string | null;
  properties_count: number;
  units_count: number;
  team_count: number;
  last_billing_run: { run_date: ISODate; status: BillingRunStatus; invoices_created: number; leases_skipped: number } | null;
  whatsapp_status: WhatsAppStatus | null;
  subscription: SubscriptionSummary;
  created_at: ISODateTime;
}

/** GET /api/platform/accounts/{id} */
export interface PlatformAccountDetail {
  id: number;
  name: string;
  slug: string;
  email: string | null;
  phone: string | null;
  status: AccountStatus;
  timezone: string;
  currency: string;
  /** Day of the month every lease is billed (1–28). */
  billing_day: number;
  payment_due_days: number;
  invoice_prefix: string;
  created_at: ISODateTime;
  counts: { properties: number; units: number; occupied_units: number; tenants: number; active_leases: number };
  balance_outstanding: Money;
  team: Array<{
    id: number;
    name: string;
    email: string;
    phone: string | null;
    status: 'active' | 'invited' | 'suspended';
    last_login_at: ISODateTime | null;
    is_owner: boolean;
  }>;
  billing_runs: Array<{
    id: number;
    run_date: ISODate;
    trigger: 'scheduled' | 'manual';
    status: BillingRunStatus;
    invoices_created: number;
    leases_skipped: number;
    finished_at: ISODateTime | null;
  }>;
  subscription: PlatformSubscription;
  deliveries_7d: Array<{ channel: Channel; status: DeliveryStatus; count: number }>;
  whatsapp: {
    status: WhatsAppStatus;
    display_phone_number: string | null;
    verified_name: string | null;
    verified_at: ISODateTime | null;
  } | null;
  /** Per channel: what the landlord sends from, their own switch, and Rentflow's lock. */
  messaging: { whatsapp: ChannelSetupStatus; sms: ChannelSetupStatus };
  activity: AuditEntry[];
}

/** GET /api/platform/overview */
export interface PlatformOverview {
  accounts: { active: number; suspended: number; closed: number; new_30d: number };
  properties: number;
  units: { total: number; occupied: number; vacant: number };
  tenants: number;
  month: { from: ISODate; bills_count: number; billed: Money; collected: Money };
  balance_outstanding: Money;
  attention: {
    failed_deliveries_24h: number;
    failed_deliveries: number;
    billing_runs_with_problems_7d: number;
    whatsapp_disabled: number;
    subscriptions_ending_soon: number;
    subscriptions_grace: number;
    subscriptions_ended: number;
    failed_jobs: number;
  };
  recent_activity: AuditEntry[];
}

/** GET /api/platform/billing-runs */
export interface PlatformBillingRun extends BillingRun {
  account: { id: number; name: string } | null;
  triggered_by: string | null;
  /** Only on GET /api/platform/billing-runs/{id}. */
  skipped?: Array<{ lease_id: number | null; unit: string | null; property: string | null; tenant: string | null; reason: string }>;
}

/** GET /api/platform/deliveries */
export interface PlatformDelivery {
  id: number;
  account: { id: number; name: string } | null;
  tenant: string | null;
  type: string;
  channel: Channel;
  recipient: string;
  status: DeliveryStatus;
  provider: string | null;
  attempts: number;
  error: string | null;
  sent_at: ISODateTime | null;
  delivered_at: ISODateTime | null;
  created_at: ISODateTime;
}

export interface DeliveryStats {
  last_24h: Array<{ channel: Channel; status: DeliveryStatus; count: number }>;
  last_7d: Array<{ channel: Channel; status: DeliveryStatus; count: number }>;
  failed_total: number;
}

/** GET /api/platform/whatsapp-connections (never secrets) */
export interface PlatformWhatsAppNumber {
  account_id: number;
  account_name: string;
  status: WhatsAppStatus;
  display_phone_number: string | null;
  verified_name: string | null;
  template_name: string;
  verified_at: ISODateTime | null;
  updated_at: ISODateTime;
  sent_7d: number;
  failed_7d: number;
}

/** GET /api/platform/sms-connections (never the API key) */
export interface PlatformSmsAccount {
  account_id: number;
  account_name: string;
  status: SmsStatus;
  username: string;
  sender_id: string | null;
  /** Africa's Talking balance at the last check, e.g. "KES 1234.5000". */
  balance: string | null;
  verified_at: ISODateTime | null;
  updated_at: ISODateTime;
  sent_7d: number;
  failed_7d: number;
}

/** GET /api/platform/message-usage: one landlord's month. Costs are decimal strings. */
export interface MessageUsageRow {
  account_id: number;
  account_name: string;
  account_status: 'active' | 'suspended' | 'closed';
  email: number;
  whatsapp: number;
  sms: number;
  /** KES: what Africa's Talking charged for this landlord's SMS. */
  sms_cost: string;
  sms_connected: boolean;
  /** Sent through Rentflow's default number / account (Rentflow pays). */
  whatsapp_via_rentflow: number;
  sms_via_rentflow: number;
  /** KES Rentflow paid Africa's Talking for this landlord's SMS. */
  sms_cost_via_rentflow: string;
  /** What the landlord sends from now. */
  whatsapp_using: SenderSource;
  sms_using: SenderSource;
  /** USD: WhatsApp messages × the price list. */
  estimated_cost: string;
  whatsapp_connected: boolean;
  /** What Meta says, in the landlord's Meta currency. `error` = why the latest fetch failed. */
  reported: { cost: string | null; currency: string | null; error: string | null; fetched_at: ISODateTime | null } | null;
}

export interface MessageUsage {
  month: string;
  totals: {
    email: number;
    whatsapp: number;
    sms: number;
    sms_cost: string;
    whatsapp_via_rentflow: number;
    sms_via_rentflow: number;
    sms_cost_via_rentflow: string;
    estimated_cost: string;
    reported_cost: string | null;
  };
  accounts: MessageUsageRow[];
}

/** GET /api/platform/whatsapp-prices */
export interface WhatsAppPrice {
  category: 'utility' | 'marketing';
  current: string | null;
  /** Newest first. */
  history: { price: string; effective_from: ISODate }[];
}

/** GET /api/platform/admins */
export interface PlatformAdmin {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  status: 'active' | 'invited' | 'suspended';
  last_login_at: ISODateTime | null;
  created_at: ISODateTime;
  is_me: boolean;
}

/** GET /api/platform/audit-log */
export interface AuditEntry {
  id: number;
  created_at: ISODateTime;
  action: string;
  summary: string;
  account: { id: number; name: string } | null;
  actor_type: 'user' | 'tenant' | 'system' | 'guest';
  actor_id: number | null;
  actor_name: string | null;
  via_platform: boolean;
  subject_type: string | null;
  subject_id: number | null;
  data: Record<string, unknown> | null;
  ip: string | null;
}

/** Laravel paginator wrapped as { data, meta } by the platform accounts endpoint. */
export interface PageOf<T> {
  data: T[];
  meta: { current_page: number; last_page: number; per_page: number; total: number };
}

/** Tenant-portal login (tenants table): GET /api/portal/user, POST /api/portal/auth/login. */
export interface PortalTenant {
  id: number;
  first_name: string;
  last_name: string;
  full_name: string;
  email: string | null;
  phone: string;
  account: { id: number; name: string | null };
}

/** One home on GET /api/portal/home: a current lease (or the last one after moving out). */
export interface PortalHomeEntry {
  lease_id: number;
  unit_number: string | null;
  property_name: string | null;
  lease_status: LeaseStatus;
  start_date: ISODate;
  monthly_rent: Money;
  next_billing_date: ISODate | null;
  /** Running balance: positive = owes, negative = credit. */
  balance: Money;
  /** How to pay for this home; null when the landlord hasn't entered it. */
  payment_instructions?: PaymentInstructions | null;
  /** With its items; null before the first bill. */
  latest_invoice: Invoice | null;
}

/** A payment as the tenant sees it (no landlord notes). */
export interface TenantPayment {
  id: number;
  lease_id: number;
  invoice_id: number | null;
  amount: Money;
  balance_after: Money | null;
  method: PaymentMethod;
  reference: string | null;
  /** The receipt PDF: GET /api/portal/payments/{id}/receipt. */
  receipt_number: string | null;
  paid_at: ISODateTime;
  invoice_number?: string | null;
}

/** GET /api/portal/home */
export interface PortalHome {
  homes: PortalHomeEntry[];
  recent_payments: TenantPayment[];
}

/** POST /api/portal/auth/login: logged in, or several landlords matched and the person must choose. */
export type PortalLoginResult =
  { choose_home: false; tenant: PortalTenant } | { choose_home: true; homes: Array<{ tenant_id: number; account_name: string | null }> };

export type BillingRunStatus = 'running' | 'completed' | 'completed_with_errors' | 'failed';

export interface BillingRun {
  id: number;
  run_date: ISODate;
  trigger: 'scheduled' | 'manual';
  status: BillingRunStatus;
  invoices_created: number;
  leases_skipped: number;
  /** Leases skipped and why (e.g. a missing meter reading). */
  errors: Array<{ lease_id: number; unit_id: number; reason: string }>;
  started_at: ISODateTime | null;
  finished_at: ISODateTime | null;
}

export type WhatsAppStatus = 'active' | 'disabled';

export type SmsStatus = 'active' | 'disabled';

/**
 * What a landlord's WhatsApp / SMS go out from: their own account, Rentflow's default, turned off by the landlord,
 * turned off by Rentflow (super admin), or nothing set up (null).
 */
export type SenderSource = 'own' | 'default' | 'off' | 'blocked' | null;

export interface ChannelSetupStatus {
  using: SenderSource;
  /** The landlord's own on/off switch. */
  enabled: boolean;
  /** Turned off by Rentflow: the landlord can't turn it back on. */
  blocked: boolean;
  /** Rentflow's default (when active): WhatsApp number or SMS sender. Never secrets. */
  default: { display_phone_number?: string | null; verified_name?: string | null; sender_id?: string | null } | null;
}

/** GET /api/admin/whatsapp and /api/admin/sms: the landlord's own account (null if none) + the setup. */
export interface ChannelSetup<T> extends ChannelSetupStatus {
  data: T | null;
}

/** GET /api/platform/messaging-defaults/sms: Rentflow's default Africa's Talking account (never the key). */
export interface DefaultSmsAccount {
  status: SmsStatus;
  username: string;
  sender_id: string | null;
  sandbox: boolean;
  balance: string | null;
  verified_at: ISODateTime | null;
  delivery_report_url: string;
}

/** GET /api/platform/messaging-defaults/whatsapp: Rentflow's default number (never the token or secret). */
export type DefaultWhatsAppNumber = Omit<WhatsAppConnection, 'status'> & { status: WhatsAppStatus };

/** GET /api/admin/sms: the landlord's own Africa's Talking account (never the API key). */
export interface SmsConnection {
  status: SmsStatus;
  username: string;
  /** Null = Africa's Talking's default sender. */
  sender_id: string | null;
  /** True for the "sandbox" username (messages only reach AT's simulator). */
  sandbox: boolean;
  /** Balance at the last check, e.g. "KES 1234.5000". */
  balance: string | null;
  verified_at: ISODateTime | null;
  /** Paste into Africa's Talking: SMS → SMS Callback URLs → Delivery Reports. */
  delivery_report_url: string;
}

export interface WhatsAppConnection {
  status: WhatsAppStatus;
  phone_number_id: string;
  business_account_id: string;
  display_phone_number: string | null;
  verified_name: string | null;
  template_name: string;
  /** The tenant invitation template in use (the landlord's own, or rentflow_tenant_invitation). */
  invitation_template_name: string;
  /** The payment receipt template in use (the landlord's own, or rentflow_payment_receipt). */
  receipt_template_name: string;
  template_language: string;
  verified_at: ISODateTime | null;
  /** Paste into Meta: WhatsApp → Configuration → Webhook → Callback URL. */
  webhook_url: string;
  /** Paste into Meta as the webhook's Verify token. */
  webhook_verify_token: string;
}

/** A lease as shown on the tenant pages (with unit and property names). */
export interface TenantLease {
  id: number;
  unit_id: number;
  unit_number: string | null;
  property_id: number | null;
  property_name: string | null;
  start_date: ISODate;
  end_date: ISODate | null;
  monthly_rent: Money;
  deposit_amount: Money;
  next_billing_date: ISODate;
  /** A monthly bill is due and not made yet (skipped by the billing run): "Bill now" makes it. */
  bill_due?: boolean;
  status: LeaseStatus;
  balance: Money | null;
}

/** A tenant as the landlord sees them: GET /api/admin/tenants[/{id}]. */
export interface AdminTenant {
  id: number;
  first_name: string;
  last_name: string;
  full_name: string;
  email: string | null;
  phone: string;
  whatsapp_phone: string | null;
  national_id: string | null;
  next_of_kin_name: string | null;
  next_of_kin_phone: string | null;
  /** invited = hasn't set a portal password yet. */
  status: TenantStatus;
  last_login_at: ISODateTime | null;
  current_lease?: TenantLease | null;
  leases?: TenantLease[];
  invoices?: Invoice[];
  payments?: Payment[];
}

/** GET /api/portal/invitations/{token} */
export interface InvitationPreview {
  first_name: string;
  landlord: string | null;
  home: string | null;
  log_in_with: string[];
  expires_at: ISODateTime;
}

/** GET /api/portal/password-reset/{token}: who a password reset link is for (same shape as an invitation). */
export type PasswordResetPreview = InvitationPreview;

/** PUT /api/admin/auth/password, PUT /api/portal/auth/password */
export interface ChangePasswordInput {
  current_password: string;
  password: string;
  password_confirmation: string;
}

/** GET /api/admin/dashboard */
export interface Dashboard {
  today: ISODate;
  cycle: {
    from: ISODate;
    to: ISODate;
    days: number;
    billed: Money;
    bills_count: number;
    collected: Money;
    payments_count: number;
    collection_rate: number | null;
  };
  arrears: { total: Money; leases: number };
  occupancy: { units: number; occupied: number; vacant: number; properties: number };
  attention: {
    missing_readings: { count: number; units: string[] };
    overdue_bills: { count: number; amount: Money };
    failed_messages: number;
  };
  upcoming: Array<{
    lease_id: number;
    unit_id: number;
    unit_number: string;
    property_name: string;
    tenant_id: number;
    tenant_name: string;
    bills_on: ISODate;
    monthly_rent: Money;
    readings: 'ready' | 'missing' | 'no_meters';
  }>;
  by_property: Array<{ property_id: number; name: string; billed: Money; collected: Money }>;
}
