import { api } from './api';

/** HotelOpX sales: prospects, exact prices and quotes. The server computes every price. */

export type SalesStatus = 'LEAD' | 'DEMO_DONE' | 'QUOTE_SENT' | 'WON' | 'LOST';

export const SALES_STATUSES: Array<{ value: SalesStatus; label: string; color: 'default' | 'info' | 'warning' | 'success' | 'error' }> = [
  { value: 'LEAD', label: 'Lead', color: 'default' },
  { value: 'DEMO_DONE', label: 'Demo done', color: 'info' },
  { value: 'QUOTE_SENT', label: 'Quote sent', color: 'warning' },
  { value: 'WON', label: 'Won', color: 'success' },
  { value: 'LOST', label: 'Lost', color: 'error' }
];

export interface PricingProfile {
  rooms: number[];
  rateBand: string;
  hotelClass: string;
  propertyValueBand: string;
  staff?: number;
  logins?: number;
  outlets: number;
  modules: string[];
  currentSystem: string;
  location: string;
  integrations: string[];
  billingCycle: 'MONTHLY' | 'ANNUAL';
}

export interface PriceResult {
  tier: { code: string; name: string };
  monthly: number;
  annual: number;
  periodPrice: number;
  billingCycle: 'MONTHLY' | 'ANNUAL';
  annualSaving: number;
  breakdown: Array<{ code: string; label: string; amount: number; detail?: string }>;
  multipliers: { propertyValue: number; currentSystem: number; location: number };
  subtotal: number;
  needsReview: boolean;
  reviewReasons: string[];
}

export interface Option {
  value: string;
  label: string;
}

export interface PricingOptions {
  rateBands: Option[];
  hotelClasses: Option[];
  propertyValueBands: Option[];
  currentSystems: Option[];
  locations: Option[];
  modules: Option[];
  integrations: Option[];
  tiers: Array<{ code: string; name: string; from: number; maxRooms: number | null }>;
}

export interface FormLink {
  id: string;
  code: string;
  label: string;
  path: string;
  ownerId: string | null;
  owner?: { id: string; name: string } | null;
  partnerName: string | null;
  partnerEmail: string | null;
  isActive: boolean;
  submissions: number;
  lastUsedAt: string | null;
  createdAt: string;
}

const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:3000/api').replace(/\/$/, '');

export const salesService = {
  options: async (): Promise<PricingOptions> => (await api.get('/sales/options')).data,
  price: async (profile: PricingProfile): Promise<PriceResult> => (await api.post('/sales/price', profile)).data,
  list: async (params: { status?: string; q?: string } = {}) => (await api.get('/sales/profiles', { params })).data,
  get: async (id: string) => (await api.get(`/sales/profiles/${id}`)).data,
  create: async (body: Record<string, unknown>) => (await api.post('/sales/profiles', body)).data,
  update: async (id: string, body: Record<string, unknown>) => (await api.put(`/sales/profiles/${id}`, body)).data,
  remove: async (id: string) => (await api.delete(`/sales/profiles/${id}`)).data,
  createQuote: async (id: string, body: { validityDays?: number; billingCycle?: 'MONTHLY' | 'ANNUAL' }) =>
    (await api.post(`/sales/profiles/${id}/quote`, body)).data,
  quotePdf: async (id: string): Promise<Blob> => (await api.get(`/sales/profiles/${id}/quote.pdf`, { responseType: 'blob' })).data,
  /** The public link to a shared quote (no sign-in needed; expires with the quote). */
  shareUrl: (sharePath: string | null | undefined) => (sharePath ? `${API_BASE}${sharePath}` : null),

  // Shareable profiling-form links (/f/<code>)
  formLinks: async (): Promise<{ links: FormLink[] }> => (await api.get('/sales/form-links')).data,
  createFormLink: async (body: { label: string; ownerId?: string | null; partnerName?: string; partnerEmail?: string }): Promise<FormLink> =>
    (await api.post('/sales/form-links', body)).data,
  updateFormLink: async (id: string, body: { label?: string; isActive?: boolean }): Promise<FormLink> => (await api.put(`/sales/form-links/${id}`, body)).data,
  regenerateFormLink: async (id: string): Promise<FormLink> => (await api.post(`/sales/form-links/${id}/regenerate`)).data,
  /** The full address to share: this app's own origin plus the link's path. */
  formLinkUrl: (path: string) => `${/^https?:/.test(window.location.origin) ? window.location.origin : 'https://app.hotelopx.com'}${path}`,

  // Super admin
  config: async () => (await api.get('/admin/pricing/config')).data,
  saveConfig: async (override: unknown) => (await api.put('/admin/pricing/config', { override })).data,
  team: async () => (await api.get('/admin/sales/team')).data,
  addTeamMember: async (body: { firstName: string; lastName: string; email: string }) => (await api.post('/admin/sales/team', body)).data,
  setTeamMemberActive: async (id: string, isActive: boolean) => (await api.put(`/admin/sales/team/${id}`, { isActive })).data
};

export const naira = (n: number | null | undefined) => `₦${Math.round(Number(n) || 0).toLocaleString('en-NG')}`;
