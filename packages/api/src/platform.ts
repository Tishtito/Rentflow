import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AuditEntry,
  DeliveryStats,
  MessageUsage,
  PageOf,
  Paginated,
  PlatformAccount,
  PlatformAccountDetail,
  PlatformAdmin,
  PlatformBillingRun,
  PlatformDelivery,
  PlatformOverview,
  DefaultSmsAccount,
  DefaultWhatsAppNumber,
  PlatformSmsAccount,
  PlatformWhatsAppNumber,
  Role,
  SentResponse,
  WhatsAppPrice,
} from '@rentflow/core';
import type { SaveSmsBody, SaveWhatsAppBody } from './admin';
import { query, type ApiClient } from './client';
import { useApi } from './context';

/** Super admin (platform) API: /api/platform/*. Every write refetches all platform data. */
function usePlatformWrite<TInput, TResult = unknown>(write: (api: ApiClient, input: TInput) => Promise<TResult>) {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: TInput) => write(api, input),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['platform'] }),
  });
}

export function usePlatformOverview() {
  const api = useApi();
  return useQuery({
    queryKey: ['platform', 'overview'],
    queryFn: () => api.get<{ data: PlatformOverview }>('/api/platform/overview').then((r) => r.data),
  });
}

/* ---------- Landlord accounts ---------- */

export function usePlatformAccounts(filters: { search?: string; status?: string; subscription?: string; page?: number } = {}) {
  const api = useApi();
  return useQuery({
    queryKey: ['platform', 'accounts', filters],
    queryFn: () => api.get<PageOf<PlatformAccount>>(`/api/platform/accounts${query(filters)}`),
    placeholderData: keepPreviousData,
  });
}

export function usePlatformAccount(id: number) {
  const api = useApi();
  return useQuery({
    queryKey: ['platform', 'account', id],
    queryFn: () => api.get<{ data: PlatformAccountDetail }>(`/api/platform/accounts/${id}`).then((r) => r.data),
  });
}

export interface CreateAccountBody {
  business_name: string;
  email?: string | null;
  phone?: string | null;
  owner_name: string;
  owner_email: string;
  owner_phone?: string | null;
  /** Both: pays from today. Neither: free trial. */
  subscription_price?: string | null;
  subscription_months?: number | null;
}

export const useCreateAccount = () => usePlatformWrite((api, body: CreateAccountBody) => api.post('/api/platform/accounts', body));

export interface AccountProfileBody {
  name: string;
  email: string | null;
  phone: string | null;
  timezone: string;
  billing_day: number;
  payment_due_days: number;
  invoice_prefix: string;
}

export const useUpdateAccount = () =>
  usePlatformWrite((api, { id, ...body }: AccountProfileBody & { id: number }) => api.put(`/api/platform/accounts/${id}`, body));

export const useAccountStatus = () =>
  usePlatformWrite((api, { id, ...body }: { id: number; status: 'active' | 'suspended' | 'closed'; reason?: string }) =>
    api.patch(`/api/platform/accounts/${id}/status`, body),
  );

export const useRunAccountBilling = () =>
  usePlatformWrite((api, { id, run_date }: { id: number; run_date?: string }) =>
    api.post(`/api/platform/accounts/${id}/billing-runs`, run_date ? { run_date } : {}),
  );

/* ---------- Subscriptions ---------- */

export interface SubscriptionBody {
  price: string | null;
  period_months: number;
  starts_on: string;
  ends_on: string;
  grace_days: number;
  is_trial: boolean;
  note: string | null;
}

/** Set up or edit a landlord's subscription (no email). */
export const useSaveSubscription = () =>
  usePlatformWrite((api, { accountId, ...body }: SubscriptionBody & { accountId: number }) =>
    api.put(`/api/platform/accounts/${accountId}/subscription`, body),
  );

export interface RenewalBody {
  price: string;
  starts_on: string;
  ends_on: string;
  /** The end date on screen, so the same renewal can't go through twice. */
  expected_ends_on: string;
  reference: string | null;
  note: string | null;
}

/** The landlord paid: new dates, full access, and they're emailed. */
export const useRenewSubscription = () =>
  usePlatformWrite((api, { accountId, ...body }: RenewalBody & { accountId: number }) =>
    api.post(`/api/platform/accounts/${accountId}/subscription/renewals`, body),
  );

export const useRemoveSubscription = () =>
  usePlatformWrite((api, accountId: number) => api.delete(`/api/platform/accounts/${accountId}/subscription`));

export const useResendSubscriptionNotice = () =>
  usePlatformWrite((api, { accountId, noticeId }: { accountId: number; noticeId: number }) =>
    api.post(`/api/platform/accounts/${accountId}/subscription/notices/${noticeId}/resend`),
  );

/* ---------- Billing runs ---------- */

export function usePlatformBillingRuns(filters: { account_id?: number; status?: string; problems?: 1; page?: number } = {}) {
  const api = useApi();
  return useQuery({
    queryKey: ['platform', 'billing-runs', filters],
    queryFn: () => api.get<Paginated<PlatformBillingRun>>(`/api/platform/billing-runs${query(filters)}`),
    placeholderData: keepPreviousData,
  });
}

export function usePlatformBillingRun(id: number | null) {
  const api = useApi();
  return useQuery({
    enabled: id !== null,
    queryKey: ['platform', 'billing-run', id],
    queryFn: () => api.get<{ data: PlatformBillingRun }>(`/api/platform/billing-runs/${id}`).then((r) => r.data),
  });
}

/* ---------- Messaging ---------- */

export function usePlatformDeliveries(filters: { account_id?: number; status?: string; channel?: string; q?: string; page?: number } = {}) {
  const api = useApi();
  return useQuery({
    queryKey: ['platform', 'deliveries', filters],
    queryFn: () => api.get<Paginated<PlatformDelivery>>(`/api/platform/deliveries${query(filters)}`),
    placeholderData: keepPreviousData,
  });
}

export function useDeliveryStats() {
  const api = useApi();
  return useQuery({
    queryKey: ['platform', 'delivery-stats'],
    queryFn: () => api.get<{ data: DeliveryStats }>('/api/platform/deliveries/stats').then((r) => r.data),
  });
}

export const useRetryDelivery = () => usePlatformWrite((api, id: number) => api.post<SentResponse>(`/api/platform/deliveries/${id}/retry`));

export const useRetryFailedDeliveries = () =>
  usePlatformWrite((api, accountId: number | null) =>
    api.post<SentResponse>('/api/platform/deliveries/retry-failed', accountId ? { account_id: accountId } : {}),
  );

export function usePlatformWhatsApp() {
  const api = useApi();
  return useQuery({
    queryKey: ['platform', 'whatsapp'],
    queryFn: () => api.get<{ data: PlatformWhatsAppNumber[] }>('/api/platform/whatsapp-connections').then((r) => r.data),
  });
}

/** Each landlord's Africa's Talking account (SMS). */
export function usePlatformSms() {
  const api = useApi();
  return useQuery({
    queryKey: ['platform', 'sms'],
    queryFn: () => api.get<{ data: PlatformSmsAccount[] }>('/api/platform/sms-connections').then((r) => r.data),
  });
}

/** Rentflow's default WhatsApp number (null when not set up). */
export function useDefaultWhatsApp() {
  const api = useApi();
  return useQuery({
    queryKey: ['platform', 'messaging-defaults', 'whatsapp'],
    queryFn: () => api.get<{ data: DefaultWhatsAppNumber | null }>('/api/platform/messaging-defaults/whatsapp').then((r) => r.data),
  });
}

/** Rentflow's default Africa's Talking account (null when not set up). */
export function useDefaultSms() {
  const api = useApi();
  return useQuery({
    queryKey: ['platform', 'messaging-defaults', 'sms'],
    queryFn: () => api.get<{ data: DefaultSmsAccount | null }>('/api/platform/messaging-defaults/sms').then((r) => r.data),
  });
}

/** Same fields as a landlord's own number; leave the token / secret out to keep the stored ones. */
export const useSaveDefaultWhatsApp = () =>
  usePlatformWrite((api, body: SaveWhatsAppBody) => api.put('/api/platform/messaging-defaults/whatsapp', body));

export const useSaveDefaultSms = () => usePlatformWrite((api, body: SaveSmsBody) => api.put('/api/platform/messaging-defaults/sms', body));

/** Turn Rentflow's default WhatsApp number / SMS account off (landlords without their own stop sending). */
export const useTurnOffDefault = () =>
  usePlatformWrite((api, channel: 'whatsapp' | 'sms') => api.delete(`/api/platform/messaging-defaults/${channel}`));

/** Turn WhatsApp / SMS off (or back on) for one landlord; while off they can't turn it on themselves. */
export const useSetAccountMessaging = () =>
  usePlatformWrite((api, { accountId, channel, enabled }: { accountId: number; channel: 'whatsapp' | 'sms'; enabled: boolean }) =>
    api.patch(`/api/platform/accounts/${accountId}/messaging`, { channel, enabled }),
  );

/** Messages sent, WhatsApp cost and SMS cost per landlord; month "2026-11". */
export function useMessageUsage(month: string) {
  const api = useApi();
  return useQuery({
    queryKey: ['platform', 'message-usage', month],
    queryFn: () => api.get<{ data: MessageUsage }>(`/api/platform/message-usage${query({ month })}`).then((r) => r.data),
    placeholderData: keepPreviousData,
  });
}

export function useWhatsAppPrices() {
  const api = useApi();
  return useQuery({
    queryKey: ['platform', 'whatsapp-prices'],
    queryFn: () => api.get<{ data: WhatsAppPrice[] }>('/api/platform/whatsapp-prices').then((r) => r.data),
  });
}

export const useSaveWhatsAppPrice = () =>
  usePlatformWrite((api, body: { category: string; price: string; effective_from: string }) =>
    api.put('/api/platform/whatsapp-prices', body),
  );

/* ---------- Built-in roles ---------- */

export function useRoleTemplates() {
  const api = useApi();
  return useQuery({
    queryKey: ['platform', 'role-templates'],
    queryFn: () => api.get<{ data: Role[] }>('/api/platform/role-templates').then((r) => r.data),
  });
}

export const useSaveRoleTemplate = () =>
  usePlatformWrite((api, { id, permissions }: { id: number; permissions: string[] }) =>
    api.put(`/api/platform/role-templates/${id}`, { permissions }),
  );

/* ---------- Platform admins ---------- */

export function usePlatformAdmins() {
  const api = useApi();
  return useQuery({
    queryKey: ['platform', 'admins'],
    queryFn: () => api.get<{ data: PlatformAdmin[] }>('/api/platform/admins').then((r) => r.data),
  });
}

export const useInvitePlatformAdmin = () =>
  usePlatformWrite((api, body: { name: string; email: string }) => api.post('/api/platform/admins', body));

export const usePlatformAdminStatus = () =>
  usePlatformWrite((api, { id, status }: { id: number; status: 'active' | 'suspended' }) =>
    api.patch(`/api/platform/admins/${id}/status`, { status }),
  );

export const useResendPlatformAdminInvite = () => usePlatformWrite((api, id: number) => api.post(`/api/platform/admins/${id}/invitation`));

export const useRemovePlatformAdmin = () => usePlatformWrite((api, id: number) => api.delete(`/api/platform/admins/${id}`));

/* ---------- Activity log ---------- */

export function useAuditLog(filters: { account_id?: number; action?: string; q?: string; from?: string; to?: string; page?: number } = {}) {
  const api = useApi();
  return useQuery({
    queryKey: ['platform', 'audit', filters],
    queryFn: () => api.get<Paginated<AuditEntry>>(`/api/platform/audit-log${query(filters)}`),
    placeholderData: keepPreviousData,
  });
}

export function useAuditActions() {
  const api = useApi();
  return useQuery({
    queryKey: ['platform', 'audit-actions'],
    queryFn: () => api.get<{ data: Array<{ action: string; label: string }> }>('/api/platform/audit-log/actions').then((r) => r.data),
  });
}
