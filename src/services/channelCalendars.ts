import { api } from './api';
import { useAuthStore } from '../store/authStore';

/**
 * Channel integrations (two-way iCal) API client. The server enforces hotel
 * isolation and permissions; these helpers only shape requests. A calendar's
 * export address is shown only to people who may manage links, and the
 * channel address it imports from is never sent back at all — only its host.
 */

export type CalendarSource = 'AIRBNB' | 'BOOKING_COM' | 'VRBO' | 'EXPEDIA' | 'OTHER';

export type ConflictKind =
  | 'BLOCK_OVERLAPS_BOOKING'
  | 'BLOCK_OVERLAPS_BLOCK'
  | 'RESERVATION_OVERBOOKED'
  | 'RESERVATION_UNMAPPED';

export interface ChannelRoom {
  id: string;
  roomNumber: string;
  roomType: string;
  roomTypeName: string | null;
  status: string;
}

export interface ChannelCalendar {
  id: string;
  roomId: string;
  room: { id: string; roomNumber: string; roomType: string };
  source: CalendarSource;
  sourceName: string;
  label: string | null;
  /** Null for people who may look but not manage links. */
  exportUrl: string | null;
  importConfigured: boolean;
  importHost: string | null;
  isActive: boolean;
  lastImportAt: string | null;
  lastImportOkAt: string | null;
  lastImportError: string | null;
  importFailures: number;
  importedEvents: number;
  lastExportAt: string | null;
  activeBlocks: number;
}

export interface ChannelConflict {
  id: string;
  kind: ConflictKind;
  roomId: string | null;
  blockId: string | null;
  bookingId: string | null;
  otherBlockId: string | null;
  message: string;
  detectedAt: string;
}

export interface ChannelOverview {
  importEveryMinutes: number;
  sources: Array<{ code: CalendarSource; name: string }>;
  rooms: ChannelRoom[];
  unmatchedRoomTypes: string[];
  calendars: ChannelCalendar[];
  conflicts: ChannelConflict[];
}

export interface ChannelBlock {
  id: string;
  calendarId: string;
  roomId: string;
  roomNumber: string;
  source: CalendarSource;
  sourceName: string;
  /** First night, YYYY-MM-DD. */
  startDate: string;
  /** Departure day (not a night), YYYY-MM-DD. */
  endDate: string;
  summary: string | null;
  status: 'ACTIVE' | 'REMOVED';
  matchesExisting: boolean;
  dismissedAt: string | null;
  dismissReason: string | null;
  convertedBookingNumber: string | null;
  holdsRoom: boolean;
}

export interface ImportResult {
  ok: boolean;
  added: number;
  changed: number;
  removed: number;
  conflicts: number;
  skipped: number;
  error?: string;
}

export const channelCalendars = {
  overview: () => api.get<ChannelOverview>('/channel-calendars/overview').then((r) => r.data),
  blocks: (params: { roomId?: string; scope?: 'current' | 'all' } = {}) =>
    api.get<ChannelBlock[]>('/channel-calendars/blocks', { params }).then((r) => r.data),
  create: (body: {
    roomId: string;
    source: CalendarSource;
    label?: string | null;
    importUrl?: string | null;
  }) =>
    api
      .post<{ calendar: ChannelCalendar; import: ImportResult | null }>('/channel-calendars', body)
      .then((r) => r.data),
  update: (
    id: string,
    body: { label?: string | null; importUrl?: string | null; isActive?: boolean }
  ) =>
    api
      .patch<{ calendar: ChannelCalendar; import: ImportResult | null }>(
        `/channel-calendars/${id}`,
        body
      )
      .then((r) => r.data),
  remove: (id: string) => api.delete(`/channel-calendars/${id}`).then((r) => r.data),
  rotate: (id: string) =>
    api.post<{ calendar: ChannelCalendar }>(`/channel-calendars/${id}/rotate`).then((r) => r.data),
  sync: (id: string) => api.post<ImportResult>(`/channel-calendars/${id}/sync`).then((r) => r.data),
  syncAll: () =>
    api
      .post<{
        calendars: number;
        ok: number;
        failed: number;
        conflicts: number;
        notReached: number;
      }>('/channel-calendars/sync')
      .then((r) => r.data),
  release: (id: string, reason?: string | null) =>
    api
      .post(`/channel-calendars/blocks/${id}/release`, { reason: reason || null })
      .then((r) => r.data),
  restore: (id: string) => api.post(`/channel-calendars/blocks/${id}/restore`).then((r) => r.data),
  convert: (
    id: string,
    body: {
      guest: { firstName: string; lastName: string; phone?: string | null; email?: string | null };
      totalAmount?: number | null;
      adults?: number | null;
    }
  ) =>
    api
      .post<{ bookingId: string; bookingNumber: string }>(
        `/channel-calendars/blocks/${id}/convert`,
        body
      )
      .then((r) => r.data),
  resolve: (id: string, reason?: string | null) =>
    api
      .post(`/channel-calendars/conflicts/${id}/resolve`, { reason: reason || null })
      .then((r) => r.data)
};

/** What the signed-in user may do here. The server checks again on every request. */
export const useChannelPermissions = () => {
  const user = useAuthStore((state) => state.user);
  const list = user?.permissions ?? [];
  const can = (code: string) =>
    user?.role === 'BUSINESS_ADMIN' || list.includes('*') || list.includes(code);
  return {
    view: can('VIEW_CHANNELS') || can('MANAGE_CHANNELS'),
    manage: can('MANAGE_CHANNELS'),
    book: can('MANAGE_CHANNELS') || can('CHECK_IN') || can('MODIFY_RESERVATION')
  };
};

/** Where to look on each channel. Menu names change; the guide says to confirm in the extranet. */
export const SOURCE_HELP: Record<CalendarSource, string> = {
  AIRBNB:
    "Airbnb: in the listing's calendar availability settings, look for calendar sync (export and import a calendar).",
  BOOKING_COM:
    'Booking.com: look for calendar sync under Rates & Availability. It is offered mainly for homes and apartments; many hotel listings do not have it.',
  VRBO: "Vrbo: look for import and export calendar in the listing's calendar.",
  EXPEDIA:
    'Expedia hotel listings do not offer iCal. Only vacation rentals (through Vrbo) can use it.',
  OTHER: 'Any channel that gives an iCal (.ics) address and can read one.'
};
