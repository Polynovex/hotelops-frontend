import { api } from './api';
import { useAuthStore } from '../store/authStore';

/**
 * Smart Access Management API client. The server enforces the plan
 * (Professional and Enterprise), permissions and hotel isolation; these
 * helpers only shape requests. Provider secrets are write-only: the settings
 * response says whether one is saved, never what it is.
 */

export type Connectivity = 'ONLINE' | 'OFFLINE' | 'UNKNOWN';
export type CredentialStatus = 'PENDING' | 'PROCESSING' | 'ACTIVE' | 'FAILED' | 'REVOCATION_PENDING' | 'REVOKED' | 'EXPIRED';
export type CredentialType = 'PIN' | 'RFID_CARD' | 'BLUETOOTH_EKEY' | 'MOBILE_KEY';

export interface Capabilities {
  credentialTypes: CredentialType[];
  remoteRevoke: 'ALWAYS' | 'GATEWAY_ONLY' | 'NONE';
  offlinePin: boolean;
  events: boolean;
  statusCheck: boolean;
  deviceDiscovery: boolean;
  timeOfDayRestrictions: boolean;
  /** The lock stops honouring a key at its end time by itself. */
  keysExpireOnTheirOwn: boolean;
  /** Key types made on a front-desk encoder (cards). */
  encoderCredentialTypes: CredentialType[];
  encoderDiscovery: boolean;
  /** Keys are set by staff and only recorded (manual locks). */
  staffRecorded: boolean;
  notes: string[];
}

export interface ProviderDescriptor {
  code: string;
  name: string;
  manufacturer: string;
  operational: boolean;
  status: string;
  docsUrl?: string;
  requirements: string[];
  credentialFields: Array<{ key: string; label: string; secret: boolean; required: boolean; help?: string }>;
  endpointConfigurable: boolean;
  defaultEndpoint?: string;
  capabilities: Capabilities;
}

export interface SmartAccessSettings {
  provider: string;
  enabled: boolean;
  endpoint: string | null;
  autoActivate: boolean;
  autoRevoke: boolean;
  defaultCredentialType: CredentialType;
  activationLeadMinutes: number;
  checkoutGraceMinutes: number;
  maxStaffGrantHours: number;
  staffRoles: string[];
  notifyOnActivation: boolean;
  notifyOnFailure: boolean;
  notifyOnDeviceOffline: boolean;
  lastDeviceSyncAt: string | null;
  lastEventSyncAt: string | null;
  lastError: string | null;
  credentials: Record<string, { saved: boolean } | { value: string }>;
}

export interface SmartLock {
  id: string;
  provider: string;
  providerName: string;
  externalId: string;
  name: string;
  manufacturer: string | null;
  model: string | null;
  macAddress: string | null;
  room: { id: string; roomNumber: string; name: string | null } | null;
  areaName: string | null;
  gateway: { id: string; name: string; connectivity: Connectivity } | null;
  hasGateway: boolean;
  connectivity: Connectivity;
  batteryLevel: number | null;
  statusCheckedAt: string | null;
  capabilities: Capabilities | null;
  keysExpireOnTheirOwn: boolean | null;
  isActive: boolean;
  lastError: string | null;
  liveCredentials: number;
}

export interface Connection {
  provider: string;
  providerName: string;
  operational: boolean;
  enabled: boolean;
  endpoint: string | null;
  credentials: Record<string, { saved: boolean } | { value: string }>;
  lastDeviceSyncAt: string | null;
  lastEventSyncAt: string | null;
  lastError: string | null;
  isDefault?: boolean;
  activeLocks?: number;
  missing?: string[];
}

export interface Encoder {
  id: string;
  provider: string;
  providerName: string;
  externalId: string;
  name: string;
  location: string | null;
  isActive: boolean;
}

export interface Bridge {
  id: string;
  name: string;
  tokenHint: string;
  lastSeenAt: string | null;
  version: string | null;
  online: boolean;
  linkStatus: 'UP' | 'DOWN' | 'UNKNOWN';
  linkDetail: { peer?: string | null; vendor?: string | null; keyRecords?: string | null } | null;
  revokedAt: string | null;
  createdAt: string;
  /** Only in the response that creates it. */
  token?: string;
}

export interface Credential {
  id: string;
  kind: 'GUEST' | 'STAFF';
  status: CredentialStatus;
  credentialType: CredentialType;
  credentialTypeLabel: string;
  validFrom: string;
  validUntil: string;
  holderName: string | null;
  bookingId: string | null;
  externalRef: string | null;
  hasSecret: boolean;
  attempts: number;
  nextAttemptAt: string | null;
  lastError: string | null;
  requiresOnsiteAction: boolean;
  /** Waiting for the front desk: RECORD (manual lock) or ENCODE (make a card). */
  awaitingAction: 'RECORD' | 'ENCODE' | null;
  /** A card being made, or a removal handed to the lock system. */
  pendingOperation: 'ENCODE_NEW' | 'ENCODE_DUPLICATE' | 'REVOKE' | null;
  pendingOperationAt: string | null;
  cardCount: number;
  needsNewCard: boolean;
  encoderId: string | null;
  madeOnEncoder: boolean;
  activatedAt: string | null;
  revokedAt: string | null;
  revokeReason: string | null;
  createdAt: string;
  lock: { id: string; name: string; provider: string; connectivity: Connectivity; hasGateway: boolean; room: { id: string; roomNumber: string } | null; areaName: string | null };
  booking?: { id: string; bookingNumber: string; status: string; checkIn: string; checkOut: string } | null;
}

export interface StaffGrant {
  id: string;
  userId: string;
  purpose: string | null;
  credentialType: CredentialType;
  validFrom: string;
  validUntil: string;
  status: CredentialStatus;
  revokedAt: string | null;
  createdAt: string;
  user: { id: string; firstName: string; lastName: string; role: string };
  credentials: Credential[];
}

export interface AccessEvent {
  id: string;
  source: 'LOCK' | 'ADMIN';
  eventType: string;
  outcome: 'SUCCESS' | 'FAILURE' | 'UNKNOWN';
  occurredAt: string;
  provider: string | null;
  actorName: string | null;
  lock: { id: string; name: string; externalId: string; room: { roomNumber: string } | null } | null;
  credential: { id: string; holderName: string | null; kind: string; externalRef: string | null; credentialType: string } | null;
  booking: { id: string; bookingNumber: string } | null;
}

export interface Overview {
  configured: boolean;
  enabled: boolean;
  provider: { code: string; name: string; operational: boolean } | null;
  locks: { total: number; online: number; offline: number; unverified: number };
  credentials: { active: number; expired: number; pending: number; failed: number; revocationPending: number; revoked: number };
  lastDeviceSyncAt: string | null;
  lastEventSyncAt: string | null;
  lastError: string | null;
  policy: { defaultCredentialType: CredentialType; maxStaffGrantHours: number; staffRoles: string[] } | null;
  connections?: Array<{ provider: string; name: string; operational: boolean; enabled: boolean; lastError: string | null; isDefault: boolean }>;
  bridges?: Array<{ id: string; name: string; online: boolean; linkStatus: 'UP' | 'DOWN' | 'UNKNOWN'; lastSeenAt: string | null }>;
  recentActivity: Array<{ id: string; source: 'LOCK' | 'ADMIN'; eventType: string; outcome: string; occurredAt: string; lock: { id: string; name: string; roomNumber: string | null } | null; actorName: string | null }>;
  attention: Array<{ id: string; name: string; roomNumber: string | null; connectivity: Connectivity; batteryLevel: number | null; lastError: string | null; statusCheckedAt: string | null }>;
}

const data = <T>(promise: Promise<{ data: T }>) => promise.then((r) => r.data);

export const smartAccessApi = {
  overview: () => data<Overview>(api.get('/smart-access/overview')),
  providers: () => data<ProviderDescriptor[]>(api.get('/smart-access/providers')),
  settings: () => data<SmartAccessSettings | null>(api.get('/smart-access/settings')),
  saveSettings: (body: Record<string, unknown>) => data<SmartAccessSettings>(api.put('/smart-access/settings', body)),
  testConnection: () => data<{ ok: boolean; message: string }>(api.post('/smart-access/settings/test')),
  locks: () => data<SmartLock[]>(api.get('/smart-access/locks')),
  discover: (provider?: string) => data<{ provider: string; devices: Array<{ externalId: string; name: string; manufacturer?: string; model?: string; macAddress?: string; hasGateway?: boolean; batteryLevel?: number | null; credentialTypes?: CredentialType[]; registeredAs: { id: string; name: string } | null }> }>(api.get('/smart-access/locks/discover', { params: provider ? { provider } : {} })),
  connections: () => data<Connection[]>(api.get('/smart-access/connections')),
  saveConnection: (provider: string, body: Record<string, unknown>) => data<Connection>(api.put(`/smart-access/connections/${provider}`, body)),
  testProvider: (provider: string) => data<{ ok: boolean; message: string }>(api.post(`/smart-access/connections/${provider}/test`)),
  deleteConnection: (provider: string) => data<{ deleted: boolean }>(api.delete(`/smart-access/connections/${provider}`)),
  encoders: () => data<Encoder[]>(api.get('/smart-access/encoders')),
  discoverEncoders: (provider?: string) => data<{ provider: string; encoders: Array<{ externalId: string; name: string; addedAs: { id: string; name: string } | null }> }>(api.get('/smart-access/encoders/discover', { params: provider ? { provider } : {} })),
  createEncoder: (body: Record<string, unknown>) => data<Encoder>(api.post('/smart-access/encoders', body)),
  updateEncoder: (id: string, body: Record<string, unknown>) => data<Encoder>(api.patch(`/smart-access/encoders/${id}`, body)),
  deleteEncoder: (id: string) => data<{ deleted: boolean }>(api.delete(`/smart-access/encoders/${id}`)),
  bridges: () => data<Bridge[]>(api.get('/smart-access/bridges')),
  addBridge: (name: string) => data<Bridge>(api.post('/smart-access/bridges', { name })),
  removeBridge: (id: string) => data<{ revoked: boolean }>(api.delete(`/smart-access/bridges/${id}`)),
  credential: (id: string) => data<Credential>(api.get(`/smart-access/credentials/${id}`)),
  encode: (id: string, body: { encoderId: string; duplicate?: boolean }) => data<Credential>(api.post(`/smart-access/credentials/${id}/encode`, body)),
  createLock: (body: Record<string, unknown>) => data<SmartLock>(api.post('/smart-access/locks', body)),
  updateLock: (id: string, body: Record<string, unknown>) => data<SmartLock>(api.patch(`/smart-access/locks/${id}`, body)),
  deleteLock: (id: string) => data<{ deleted: boolean }>(api.delete(`/smart-access/locks/${id}`)),
  testLock: (id: string) => data<SmartLock>(api.post(`/smart-access/locks/${id}/test`)),
  syncNow: () => data<{ checked?: number; events?: number; skipped?: boolean }>(api.post('/smart-access/sync')),
  gateways: () => data<Array<{ id: string; name: string; model: string | null; connectivity: Connectivity; statusCheckedAt: string | null; _count: { locks: number } }>>(api.get('/smart-access/gateways')),
  syncGateways: () => data<unknown>(api.post('/smart-access/gateways/sync')),
  guestAccess: (params: { status?: string; q?: string }) => data<Credential[]>(api.get('/smart-access/guest-access', { params })),
  bookingAccess: (bookingId: string) => data<{ booking: { id: string; status: string; roomId: string | null }; roomLock: { id: string; name: string; connectivity: Connectivity } | null; credentials: Credential[] }>(api.get(`/smart-access/bookings/${bookingId}`)),
  syncBooking: (bookingId: string) => data<{ issued: string[]; revoked: string[] }>(api.post(`/smart-access/bookings/${bookingId}/sync`)),
  reveal: (id: string) => data<{ secret: string }>(api.post(`/smart-access/credentials/${id}/reveal`)),
  retry: (id: string) => data<Credential>(api.post(`/smart-access/credentials/${id}/retry`)),
  revoke: (id: string, reason?: string) => data<Credential>(api.post(`/smart-access/credentials/${id}/revoke`, { reason })),
  confirmRemoved: (id: string) => data<Credential>(api.post(`/smart-access/credentials/${id}/confirm-removed`)),
  recordKey: (id: string, secret: string) => data<Credential>(api.post(`/smart-access/credentials/${id}/record`, { secret })),
  staffAccess: () => data<StaffGrant[]>(api.get('/smart-access/staff-access')),
  staffCandidates: () => data<Array<{ id: string; firstName: string; lastName: string; role: string }>>(api.get('/smart-access/staff-candidates')),
  grantStaff: (body: Record<string, unknown>) => data<StaffGrant>(api.post('/smart-access/staff-access', body)),
  revokeStaff: (id: string) => data<{ revoked: boolean }>(api.post(`/smart-access/staff-access/${id}/revoke`)),
  events: (params: Record<string, string | number | undefined>) => data<{ total: number; page: number; pageSize: number; items: AccessEvent[] }>(api.get('/smart-access/events', { params })),
  exportEvents: (params: Record<string, string | undefined>) => api.get('/smart-access/events/export', { params, responseType: 'blob' }).then((r) => r.data as Blob)
};

/** The server's message for a failed request, in plain words. */
export const errorText = (error: unknown, fallback = 'Something went wrong. Please try again.') => {
  const response = (error as { response?: { data?: { message?: string; error?: string } } })?.response?.data;
  return response?.message || (typeof response?.error === 'string' && response.error.length > 3 && !/^[A-Z_]+$/.test(response.error) ? response.error : '') || fallback;
};

/** Smart access permissions for the signed-in user (the owner has them all). */
export const useSmartAccessPermissions = () => {
  const user = useAuthStore((state) => state.user);
  const list = user?.permissions ?? [];
  const can = (code: string) => user?.role === 'BUSINESS_ADMIN' || list.includes('*') || list.includes(code);
  return {
    view: can('SMART_ACCESS_VIEW') || can('SMART_ACCESS_MANAGE'),
    guest: can('SMART_ACCESS_GUEST'),
    staff: can('SMART_ACCESS_STAFF'),
    manage: can('SMART_ACCESS_MANAGE')
  };
};
