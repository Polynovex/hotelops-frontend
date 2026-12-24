import { api } from './api';
import { authService } from './api';
import { useAuthStore } from '../store/authStore';
import { desktopBridge } from './desktopBridge';

/**
 * Multi-property: an organization (the group) above its properties.
 *
 * The server decides which properties a person may reach and re-checks on
 * every request; nothing here grants access. Switching property re-issues the
 * session for the chosen property, so every screen afterwards is scoped to it.
 */

export type AccessVia = 'HOME' | 'OWNER' | 'REGIONAL' | 'MEMBER';

export interface MyProperty {
  hotelId: string;
  name: string;
  role: string;
  via: AccessVia;
}

export interface MyProperties {
  activeHotelId: string;
  homeHotelId: string;
  organization: { id: string; name: string; role: 'OWNER' | 'REGIONAL_MANAGER' | null } | null;
  groupAccess: boolean;
  groupPropertyIds: string[];
  properties: MyProperty[];
}

const DEVICE_PROPERTY_KEY = 'hox-device-property';

export const organizationService = {
  myProperties: async (): Promise<MyProperties> => (await api.get('/auth/properties')).data,

  /**
   * Re-issues the session at another property and reloads the app there.
   * A full reload clears every cached list, so nothing from the previous
   * property can linger on screen.
   */
  switchTo: async (hotelId: string, options: { reload?: boolean } = {}) => {
    /*
     * Offline changes replay with the session they are sent under. Send them
     * now, while this property's session is still the active one; if any
     * cannot be sent, stay here rather than replay them at another property.
     */
    if (desktopBridge) {
      const result = await desktopBridge.syncNow().catch(() => null);
      const pending = result?.pending ?? (await desktopBridge.pendingCount().catch(() => 0));
      if (pending > 0) {
        throw new Error(`${pending} offline change${pending === 1 ? ' is' : 's are'} still waiting to sync. Reconnect and let them finish before switching property.`);
      }
    }
    const { refreshToken } = useAuthStore.getState();
    const realRefresh = refreshToken && !refreshToken.startsWith('remember-') ? refreshToken : undefined;
    const { data } = await api.post('/auth/switch-property', { hotelId, ...(realRefresh ? { refreshToken: realRefresh } : {}) });
    const store = useAuthStore.getState();
    // Keep the "remember me" choice: only hold a refresh token if one was held before.
    const nextRefresh = refreshToken ? data.refreshToken ?? refreshToken : null;
    store.setAuth({ ...(store.user as any), ...data.user, hotelId }, data.accessToken, nextRefresh);
    try {
      const me = await authService.getMe();
      useAuthStore.getState().setUser(me as any);
    } catch {
      /* the next page load fetches it again */
    }
    if (options.reload !== false) {
      const role = String(data.user?.role || '').toUpperCase();
      window.location.assign(role === 'BUSINESS_ADMIN' || role === 'MANAGER' ? '/business/dashboard' : '/shift');
    }
  },

  /** This device's branch: after sign-in it opens there when the person has access. */
  deviceProperty: (): string | null => {
    try {
      return localStorage.getItem(DEVICE_PROPERTY_KEY);
    } catch {
      return null;
    }
  },
  setDeviceProperty: (hotelId: string | null) => {
    try {
      if (hotelId) localStorage.setItem(DEVICE_PROPERTY_KEY, hotelId);
      else localStorage.removeItem(DEVICE_PROPERTY_KEY);
    } catch {
      /* private mode */
    }
  },

  // ── Organization management ────────────────────────────────────────────
  getOrganization: async () => (await api.get('/organization')).data,
  rename: async (name: string) => (await api.put('/organization', { name })).data,
  subscription: async () => (await api.get('/organization/subscription')).data,
  people: async () => (await api.get('/organization/people')).data,
  setOrganizationMember: async (body: { userId: string; role: 'OWNER' | 'REGIONAL_MANAGER'; propertyIds: string[] }) =>
    (await api.put('/organization/members', body)).data,
  removeOrganizationMember: async (userId: string) => (await api.delete(`/organization/members/${userId}`)).data,
  setDefaults: async (body: { fromHotelId: string; sections: string[] }) => (await api.put('/organization/defaults', body)).data,
  createProperty: async (body: {
    name: string;
    email: string;
    phone: string;
    address: string;
    copyFromHotelId?: string;
    copy?: { roomTypes?: boolean; ratePlans?: boolean; menu?: boolean; chartOfAccounts?: boolean };
    inherit?: string[];
  }) => (await api.post('/organization/properties', body)).data,
  updateProperty: async (id: string, body: { name?: string; phone?: string; address?: string; inherit?: string[] }) =>
    (await api.put(`/organization/properties/${id}`, body)).data,
  archiveProperty: async (id: string) => (await api.delete(`/organization/properties/${id}`)).data,
  propertyMembers: async (id: string) => (await api.get(`/organization/properties/${id}/members`)).data,
  addPropertyMember: async (
    id: string,
    body: { userId?: string; email?: string; firstName?: string; lastName?: string; role: string }
  ) => (await api.post(`/organization/properties/${id}/members`, body)).data,
  removePropertyMember: async (id: string, userId: string) =>
    (await api.delete(`/organization/properties/${id}/members/${userId}`)).data,

  // ── Group views and cross-property operations ──────────────────────────
  dashboard: async (params: { from: string; to: string; properties?: string[] }) =>
    (await api.get('/group/dashboard', { params: { from: params.from, to: params.to, properties: params.properties?.join(',') || undefined } })).data,
  finance: async (params: { from: string; to: string; properties?: string[] }) =>
    (await api.get('/group/finance', { params: { from: params.from, to: params.to, properties: params.properties?.join(',') || undefined } })).data,
  generatePayroll: async (body: { periodStart: string; periodEnd: string; properties?: string[] }) =>
    (await api.post('/group/payroll/generate', body)).data,
  payrollCostSplit: async (params: { from: string; to: string; properties?: string[] }) =>
    (await api.get('/group/payroll/cost-split', { params: { from: params.from, to: params.to, properties: params.properties?.join(',') || undefined } })).data,
  transferStock: async (body: { fromHotelId: string; toHotelId: string; itemId: string; quantity: number; notes?: string }) =>
    (await api.post('/group/inventory/transfer', body)).data,
  searchGuests: async (q: string) => (await api.get('/group/guests', { params: { q } })).data,
  copyGuest: async (id: string) => (await api.post(`/group/guests/${id}/copy`, {})).data
};
