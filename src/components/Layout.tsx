import PropertySwitcher, { useMyProperties } from './PropertySwitcher';
import ShiftCountdown from './auth/ShiftCountdown';
import { forgetOfflineUnlock } from '../services/offlineUnlock';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  AppBar,
  Avatar,
  Box,
  Button,
  Collapse,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Drawer,
  IconButton,
  InputAdornment,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Stack,
  TextField,
  Toolbar,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import {
  Menu as MenuIcon,
  Close as CloseIcon,
  Dashboard as DashboardIcon,
  People as PeopleIcon,
  Hotel as HotelIcon,
  RestaurantMenu as MenuBookIcon,
  CalendarToday as CalendarIcon,
  Receipt as ReceiptIcon,
  Article as ArticleIcon,
  Assessment as AssessmentIcon,
  Settings,
  MeetingRoom as RoomIcon,
  CleaningServices as CleaningIcon,
  PointOfSale as PosIcon,
  BusinessCenter as BusinessIcon,
  PersonAdd as UserIcon,
  History as AuditIcon,
  Block as BlockIcon,
  SupportAgent as SupportIcon,
  Terminal as LogsIcon,
  History as HistoryIcon,
  FactCheck as KdsIcon,
  Logout as LogoutIcon,
  WorkspacePremium,
  NightShelterRounded,
  AccountBalanceWalletRounded,
  RestaurantRounded,
  StarRounded,
  VpnKeyRounded,
  SyncAltRounded,
  AutoAwesomeRounded,
  TrendingUpRounded,
  PersonOutlineRounded,
  BadgeRounded,
  ExpandMoreRounded,
  ChevronRightRounded,
  LockOutlined,
  Visibility,
  VisibilityOff
} from '@mui/icons-material';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { assetUrl } from '../utils/assetUrl';
import { useAuthStore } from '../store/authStore';
import { useColorMode } from '../theme/colorMode';
import { DemoModeBanner } from './DemoModeBanner';
import DesktopUpdateBanner from './DesktopUpdateBanner';
import { usePermissionStore } from '../store/permissionStore';
import { featureForPath, usePlanStore } from '../store/planStore';
import PoweredBy from './branding/PoweredBy';
import { getApiErrorMessage } from '../utils/apiError';
import { AlertSoundToggle } from './AlertSoundToggle';
import { NotificationCenter } from './NotificationCenter';
import TopbarSearch from './TopbarSearch';
import { designTokens } from '../theme/theme';
import {
  AccountBalanceWalletOutlined,
  ArticleOutlined,
  AssignmentOutlined,
  BlockOutlined,
  BusinessOutlined,
  FormatQuoteOutlined,
  HistoryOutlined,
  InsightsOutlined,
  Inventory2Outlined,
  QueryStatsOutlined,
  ReceiptLongOutlined,
  SellOutlined,
  SupportAgentOutlined,
  TerminalOutlined,
  CalendarTodayOutlined,
  DarkModeOutlined,
  GridViewOutlined,
  KingBedOutlined,
  VpnKeyOutlined,
  LightModeOutlined,
  NightsStayOutlined,
  PeopleOutline,
  RestaurantOutlined,
  StarOutline,
  TuneOutlined,
  ViewSidebarOutlined,
  WorkOutline,
  WorkspacePremiumOutlined
} from '@mui/icons-material';

interface LayoutProps {
  children: React.ReactNode;
}

type NavRole =
  | 'SUPER_ADMIN'
  | 'BUSINESS_ADMIN'
  | 'RECEPTION'
  | 'POS_STAFF'
  | 'HOUSEKEEPING'
  | 'ACCOUNTANT'
  | 'MANAGER'
  | 'HR'
  | 'SUPPORT_STAFF'
  | 'SALES';

/** A navigable destination. */
interface NavLink {
  label: string;
  icon: React.ElementType;
  path: string;
  module?: 'pms' | 'pos' | 'finance';
  /** Not in the plan: shown with a lock, and opens the upgrade notice. */
  locked?: boolean;
}

/**
 * A collapsible heading holding related destinations.
 *
 * The business admin menu had grown to 24 flat entries, several of which were
 * obviously related but sat apart from one another. Grouping keeps the list
 * scannable without hiding anything.
 */
interface NavGroup {
  label: string;
  icon: React.ElementType;
  children: NavLink[];
}

type NavItem = NavLink | NavGroup;

/** Sidebar group names, the same for every role. */
const POS_GROUP = 'Food & Beverages';
const FINANCE_GROUP = 'Finance & Intelligence';

const isGroup = (item: NavItem): item is NavGroup => 'children' in item;
const flatPaths = (items: NavItem[]) => items.flatMap((item) => (isGroup(item) ? item.children : [item])).map((link) => link.path);

/**
 * Standard sidebar, the same shape for every role except the super admin:
 *
 *   1. Dashboard — the role's own dashboard
 *   2. Staff Hub — shift, my tasks, my profile, notifications
 *   3. The modules the role may use, under labelled groups (Front Office,
 *      Rooms, POS, Finance, HR, Settings). There is no "Admin" heading: these
 *      are the role's work tools, and only some of them are administration.
 *
 * The owner (Business Admin) and the General Manager see the same modules;
 * the owner alone keeps billing and the subscription (ADMIN_ONLY_ACTIONS on
 * the server). HR managers sit on SUPPORT_STAFF and get their HR group from
 * their permissions (see hrChildren below).
 */
/**
 * `profile: false` leaves out My Profile (the employee self-service page): the
 * owner is not on the staff roster, so it would only say "No staff record
 * linked". Their account details are under the avatar menu.
 */
const staffHub = (options: { shift?: boolean; tasks?: string; profile?: boolean } = {}): NavGroup => ({
  label: 'Staff Hub',
  icon: PersonOutlineRounded,
  children: [
    ...(options.shift ? [{ label: 'Shift', icon: HistoryIcon, path: '/shift' }] : []),
    ...(options.tasks ? [{ label: 'My Tasks', icon: AssessmentIcon, path: options.tasks, module: 'pms' as const }] : []),
    ...(options.profile === false ? [] : [{ label: 'My Profile', icon: UserIcon, path: '/my-hr' }]),
    { label: 'Notifications', icon: AuditIcon, path: '/notifications' }
  ]
});

/** The modules the owner and the GM share. */
const managementGroups = (owner: boolean): NavItem[] => [
  {
    label: 'Front Office',
    icon: PeopleIcon,
    children: [
      { label: 'Reservations', icon: CalendarIcon, path: '/business/reservations', module: 'pms' },
      { label: 'Arrivals', icon: PeopleIcon, path: '/business/reservations/arrivals', module: 'pms' },
      { label: 'Departures', icon: PeopleIcon, path: '/business/reservations/departures', module: 'pms' },
      { label: 'In-House', icon: HotelIcon, path: '/business/reservations/in-house', module: 'pms' },
      { label: 'Guest Book', icon: PeopleIcon, path: '/business/guests', module: 'pms' },
      // Company and travel-agent records, plus merge and blacklist.
      { label: 'Profile Management', icon: PeopleIcon, path: '/business/profiles', module: 'pms' },
      { label: 'Guest Self-Registration', icon: PosIcon, path: '/business/guests/registration-links', module: 'pms' },
      { label: 'Guest Feedback', icon: StarRounded, path: '/business/feedback' },
      { label: 'Loyalty', icon: WorkspacePremium, path: '/business/loyalty' },
      // Owner only, as on the server.
      ...(owner ? [{ label: 'Birthday Wishes', icon: CalendarIcon, path: '/business/settings/birthdays' }] : []),
      { label: 'Room Promotions', icon: WorkspacePremium, path: '/business/promotions', module: 'pms' }
    ]
  },
  {
    label: 'Rooms',
    icon: HotelIcon,
    children: [
      // Room types are the templates; rooms are the inventory set up against them.
      { label: 'Room Types', icon: HotelIcon, path: '/business/room-types', module: 'pms' },
      { label: 'All Rooms', icon: RoomIcon, path: '/business/rooms', module: 'pms' },
      { label: 'Housekeeping', icon: CleaningIcon, path: '/business/housekeeping/manager', module: 'pms' },
      { label: 'Room Inspection', icon: CleaningIcon, path: '/housekeeping/inspection', module: 'pms' },
      { label: 'Minibar', icon: RestaurantRounded, path: '/business/minibar', module: 'pms' },
      { label: 'Check-out Approvals', icon: ReceiptIcon, path: '/business/checkout-approvals', module: 'pms' }
    ]
  },
  {
    label: POS_GROUP,
    icon: RestaurantRounded,
    children: [
      { label: 'Outlets', icon: PosIcon, path: '/business/pos/outlets', module: 'pos' },
      { label: 'Menu Configuration', icon: MenuBookIcon, path: '/business/menu', module: 'pos' },
      { label: 'Menu Engineering', icon: AssessmentIcon, path: '/business/pos/menu-engineering', module: 'pos' },
      { label: 'QR Ordering', icon: PosIcon, path: '/business/pos/qr-codes', module: 'pos' },
      { label: 'Table Management', icon: RoomIcon, path: '/business/pos/tables', module: 'pos' },
      { label: 'Kitchen Management', icon: KdsIcon, path: '/business/kitchen', module: 'pos' },
      { label: 'Sales', icon: TrendingUpRounded, path: '/business/pos/sales', module: 'pos' },
      { label: 'POS Payments', icon: PosIcon, path: '/business/pos/payments', module: 'pos' },
      { label: 'F&B Promotions', icon: WorkspacePremium, path: '/business/promotions?tab=FOOD_BEVERAGE', module: 'pos' }
    ]
  },
  {
    label: FINANCE_GROUP,
    icon: AssessmentIcon,
    children: [
      // Payments awaiting approval come first: they are the owner's and GM's queue.
      { label: 'Payments', icon: AccountBalanceWalletRounded, path: '/business/finance/payments' },
      // Daily records reach reports only once approved.
      // Owner only, as on the server.
      ...(owner ? [{ label: 'Approve Requests', icon: AuditIcon, path: '/business/finance/approvals' }] : []),
      { label: 'Daily Records', icon: CalendarIcon, path: '/business/finance/daily-records' },
      { label: 'Expenses', icon: AssessmentIcon, path: '/business/finance/expenses' },
      { label: 'Transaction History', icon: HistoryIcon, path: '/business/finance/transactions' },
      { label: 'Finance Reports', icon: AssessmentIcon, path: '/business/finance/reports' },
      { label: 'Revenue Reports', icon: AssessmentIcon, path: '/business/reports/revenue', module: 'finance' },
      { label: 'Profit & Loss', icon: AssessmentIcon, path: '/business/accounting/reports/profit-loss', module: 'finance' },
      { label: 'Ledger (Trial Balance)', icon: AssessmentIcon, path: '/business/accounting/reports/trial-balance', module: 'finance' },
      { label: 'Budgets', icon: AccountBalanceWalletRounded, path: '/business/finance/budgets' },
      { label: 'Suppliers & Creditors', icon: ReceiptIcon, path: '/business/finance/suppliers' },
      { label: 'Inventory', icon: ReceiptIcon, path: '/business/accounting/inventory', module: 'finance' },
      { label: 'Forecasting', icon: TrendingUpRounded, path: '/business/accounting/forecasting', module: 'finance' },
      { label: 'Anomalies (AI)', icon: AutoAwesomeRounded, path: '/business/anomalies' }
    ]
  },
  {
    label: 'HR',
    icon: BadgeRounded,
    children: [
      { label: 'HR Dashboard', icon: UserIcon, path: '/business/hr' },
      { label: 'Payroll', icon: ReceiptIcon, path: '/business/hr/payroll' },
      { label: 'Staff Rota', icon: CalendarIcon, path: '/business/hr/rota' },
      { label: 'Attendance Approvals', icon: CalendarIcon, path: '/business/hr/attendance' }
    ]
  },
  {
    label: 'Settings',
    icon: Settings,
    children: [
      // Owner only, as on the server.
      ...(owner ? [{ label: 'Business Settings', icon: Settings, path: '/business/settings' }] : []),
      // The real path, not /business/users (which redirects into Settings).
      { label: 'Staff', icon: UserIcon, path: '/business/settings/users' },
      { label: 'Roles & Permissions', icon: LockOutlined, path: '/business/permissions' },
      { label: 'Add-ons', icon: WorkspacePremium, path: '/business/add-ons' },
      { label: 'Audit Log', icon: AuditIcon, path: '/business/audit' },
      // Billing and the subscription stay with the owner.
      ...(owner ? [{ label: 'Subscription', icon: WorkspacePremium, path: '/business/subscription' }] : [])
    ]
  }
];

const navigationConfig: Record<NavRole, NavItem[]> = {
  SUPER_ADMIN: [
    { label: 'Dashboard', icon: DashboardIcon, path: '/super-admin/dashboard' },
    { label: 'Businesses', icon: BusinessIcon, path: '/super-admin/businesses' },
    { label: 'Subscriptions', icon: CalendarIcon, path: '/super-admin/subscriptions' },
    { label: 'Demo Requests', icon: PeopleIcon, path: '/super-admin/demo-requests' },
    { label: 'Add-ons', icon: WorkspacePremium, path: '/super-admin/add-ons' },
    { label: 'Quotes & Invoices', icon: ReceiptIcon, path: '/super-admin/billing' },
    { label: 'Sales Pipeline', icon: TrendingUpRounded, path: '/sales' },
    { label: 'Pricing & Sales Team', icon: WorkspacePremium, path: '/super-admin/pricing' },
    { label: 'Testimonials', icon: AssessmentIcon, path: '/super-admin/testimonials' },
    { label: 'Blog', icon: ArticleIcon, path: '/super-admin/blog' },
    { label: 'Website Metrics', icon: AssessmentIcon, path: '/super-admin/metrics' },
    { label: 'Package Configuration', icon: WorkspacePremium, path: '/super-admin/plans' },
    { label: 'System Stats', icon: AssessmentIcon, path: '/super-admin/stats' },
    { label: 'Blocked Emails', icon: BlockIcon, path: '/super-admin/email-suppressions' },
    { label: 'Support Desk', icon: SupportIcon, path: '/support' },
    { label: 'Live Logs', icon: LogsIcon, path: '/super-admin/logs' },
    { label: 'Audit Log', icon: AuditIcon, path: '/super-admin/audit' },
    { label: 'Settings', icon: Settings, path: '/super-admin/settings' }
  ],
  BUSINESS_ADMIN: [
    { label: 'Dashboard', icon: DashboardIcon, path: '/business/dashboard' },
    staffHub({ shift: true, profile: false }),
    ...managementGroups(true)
  ],
  /** The GM sees what the owner sees, without billing and the subscription. */
  MANAGER: [
    { label: 'Dashboard', icon: DashboardIcon, path: '/business/dashboard' },
    staffHub({ shift: true }),
    ...managementGroups(false)
  ],
  /**
   * HR: the HR dashboard, the Staff Hub (with the shift centre, where HR sees
   * who is on shift), and the HR group built from its permissions below —
   * staff accounts, payroll, rota, attendance and payments.
   */
  HR: [
    { label: 'Dashboard', icon: DashboardIcon, path: '/business/hr' },
    staffHub({ shift: true })
  ],
  /**
   * Non-operational staff (security, laundry, grounds) see their dashboard
   * and Staff Hub only.
   */
  SUPPORT_STAFF: [
    { label: 'Dashboard', icon: DashboardIcon, path: '/staff/home' },
    staffHub()
  ],
  /** HotelOpX salespeople and partners: their prospects, the profiling form and quotes. */
  SALES: [
    { label: 'My Pipeline', icon: TrendingUpRounded, path: '/sales' },
    { label: 'New Profile', icon: AssessmentIcon, path: '/sales/new' }
  ],
  RECEPTION: [
    { label: 'Dashboard', icon: DashboardIcon, path: '/reception/dashboard', module: 'pms' },
    staffHub({ shift: true }),
    {
      label: 'Front Office',
      icon: PeopleIcon,
      children: [
        { label: 'Stay View', icon: CalendarIcon, path: '/reception/stay-view', module: 'pms' },
        { label: 'Arrivals', icon: PeopleIcon, path: '/reception/arrivals', module: 'pms' },
        { label: 'Departures', icon: PeopleIcon, path: '/reception/departures', module: 'pms' },
        { label: 'In-House', icon: HotelIcon, path: '/reception/in-house', module: 'pms' },
        { label: 'Waitlist', icon: ReceiptIcon, path: '/reception/waitlist', module: 'pms' },
        { label: 'New Reservation', icon: CalendarIcon, path: '/reception/new-reservation', module: 'pms' },
        { label: 'Guest Profiles', icon: PeopleIcon, path: '/business/profiles', module: 'pms' }
      ]
    },
    {
      label: 'Rooms',
      icon: HotelIcon,
      children: [
        { label: 'Room Inspection', icon: CleaningIcon, path: '/housekeeping/inspection', module: 'pms' },
        { label: 'Minibar', icon: RestaurantRounded, path: '/business/minibar', module: 'pms' }
      ]
    }
  ],
  POS_STAFF: [
    { label: 'Dashboard', icon: DashboardIcon, path: '/pos/dashboard', module: 'pos' },
    staffHub({ shift: true }),
    {
      label: POS_GROUP,
      icon: RestaurantRounded,
      children: [
        { label: 'Take Orders', icon: PosIcon, path: '/business/pos/orders', module: 'pos' },
        { label: 'Tables', icon: RoomIcon, path: '/business/pos/tables', module: 'pos' },
        // The kitchen display is its own screen.
        { label: 'Kitchen Display', icon: KdsIcon, path: '/business/pos/kds', module: 'pos' },
        { label: 'Payments', icon: ReceiptIcon, path: '/business/pos/payments', module: 'pos' }
      ]
    }
  ],
  HOUSEKEEPING: [
    { label: 'Dashboard', icon: DashboardIcon, path: '/housekeeping/dashboard', module: 'pms' },
    staffHub({ tasks: '/business/housekeeping/my-tasks' }),
    {
      label: 'Rooms',
      icon: HotelIcon,
      children: [
        { label: 'Room Status', icon: CleaningIcon, path: '/housekeeping/rooms', module: 'pms' },
        { label: 'Room Inspection', icon: ReceiptIcon, path: '/housekeeping/inspection', module: 'pms' }
      ]
    }
  ],
  ACCOUNTANT: [
    { label: 'Dashboard', icon: DashboardIcon, path: '/accountant/dashboard', module: 'finance' },
    staffHub({ shift: true }),
    {
      label: FINANCE_GROUP,
      icon: AssessmentIcon,
      children: [
        // Approved payments to pay, print and download.
        { label: 'Payment Book', icon: AccountBalanceWalletRounded, path: '/business/finance/payments' },
        { label: 'Daily Records', icon: CalendarIcon, path: '/business/finance/daily-records', module: 'finance' },
        { label: 'Expenses', icon: AssessmentIcon, path: '/business/finance/expenses', module: 'finance' },
        { label: 'Finance Reports', icon: AssessmentIcon, path: '/business/finance/reports', module: 'finance' },
        { label: 'Revenue', icon: AssessmentIcon, path: '/accountant/revenue', module: 'finance' },
        { label: 'Ledger (Trial Balance)', icon: AssessmentIcon, path: '/accountant/trial-balance', module: 'finance' },
        { label: 'Aging', icon: ReceiptIcon, path: '/accountant/aging', module: 'finance' },
        { label: 'VAT', icon: ReceiptIcon, path: '/accountant/vat', module: 'finance' },
        { label: 'Suppliers & Creditors', icon: ReceiptIcon, path: '/business/finance/suppliers', module: 'finance' },
        { label: 'POS Payments', icon: PosIcon, path: '/business/pos/payments', module: 'pos' },
        { label: 'Inventory', icon: ReceiptIcon, path: '/business/accounting/inventory', module: 'finance' },
        { label: 'Forecasting', icon: TrendingUpRounded, path: '/business/accounting/forecasting', module: 'finance' }
      ]
    },
    {
      label: 'Night Audit',
      icon: AuditIcon,
      children: [
        { label: 'Night Audit Status', icon: AssessmentIcon, path: '/accountant/night-audit/status', module: 'finance' },
        { label: 'Validate Audit', icon: ReceiptIcon, path: '/accountant/night-audit/validate', module: 'finance' },
        { label: 'Run Night Audit', icon: AuditIcon, path: '/accountant/night-audit/run', module: 'finance' },
        { label: 'Audit History', icon: HistoryIcon, path: '/accountant/night-audit/history', module: 'finance' }
      ]
    }
  ]
};

const drawerWidth = 280;
/** Width of the collapsed sidebar: icons only. */
const railWidth = 76;
const RAIL_KEY = 'hox.sidebar.collapsed';

const moduleMeta = {
  pms: { label: 'PMS', icon: NightShelterRounded },
  pos: { label: 'POS', icon: RestaurantRounded },
  finance: { label: 'Finance', icon: AccountBalanceWalletRounded },
  hr: { label: 'HR', icon: BadgeRounded }
} as const;

const Layout: React.FC<LayoutProps> = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout, setUser } = useAuthStore();
  const loadPermissions = usePermissionStore((state) => state.load);

  // Pull effective permissions once the user is authenticated. Loaded here
  // rather than in authStore to avoid a circular import through the api client.
  // The store keys its cache on user id, so a different user signing in on the
  // same browser triggers a re-fetch rather than reusing stale permissions.
  // What the plan includes (banquet, promotions and full finance are Enterprise only).
  const loadPlan = usePlanStore((state) => state.load);
  const planHas = usePlanStore((state) => state.has);
  usePlanStore((state) => state.features);
  useEffect(() => {
    if (user?.id) {
      void loadPermissions(user.id);
      if (String(user.role).toUpperCase() !== 'SUPER_ADMIN') void loadPlan(user.id);
    }
  }, [user?.id, user?.role, loadPermissions, loadPlan]);
  // Products, add-ons and plan changes made by HotelOpX show up without
  // signing out: refreshed every few minutes and when the window regains focus.
  useEffect(() => {
    if (!user?.id || String(user.role).toUpperCase() === 'SUPER_ADMIN') return;
    const refresh = () => void loadPlan(user.id, true);
    const timer = window.setInterval(refresh, 5 * 60_000);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [user?.id, user?.role, loadPlan]);
  const planProducts = usePlanStore((state) => state.products);
  const planAddOns = usePlanStore((state) => state.addOns);
  const inPlan = (path: string) => {
    const feature = featureForPath(path);
    return !feature || planHas(feature);
  };
  /**
   * The owner sees what their plan leaves out, locked, so they know it exists
   * and can upgrade; everyone else only sees what they can use.
   */
  const showsLocked = user?.role === 'BUSINESS_ADMIN';
  const planGate = <T extends NavLink>(links: T[]): T[] =>
    links
      .map((link) => (inPlan(link.path) ? link : { ...link, locked: true }))
      .filter((link) => !link.locked || showsLocked);
  const [drawerOpen, setDrawerOpen] = useState(false);
  /**
   * Desktop only: the sidebar shrinks to an icon rail to give the page more
   * room. Remembered per browser, so it stays the way the person left it.
   */
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(RAIL_KEY) === '1';
    } catch {
      return false;
    }
  });
  const toggleCollapsed = () =>
    setCollapsed((prev) => {
      try {
        localStorage.setItem(RAIL_KEY, prev ? '0' : '1');
      } catch {
        // Storage unavailable: the choice lasts for this visit only.
      }
      return !prev;
    });
  /** In the rail, a group opens as a fly-out menu beside its icon. */
  const [flyout, setFlyout] = useState<{ anchor: HTMLElement; label: string } | null>(null);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [securityOpen, setSecurityOpen] = useState(false);
  /**
   * Groups the user has explicitly toggled. Absent means "follow the active
   * route", so navigating into a group opens it without overriding a
   * deliberate collapse.
   */
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [resetCodeOpen, setResetCodeOpen] = useState(false);
  const [resetCodeUserId, setResetCodeUserId] = useState('');
  const [resetCodeResult, setResetCodeResult] = useState<string | null>(null);
  const [resetCodeLoading, setResetCodeLoading] = useState(false);
  const [resetCodeError, setResetCodeError] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPw, setShowNewPw] = useState(false);
  const [pwLoading, setPwLoading] = useState(false);
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState(false);
  const theme = useTheme();
  const { mode, toggleColorMode } = useColorMode();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const isDark = mode === 'dark';
  const rail = !isMobile && collapsed;
  const sidebarWidth = rail ? railWidth : drawerWidth;
  const widthTransition = theme.transitions.create(['width', 'margin'], {
    easing: theme.transitions.easing.sharp,
    duration: theme.transitions.duration.standard
  });

  const isSuperAdmin = String(user?.role || '').toUpperCase() === 'SUPER_ADMIN';
  // The business's own logo leads; HotelOpX is the "Powered by" credit.
  const businessLogo = !isSuperAdmin && user?.logoUrl ? user.logoUrl : null;
  const brandName = isSuperAdmin ? 'HotelOpX' : user?.hotelName || 'HotelOpX';

  const handleProfileMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleProfileMenuClose = () => {
    setAnchorEl(null);
  };

  const handleLogout = () => {
    usePlanStore.getState().reset();
    logout();
    navigate('/login');
  };

  const handleChangePassword = async () => {
    setPwError('');
    setPwSuccess(false);
    if (newPassword.length < 8) {
      setPwError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('Passwords do not match.');
      return;
    }
    setPwLoading(true);
    try {
      const { api } = await import('../services/api');
      await api.post('/auth/change-password', { currentPassword, newPassword });
      // The old password must stop unlocking this device offline.
      if (user?.email) void forgetOfflineUnlock(user.email);
      setUser({ mustResetPassword: false });
      setPwSuccess(true);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      setPwError(getApiErrorMessage(err, 'Failed to change password.'));
    } finally {
      setPwLoading(false);
    }
  };

  const handleResetUserCode = async () => {
    if (!resetCodeUserId.trim()) {
      setResetCodeError('User ID is required.');
      return;
    }
    setResetCodeLoading(true);
    setResetCodeError('');
    setResetCodeResult(null);
    try {
      const { authService } = await import('../services/api');
      const result = await authService.resetUserCode(resetCodeUserId.trim());
      setResetCodeResult(result.userCode);
    } catch (err: any) {
      setResetCodeError(getApiErrorMessage(err, 'Failed to reset usercode.'));
    } finally {
      setResetCodeLoading(false);
    }
  };

  const normalizedRole = String(user?.role || '').toUpperCase();
  const roleMap: Record<string, NavRole> = {
    SUPER_ADMIN: 'SUPER_ADMIN',
    BUSINESS_ADMIN: 'BUSINESS_ADMIN',
    RECEPTION: 'RECEPTION',
    RECEPTIONIST: 'RECEPTION',
    POS_STAFF: 'POS_STAFF',
    HOUSEKEEPING: 'HOUSEKEEPING',
    ACCOUNTANT: 'ACCOUNTANT',
    MANAGER: 'MANAGER',
    // The canonical alias for RECEPTIONIST; without it these accounts fell
    // through to the fallback and were shown the owner's menu.
    FRONT_OFFICE: 'RECEPTION',
    HR: 'HR',
    SUPPORT_STAFF: 'SUPPORT_STAFF',
    SALES: 'SALES'
  };

  /**
   * An unknown role gets the most restricted menu, not the most privileged.
   *
   * This defaulted to BUSINESS_ADMIN, so any role missing from the map above —
   * SUPPORT_STAFF and FRONT_OFFICE both were — saw the full owner navigation
   * and got a 403 on every item. Failing closed shows less than it should
   * rather than more, which is the safer direction to be wrong in.
   */
  const role = roleMap[normalizedRole] || 'SUPPORT_STAFF';
  const isModuleEnabled = (module: keyof typeof moduleMeta) => {
    if (normalizedRole === 'SUPER_ADMIN') {
      return true;
    }

    // The business's products, from the server; the copy on the signed-in
    // user is only a fallback until they load.
    if (module === 'pms') {
      return planProducts ? planProducts.pms : user?.pmsEnabled !== false;
    }
    if (module === 'pos') {
      return planProducts ? planProducts.pos : user?.posEnabled !== false;
    }
    if (module === 'hr') {
      // Switched per business; shown until known, and the server refuses the
      // routes when it is off.
      return planProducts ? planProducts.hr : true;
    }
    // Finance is on for every business.
    return true;
  };

  /**
   * Prefer the assigned RBAC role's name.
   *
   * The legacy UserRole is a permissions primitive, not a job title: an HR
   * Manager carries SUPPORT_STAFF so that it inherits no operational
   * authority, and labelling that person "Support Staff" in their own header
   * is simply wrong. Falls back to the legacy name where no RBAC role is set.
   */
  const displayRole = (r: string) => {
    if (user?.roleName) {
      return user.roleName.toUpperCase();
    }

    const map: Record<string, string> = {
      RECEPTIONIST: 'FRONT OFFICE',
      RECEPTION: 'FRONT OFFICE',
      SUPER_ADMIN: 'SUPER ADMIN',
      BUSINESS_ADMIN: 'ADMIN',
      POS_STAFF: 'POS STAFF'
    };
    return map[r] ?? r.replace(/_/g, ' ');
  };

  /**
   * Module gating applies to links, and to a group's children individually —
   * a group whose every child is gated away disappears rather than leaving an
   * empty heading behind.
   */
  const { data: myProperties } = useMyProperties(normalizedRole !== 'SUPER_ADMIN' && normalizedRole !== 'SALES');
  const menuItems = (navigationConfig[role] || []).reduce<NavItem[]>((acc, item) => {
    if (isGroup(item)) {
      const children = planGate(item.children.filter((child) => !child.module || isModuleEnabled(child.module)));
      if (children.length > 0) {
        acc.push({ ...item, children });
      }
      return acc;
    }

    if (!item.module || isModuleEnabled(item.module)) {
      acc.push(...planGate([item]));
    }
    return acc;
  }, []);

  /**
   * Navigation granted by permissions rather than by the legacy role.
   *
   * The menus above are keyed on UserRole, which cannot express access that
   * comes from the RBAC layer. An HR Manager carries the SUPPORT_STAFF legacy
   * role — deliberately, so it grants no operational authority — and was
   * therefore shown only "My HR" while the API served it every HR endpoint.
   *
   * Anything appended here must correspond to a route the server will actually
   * allow, or it recreates the dead-menu problem in the other direction.
   */
  const permissions = user?.permissions ?? [];
  const can = (code: string) => permissions.includes('*') || permissions.includes(code);

  const hrChildren = [
    // HR's own Dashboard link is already the HR dashboard.
    role !== 'HR' && can('VIEW_STAFF') && { label: 'HR Dashboard', icon: UserIcon, path: '/business/hr' },
    can('MANAGE_LEAVE') && { label: 'Leave', icon: CalendarIcon, path: '/business/hr/leave' },
    can('VIEW_PAYROLL') && { label: 'Payroll', icon: ReceiptIcon, path: '/business/hr/payroll' },
    can('VIEW_ATTENDANCE') && { label: 'Staff Rota', icon: CalendarIcon, path: '/business/hr/rota' },
    can('APPROVE_ATTENDANCE') && { label: 'Attendance Approvals', icon: CalendarIcon, path: '/business/hr/attendance' },
    // The owner's Staff screen, for HR. The owner already has it at top level.
    role !== 'BUSINESS_ADMIN' && can('MANAGE_USERS')
      && { label: 'Staff Accounts', icon: UserIcon, path: '/business/settings/users' },
    // HR prepares payroll runs and other staff payments for approval.
    can('CREATE_PAYMENT') && { label: 'Payments', icon: AccountBalanceWalletRounded, path: '/business/finance/payments' }
  ].filter(Boolean) as NavLink[];
  const hrLinks = planGate(hrChildren);

  /**
   * Match on the label alone: some roles list HR & Payroll as a group and
   * others as a single link, and checking only for a group appended a second
   * item with the same label — which React reported as a duplicate key.
   */
  const alreadyHasHr = menuItems.some(
    (item) => item.label === 'HR & Payroll' || (isGroup(item) && item.children.some((child) => child.path === '/business/hr'))
  );

  if (hrLinks.length > 0 && !alreadyHasHr) {
    menuItems.push({ label: 'HR', icon: BadgeRounded, children: hrLinks });
  }

  /**
   * Multi-property: the Group menu, for the owner and regional managers, and
   * Properties for the owner (who adds and staffs properties) and each
   * property's admin (who runs its roster). The server decides who may see
   * what; this only offers the way there.
   */
  const multi = (myProperties?.properties?.length ?? 0) > 1;
  const groupChildren = [
    multi && myProperties?.groupAccess && { label: 'Group Overview', icon: DashboardIcon, path: '/business/group' },
    multi && myProperties?.groupAccess && { label: 'Group Finance', icon: AssessmentIcon, path: '/business/group/finance' },
    multi && myProperties?.groupAccess && { label: 'Group Payroll', icon: ReceiptIcon, path: '/business/group/payroll' },
    multi && myProperties?.groupAccess && { label: 'Stock Transfer', icon: ReceiptIcon, path: '/business/group/transfer' },
    multi && { label: 'Guests Across Properties', icon: PeopleIcon, path: '/business/group/guests' },
    (role === 'BUSINESS_ADMIN' || myProperties?.organization?.role) && { label: 'Properties', icon: BusinessIcon, path: '/business/organization' }
  ].filter(Boolean) as NavLink[];
  if (groupChildren.length > 0 && role !== 'SUPER_ADMIN' && role !== 'SALES') {
    menuItems.splice(Math.min(1, menuItems.length), 0, { label: 'Group', icon: BusinessIcon, children: groupChildren });
  }

  // Banquet & events, for whoever holds an event permission — front desk,
  // managers, the owner, and (view only) F&B managers and accountants.
  const eventChildren = [
    (can('VIEW_EVENTS') || can('MANAGE_EVENTS') || can('EVENT_PRICING')) && { label: 'Events & Calendar', icon: CalendarIcon, path: '/business/events', module: 'pms' as const },
    can('MANAGE_EVENTS') && { label: 'Create New Event', icon: CalendarIcon, path: '/business/events/new', module: 'pms' as const },
    can('EVENT_PRICING') && { label: 'Event Types', icon: Settings, path: '/business/events/types', module: 'pms' as const },
    (can('MANAGE_PROMOTIONS') || role === 'BUSINESS_ADMIN') && { label: 'Event Promotions', icon: WorkspacePremium, path: '/business/promotions?tab=EVENT', module: 'pms' as const }
  ].filter(Boolean) as NavLink[];
  const eventLinks = planGate(eventChildren);
  if (role !== 'SUPER_ADMIN' && eventLinks.length > 0 && !menuItems.some((item) => item.label === 'Banquet / Event')) {
    // After Front Office where the role has it; otherwise after the Staff Hub,
    // so Dashboard and Staff Hub always stay first and second.
    const indexOf = (label: string) => menuItems.findIndex((item) => item.label === label);
    const anchor = [indexOf('Front Office'), indexOf('Staff Hub'), indexOf('Dashboard')].find((i) => i >= 0) ?? -1;
    menuItems.splice(anchor >= 0 ? anchor + 1 : menuItems.length, 0, { label: 'Banquet / Event', icon: CalendarIcon, children: eventLinks });
  }

  /*
   * Outlet add-ons the business has (pool, spa, laundry, a custom one): one
   * page each for its services and takings. Sales go through the POS.
   */
  const outletAddOns = planAddOns.filter((addOn) => addOn.behavior === 'OUTLET');
  if ((role === 'BUSINESS_ADMIN' || role === 'MANAGER') && outletAddOns.length > 0) {
    const group = { label: 'Add-ons', icon: WorkspacePremium, children: outletAddOns.map((addOn) => ({ label: addOn.name, icon: WorkspacePremium, path: `/business/add-ons/${addOn.code.toLowerCase()}` })) };
    const anchor = menuItems.findIndex((item) => item.label === POS_GROUP);
    menuItems.splice(anchor >= 0 ? anchor + 1 : menuItems.length, 0, group);
  }

  // Guest feedback for whoever holds VIEW_FEEDBACK (the Front Office Manager).
  if (role !== 'SUPER_ADMIN' && can('VIEW_FEEDBACK') && !flatPaths(menuItems).includes('/business/feedback')) {
    menuItems.push({ label: 'Guest Feedback', icon: StarRounded, path: '/business/feedback' });
  }

  /*
   * Smart Access (door locks): Professional and Enterprise. Each link is for
   * whoever holds its permission; the owner holds them all.
   */
  const smartAccessView = can('SMART_ACCESS_VIEW') || can('SMART_ACCESS_MANAGE') || role === 'BUSINESS_ADMIN';
  const smartAccessChildren = [
    smartAccessView && { label: 'Door Access Overview', icon: VpnKeyRounded, path: '/business/smart-access' },
    smartAccessView && { label: 'Lock Devices', icon: VpnKeyRounded, path: '/business/smart-access/devices' },
    (can('SMART_ACCESS_GUEST') || role === 'BUSINESS_ADMIN') && { label: 'Guest Door Access', icon: VpnKeyRounded, path: '/business/smart-access/guests' },
    (can('SMART_ACCESS_STAFF') || role === 'BUSINESS_ADMIN') && { label: 'Staff Door Access', icon: VpnKeyRounded, path: '/business/smart-access/staff' },
    smartAccessView && { label: 'Access History', icon: VpnKeyRounded, path: '/business/smart-access/history' },
    (can('SMART_ACCESS_MANAGE') || role === 'BUSINESS_ADMIN') && { label: 'Lock Settings', icon: VpnKeyRounded, path: '/business/smart-access/settings' }
  ].filter(Boolean) as NavLink[];
  const smartAccessLinks = planGate(smartAccessChildren);
  if (role !== 'SUPER_ADMIN' && role !== 'SALES' && smartAccessLinks.length > 0 && !menuItems.some((item) => item.label === 'Smart Access')) {
    menuItems.push({ label: 'Smart Access', icon: VpnKeyRounded, children: smartAccessLinks });
  }

  /*
   * Channel integrations (OTA calendar sync), for whoever may view or manage
   * it: in the Settings group where the role has one, otherwise on its own.
   */
  const channelViewer = role === 'BUSINESS_ADMIN' || can('VIEW_CHANNELS') || can('MANAGE_CHANNELS');
  // The desk sees the dates channels hold and books those guests in.
  const channelDesk = !channelViewer && (can('CHECK_IN') || can('MODIFY_RESERVATION'));
  if (
    role !== 'SUPER_ADMIN' &&
    role !== 'SALES' &&
    (channelViewer || channelDesk) &&
    isModuleEnabled('pms') &&
    !flatPaths(menuItems).includes('/business/settings/channels')
  ) {
    const link: NavLink = channelViewer
      ? { label: 'Channel Integrations', icon: SyncAltRounded, path: '/business/settings/channels', module: 'pms' }
      : { label: 'Channel Stays', icon: SyncAltRounded, path: '/business/settings/channels', module: 'pms' };
    // Replaced, not changed in place: the role menus are shared constants.
    const at = menuItems.findIndex((item) => isGroup(item) && item.label === (channelViewer ? 'Settings' : 'Front Office'));
    if (at >= 0) {
      const settings = menuItems[at] as NavGroup;
      menuItems[at] = { ...settings, children: [...settings.children, link] };
    } else menuItems.push(link);
  }

  const matchesPath = (target: string) => {
    // Links may carry a query (F&B Promotions → ?tab=FOOD_BEVERAGE); it must match too.
    const [path, query] = target.split('?');
    if (query && !location.search.includes(query)) return false;
    return location.pathname === path || location.pathname.startsWith(`${path}/`);
  };

  /** Flattened links, used for the header title and the active highlight. */
  const flatLinks = menuItems.flatMap((item) => (isGroup(item) ? item.children : [item]));

  const activeItem =
    // Longest match wins, so /business/hr/rota does not resolve to /business/hr.
    [...flatLinks]
      .filter((link) => matchesPath(link.path))
      .sort((a, b) => b.path.length - a.path.length)[0] || flatLinks[0];

  /**
   * The one link to highlight: the longest match. A prefix such as
   * /business/group (Group Overview) otherwise lit up on every page under it.
   */
  const isCurrentLink = (path: string) => matchesPath(path) && activeItem?.path === path;

  /** Sidebar section headings, as in the design. Order sets the order of sections. */
  const sectionOrder = isSuperAdmin
    ? ['MAIN MENU', 'SALES', 'WEBSITE', 'PLATFORM', 'SETTINGS']
    : ['MAIN MENU', 'OPERATIONS', 'FINANCE', 'PEOPLE', 'SETTINGS'];
  const sectionOf = (label: string) => {
    if (isSuperAdmin) {
      if (['Quotes & Invoices', 'Sales Pipeline', 'Pricing & Sales Team'].includes(label)) return 'SALES';
      if (['Testimonials', 'Blog', 'Website Metrics'].includes(label)) return 'WEBSITE';
      if (['Package Configuration', 'System Stats', 'Blocked Emails', 'Support Desk', 'Live Logs', 'Audit Log'].includes(label)) return 'PLATFORM';
      if (label === 'Settings') return 'SETTINGS';
      return 'MAIN MENU';
    }
    if (label === POS_GROUP || label === 'Add-ons' || label === 'Smart Access') return 'OPERATIONS';
    if (label === FINANCE_GROUP || label === 'Night Audit') return 'FINANCE';
    if (label === 'HR') return 'PEOPLE';
    if (label === 'Settings') return 'SETTINGS';
    return 'MAIN MENU';
  };
  /** Outlined icons for the top-level entries, matching the design's line icons. */
  const topIcons: Record<string, React.ElementType> = {
    Dashboard: GridViewOutlined,
    'Staff Hub': PersonOutlineRounded,
    Group: BusinessOutlined,
    'Front Office': PeopleOutline,
    Rooms: KingBedOutlined,
    'Banquet / Event': CalendarTodayOutlined,
    [POS_GROUP]: RestaurantOutlined,
    'Add-ons': WorkspacePremiumOutlined,
    [FINANCE_GROUP]: AccountBalanceWalletOutlined,
    'Night Audit': NightsStayOutlined,
    HR: WorkOutline,
    Settings: TuneOutlined,
    'Guest Feedback': StarOutline,
    'Smart Access': VpnKeyOutlined,
    // Super admin and sales
    Businesses: BusinessOutlined,
    Subscriptions: CalendarTodayOutlined,
    'Demo Requests': PeopleOutline,
    'Quotes & Invoices': ReceiptLongOutlined,
    'Sales Pipeline': TrendingUpRounded,
    'My Pipeline': TrendingUpRounded,
    'New Profile': AssignmentOutlined,
    'Pricing & Sales Team': SellOutlined,
    Testimonials: FormatQuoteOutlined,
    Blog: ArticleOutlined,
    'Website Metrics': InsightsOutlined,
    'Package Configuration': Inventory2Outlined,
    'System Stats': QueryStatsOutlined,
    'Blocked Emails': BlockOutlined,
    'Support Desk': SupportAgentOutlined,
    'Live Logs': TerminalOutlined,
    'Audit Log': HistoryOutlined
  };
  const iconFor = (item: NavItem) => topIcons[item.label] ?? item.icon;
  const orderedItems = [...menuItems].sort(
    (a, b) => sectionOrder.indexOf(sectionOf(a.label)) - sectionOrder.indexOf(sectionOf(b.label))
  );
  const sidebar = theme.palette.sidebar;

  const navItemSx = (active: boolean) => ({
    height: 36,
    px: 1.5,
    mb: 0.75,
    gap: 1.25,
    borderRadius: active ? '6px' : '10px',
    color: active ? sidebar.activeText : sidebar.text,
    bgcolor: active ? sidebar.activeBg : 'transparent',
    '&:hover': { bgcolor: active ? sidebar.activeBg : sidebar.overlay },
    '&.Mui-selected, &.Mui-selected:hover': { bgcolor: sidebar.activeBg, color: sidebar.activeText },
    '& .MuiListItemIcon-root': { minWidth: 0, color: 'inherit', '& svg': { fontSize: 18 } },
    '& .MuiListItemText-primary': { fontSize: '0.875rem', fontWeight: active ? 500 : 400, lineHeight: '20px' }
  });

  const railLinkSx = (active: boolean) => ({
    ...navItemSx(active),
    height: 44,
    justifyContent: 'center',
    px: 0,
    '& .MuiListItemIcon-root': { minWidth: 0, justifyContent: 'center', color: 'inherit', '& svg': { fontSize: 20 } }
  });
  const flyoutGroup = flyout ? menuItems.find((item) => item.label === flyout.label) : undefined;

  /** The property card at the top of the sidebar: logo or initial, name, role. */
  const propertyAvatar = (size: number) => (
    <Avatar
      variant="rounded"
      src={businessLogo ?? (isSuperAdmin ? assetUrl('icon.png') : undefined)}
      sx={{
        width: size,
        height: size,
        borderRadius: '8px',
        bgcolor: designTokens.amberSoft,
        color: designTokens.amberText,
        fontSize: 14,
        fontWeight: 500,
        '& img': { objectFit: 'contain' }
      }}
    >
      {(brandName || 'H').charAt(0).toUpperCase()}
    </Avatar>
  );

  const railContent = (
    <Box sx={{ width: railWidth, height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'stretch', py: 2.5, px: 1.5 }}>
      <Stack alignItems="center" spacing={1.5} sx={{ mb: 2 }}>
        <Tooltip title={brandName} placement="right">
          <Box sx={{ p: 0.75, borderRadius: '12px', bgcolor: isDark ? alpha('#FFFFFF', 0.06) : '#FFFFFF', border: `1px solid ${sidebar.overlayBorder}` }}>
            {propertyAvatar(32)}
          </Box>
        </Tooltip>
      </Stack>
      <List sx={{ flexGrow: 1, overflowY: 'auto', p: 0 }}>
        {orderedItems.map((item) => {
          const Icon = iconFor(item);
          if (!isGroup(item)) {
            const isActive = matchesPath(item.path);
            return (
              <Tooltip key={item.label} title={item.label} placement="right">
                <ListItemButton aria-label={item.label} selected={isActive} onClick={() => navigate(item.path)} sx={railLinkSx(isActive)}>
                  <ListItemIcon><Icon /></ListItemIcon>
                </ListItemButton>
              </Tooltip>
            );
          }
          const holdsActive = item.children.some((child) => matchesPath(child.path));
          return (
            <Tooltip key={item.label} title={item.label} placement="right">
              <ListItemButton
                aria-label={item.label}
                aria-haspopup="menu"
                selected={holdsActive}
                onClick={(event) => setFlyout({ anchor: event.currentTarget, label: item.label })}
                sx={railLinkSx(holdsActive)}
              >
                <ListItemIcon><Icon /></ListItemIcon>
              </ListItemButton>
            </Tooltip>
          );
        })}
      </List>
      <Menu
        open={Boolean(flyout && flyoutGroup)}
        anchorEl={flyout?.anchor}
        onClose={() => setFlyout(null)}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{ paper: { sx: { ml: 1, minWidth: 240 } } }}
      >
        <Typography variant="overline" sx={{ display: 'block', px: 2, pb: 0.5, color: 'text.secondary' }}>{flyout?.label}</Typography>
        {flyoutGroup && isGroup(flyoutGroup) &&
          flyoutGroup.children.map((child) => (
            <MenuItem
              key={child.label}
              selected={isCurrentLink(child.path)}
              onClick={() => {
                setFlyout(null);
                navigate(child.path);
              }}
            >
              <ListItemText primary={child.label} />
              {child.locked && <LockOutlined sx={{ fontSize: 15, ml: 1, opacity: 0.6 }} titleAccess="Not in your plan" />}
            </MenuItem>
          ))}
      </Menu>
    </Box>
  );

  const drawerContent = (
    <Box sx={{ width: drawerWidth, height: '100%', display: 'flex', flexDirection: 'column', pt: 2.5, pb: 2, px: 2 }}>
      {/* Property card: the business's logo (white-label) or initial, its name and the signed-in role. */}
      <Stack
        direction="row"
        spacing={1.25}
        alignItems="center"
        sx={{
          p: 1,
          mb: 1.75,
          borderRadius: '12px',
          bgcolor: isDark ? alpha('#FFFFFF', 0.04) : '#FFFFFF',
          border: `1px solid ${isDark ? sidebar.overlayBorder : designTokens.border}`,
          flexShrink: 0
        }}
      >
        {propertyAvatar(32)}
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography noWrap sx={{ fontSize: '0.8125rem', fontWeight: 500, lineHeight: '18px', color: isDark ? sidebar.text : designTokens.textPrimary }}>
            {brandName}
          </Typography>
          <Typography noWrap sx={{ fontSize: '0.75rem', lineHeight: '16px', color: isDark ? sidebar.textMuted : designTokens.textMuted }}>
            {isSuperAdmin ? 'Platform administration' : user?.name || displayRole(normalizedRole)}
          </Typography>
        </Box>
      </Stack>

      <List sx={{ p: 0, flexGrow: 1, overflowY: 'auto', overflowX: 'hidden', mx: -0.5, px: 0.5 }}>
        {orderedItems.map((item, index) => {
          const section = sectionOf(item.label);
          const header = index === 0 || sectionOf(orderedItems[index - 1].label) !== section;
          const Icon = iconFor(item);
          const heading = header ? (
            <Typography
              sx={{ display: 'block', px: 1.5, pt: index === 0 ? 0.5 : 1.75, pb: 0.75, fontSize: '0.6875rem', fontWeight: 500, lineHeight: '16px', letterSpacing: '0.06em', textTransform: 'uppercase', color: sidebar.section }}
            >
              {section}
            </Typography>
          ) : null;

          if (!isGroup(item)) {
            const isActive = matchesPath(item.path);
            return (
              <Box key={item.label}>
                {heading}
                <ListItemButton
                  selected={isActive}
                  onClick={() => {
                    navigate(item.path);
                    if (isMobile) setDrawerOpen(false);
                  }}
                  sx={navItemSx(isActive)}
                >
                  <ListItemIcon><Icon /></ListItemIcon>
                  <ListItemText primary={item.label} />
                  {item.locked && <LockOutlined sx={{ fontSize: 15, opacity: 0.6 }} titleAccess="Not in your plan" />}
                </ListItemButton>
              </Box>
            );
          }

          const holdsActive = item.children.some((child) => matchesPath(child.path));
          // Open if the user opened it, or if the current page lives inside it.
          const open = openGroups[item.label] ?? holdsActive;

          return (
            <Box key={item.label}>
              {heading}
              <ListItemButton
                onClick={() => setOpenGroups((prev) => ({ ...prev, [item.label]: !open }))}
                aria-expanded={open}
                sx={{ ...navItemSx(false), ...(holdsActive && !open ? { bgcolor: sidebar.overlay } : {}) }}
              >
                <ListItemIcon><Icon /></ListItemIcon>
                <ListItemText primary={item.label} />
                <ChevronRightRounded sx={{ fontSize: 18, transition: 'transform 150ms ease', transform: open ? 'rotate(90deg)' : 'none' }} />
              </ListItemButton>

              <Collapse in={open} timeout="auto" unmountOnExit>
                <List disablePadding sx={{ mb: 0.75, ml: 2.25, pl: 1, borderLeft: `1px solid ${sidebar.overlayBorder}` }}>
                  {item.children.map((child) => {
                    const isActive = isCurrentLink(child.path);
                    return (
                      <ListItemButton
                        key={child.label}
                        selected={isActive}
                        onClick={() => {
                          navigate(child.path);
                          if (isMobile) setDrawerOpen(false);
                        }}
                        sx={{ ...navItemSx(isActive), height: 32, mb: 0.25, '& .MuiListItemText-primary': { fontSize: '0.8125rem', fontWeight: isActive ? 500 : 400 } }}
                      >
                        <ListItemText primary={child.label} />
                        {child.locked && <LockOutlined sx={{ fontSize: 14, opacity: 0.6 }} titleAccess="Not in your plan" />}
                      </ListItemButton>
                    );
                  })}
                </List>
              </Collapse>
            </Box>
          );
        })}
      </List>
      <PoweredBy tone="light" sx={{ mt: 1, flexShrink: 0 }} />
    </Box>
  );

  return (
    <Box
      sx={{
        display: 'flex',
        minHeight: '100vh',
        // Page ground comes from the theme so light mode is tinted, not white.
        background: (t: typeof theme) => t.palette.background.default
      }}
    >
      <AppBar
        position="fixed"
        sx={{
          zIndex: theme.zIndex.drawer + 1,
          width: { md: `calc(100% - ${sidebarWidth}px)` },
          ml: { md: `${sidebarWidth}px` },
          transition: widthTransition
        }}
      >
        <Toolbar sx={{ minHeight: '72px !important', px: { xs: 2, md: 4 }, gap: 1.25 }}>
          <IconButton
            color="inherit"
            onClick={() => setDrawerOpen(!drawerOpen)}
            sx={{ display: { md: 'none' } }}
          >
            {drawerOpen ? <CloseIcon /> : <MenuIcon />}
          </IconButton>

          <Box sx={{ flexGrow: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 1 }}>
            <Tooltip title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
              <IconButton
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                onClick={toggleCollapsed}
                size="small"
                sx={{ display: { xs: 'none', md: 'inline-flex' }, color: 'text.primary' }}
              >
                <ViewSidebarOutlined sx={{ fontSize: 18, transform: 'scaleX(-1)' }} />
              </IconButton>
            </Tooltip>
            <Typography noWrap sx={{ fontSize: '0.875rem', fontWeight: 500, lineHeight: '20px', color: 'text.primary' }}>
              {activeItem?.label || brandName}
            </Typography>
            <Box
              component="span"
              sx={{
                display: { xs: 'none', sm: 'inline-flex' },
                alignItems: 'center',
                px: 1,
                py: '2px',
                borderRadius: '16px',
                fontSize: '0.75rem',
                lineHeight: '18px',
                fontWeight: 500,
                whiteSpace: 'nowrap',
                color: isDark ? '#C9B8F5' : designTokens.violet,
                bgcolor: isDark ? alpha(designTokens.violet, 0.2) : designTokens.violetSoft,
                border: `1px solid ${isDark ? alpha('#C9B8F5', 0.5) : designTokens.violet}`
              }}
            >
              {displayRole(normalizedRole).toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())}
            </Box>
          </Box>

          {/* Universal search, for the roles that see reservations. */}
          {['BUSINESS_ADMIN', 'MANAGER', 'ACCOUNTANT', 'RECEPTIONIST', 'FRONT_OFFICE'].includes(normalizedRole) && <TopbarSearch />}

          {/* The current property, on every screen; a switcher for anyone with more than one. */}
          {!isSuperAdmin && normalizedRole !== 'SALES' && <PropertySwitcher />}

          <Tooltip title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}>
            <IconButton onClick={toggleColorMode} sx={{ width: 40, height: 40, color: 'text.primary', '& svg': { fontSize: 18 } }}>
              {isDark ? <LightModeOutlined /> : <DarkModeOutlined />}
            </IconButton>
          </Tooltip>

          {/* Beside the bell, where someone silencing alerts would look. */}
          <AlertSoundToggle />

          {/* Server-backed inbox with live alerts and sound. */}
          <NotificationCenter />

          <Box
            onClick={handleProfileMenuOpen}
            role="button"
            aria-label="Account menu"
            sx={{ display: 'flex', alignItems: 'center', gap: 1.5, cursor: 'pointer', ml: 0.5 }}
          >
            <Avatar
              sx={{
                width: 40,
                height: 40,
                fontSize: '0.875rem',
                fontWeight: 500,
                color: isDark ? designTokens.textPrimary : '#667085',
                bgcolor: isDark ? '#FFFFFF' : '#F9FAFB',
                boxShadow: '0px 4px 4px rgba(16,24,40,0.1), 0px 2px 2px rgba(16,24,40,0.06)'
              }}
            >
              {(user?.name || '?')
                .split(' ')
                .filter(Boolean)
                .slice(0, 2)
                .map((part) => part.charAt(0).toUpperCase())
                .join('')}
            </Avatar>
            <ExpandMoreRounded sx={{ fontSize: 18, color: 'text.secondary', display: { xs: 'none', sm: 'block' } }} />
          </Box>

          <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={handleProfileMenuClose}>
            <MenuItem
              onClick={() => {
                handleProfileMenuClose();
                setProfileOpen(true);
              }}
            >
              <PersonOutlineRounded sx={{ mr: 1 }} fontSize="small" />
              Profile
            </MenuItem>
            <MenuItem
              onClick={() => {
                handleProfileMenuClose();
                // The full Security page covers password, sign-in PIN and
                // two-factor. The inline dialog below only ever handled the
                // password, which left the PIN with nowhere to be set.
                navigate('/settings/security');
              }}
            >
              <LockOutlined sx={{ mr: 1 }} fontSize="small" />
              Security
            </MenuItem>
            {normalizedRole === 'BUSINESS_ADMIN' && (
              <MenuItem
                onClick={() => {
                  handleProfileMenuClose();
                  setResetCodeOpen(true);
                  setResetCodeUserId('');
                  setResetCodeResult(null);
                  setResetCodeError('');
                }}
              >
                <LockOutlined sx={{ mr: 1 }} fontSize="small" />
                Reset Staff Usercode
              </MenuItem>
            )}
            <Divider />
            <MenuItem onClick={handleLogout}>
              <LogoutIcon sx={{ mr: 1 }} />
              Logout
            </MenuItem>
          </Menu>

          {/* Profile Modal */}
          <Dialog open={profileOpen} onClose={() => setProfileOpen(false)} maxWidth="xs" fullWidth>
            <DialogTitle>My Profile</DialogTitle>
            <DialogContent>
              <Stack spacing={2} pt={1}>
                <Stack direction="row" spacing={2} alignItems="center">
                  <Avatar
                    sx={{
                      width: 56,
                      height: 56,
                      bgcolor: 'secondary.main',
                      fontSize: 22,
                      fontWeight: 700
                    }}
                  >
                    {user?.name?.charAt(0).toUpperCase() || '?'}
                  </Avatar>
                  <Box>
                    <Typography variant="h6" fontWeight={700}>
                      {user?.name}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {displayRole(normalizedRole)}
                    </Typography>
                  </Box>
                </Stack>
                <Divider />
                {[
                  { label: 'Email', value: user?.email },
                  { label: 'First Name', value: user?.firstName },
                  { label: 'Last Name', value: user?.lastName },
                  { label: 'Role', value: displayRole(normalizedRole) },
                  // A super admin operates the platform and creates businesses
                  // rather than belonging to one, so showing a business here was
                  // misleading — it named whichever tenant they happened to be
                  // scoped to at the time.
                  ...(normalizedRole === 'SUPER_ADMIN'
                    ? []
                    : [{ label: 'Business', value: user?.hotelName || '—' }]),
                  { label: 'Usercode', value: user?.userCode || '—' }
                ].map(({ label, value }) => (
                  <Box key={label}>
                    <Typography variant="caption" color="text.secondary">
                      {label}
                    </Typography>
                    <Typography variant="body2" fontWeight={500}>
                      {value || '—'}
                    </Typography>
                  </Box>
                ))}
              </Stack>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setProfileOpen(false)} variant="contained">
                Close
              </Button>
            </DialogActions>
          </Dialog>

          {/* Reset Usercode Modal — Business Admin only */}
          <Dialog
            open={resetCodeOpen}
            onClose={() => {
              setResetCodeOpen(false);
              setResetCodeResult(null);
              setResetCodeError('');
            }}
            maxWidth="xs"
            fullWidth
          >
            <DialogTitle>Reset Staff Usercode</DialogTitle>
            <DialogContent>
              <Stack spacing={2} pt={1}>
                {resetCodeError && (
                  <Alert severity="error" onClose={() => setResetCodeError('')}>
                    {resetCodeError}
                  </Alert>
                )}
                {resetCodeResult ? (
                  <Alert severity="success">
                    New usercode: <strong style={{ letterSpacing: '0.2em', fontSize: 18 }}>{resetCodeResult}</strong>
                    <br />
                    <Typography variant="caption">Share this securely — it is shown only once.</Typography>
                  </Alert>
                ) : (
                  <TextField
                    fullWidth
                    label="User ID"
                    value={resetCodeUserId}
                    onChange={(e) => setResetCodeUserId(e.target.value)}
                    helperText="Enter the ID of the staff member whose usercode you want to reset."
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position="start">
                          <LockOutlined fontSize="small" />
                        </InputAdornment>
                      )
                    }}
                  />
                )}
              </Stack>
            </DialogContent>
            <DialogActions>
              <Button
                onClick={() => {
                  setResetCodeOpen(false);
                  setResetCodeResult(null);
                  setResetCodeError('');
                }}
              >
                {resetCodeResult ? 'Close' : 'Cancel'}
              </Button>
              {!resetCodeResult && (
                <Button
                  variant="contained"
                  onClick={() => void handleResetUserCode()}
                  disabled={resetCodeLoading || !resetCodeUserId.trim()}
                >
                  {resetCodeLoading ? 'Resetting…' : 'Reset Usercode'}
                </Button>
              )}
            </DialogActions>
          </Dialog>

          {/* Security Modal */}
          <Dialog
            open={securityOpen}
            onClose={() => {
              setSecurityOpen(false);
              setPwError('');
              setPwSuccess(false);
            }}
            maxWidth="xs"
            fullWidth
          >
            <DialogTitle>Security — Change Password</DialogTitle>
            <DialogContent>
              <Stack spacing={2} pt={1}>
                {pwError && (
                  <Alert severity="error" onClose={() => setPwError('')}>
                    {pwError}
                  </Alert>
                )}
                {pwSuccess && <Alert severity="success">Password changed successfully.</Alert>}
                <TextField
                  fullWidth
                  label="Current password"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <LockOutlined fontSize="small" />
                      </InputAdornment>
                    )
                  }}
                />
                <TextField
                  fullWidth
                  label="New password"
                  type={showNewPw ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  helperText="Minimum 8 characters"
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <LockOutlined fontSize="small" />
                      </InputAdornment>
                    ),
                    endAdornment: (
                      <InputAdornment position="end">
                        <IconButton size="small" onClick={() => setShowNewPw((s) => !s)}>
                          {showNewPw ? <VisibilityOff /> : <Visibility />}
                        </IconButton>
                      </InputAdornment>
                    )
                  }}
                />
                <TextField
                  fullWidth
                  label="Confirm new password"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <LockOutlined fontSize="small" />
                      </InputAdornment>
                    )
                  }}
                />
              </Stack>
            </DialogContent>
            <DialogActions>
              <Button
                onClick={() => {
                  setSecurityOpen(false);
                  setPwError('');
                  setPwSuccess(false);
                }}
              >
                Cancel
              </Button>
              <Button
                variant="contained"
                onClick={() => void handleChangePassword()}
                disabled={pwLoading || !currentPassword || !newPassword || !confirmPassword}
              >
                {pwLoading ? 'Saving…' : 'Change Password'}
              </Button>
            </DialogActions>
          </Dialog>
        </Toolbar>
      </AppBar>

      <Drawer
        variant={isMobile ? 'temporary' : 'permanent'}
        open={isMobile ? drawerOpen : true}
        onClose={() => setDrawerOpen(false)}
        sx={{
          width: isMobile ? drawerWidth : sidebarWidth,
          flexShrink: 0,
          transition: widthTransition,
          '& .MuiDrawer-paper': {
            width: isMobile ? drawerWidth : sidebarWidth,
            boxSizing: 'border-box',
            height: '100vh',
            overflowX: 'hidden',
            transition: widthTransition
          }
        }}
      >
        {rail ? railContent : drawerContent}
      </Drawer>

      <Box
        component={motion.main}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: 'easeOut' }}
        sx={{
          flexGrow: 1,
          minWidth: 0,
          // Tighter gutters: the page sits close to the sidebar and the right
          // edge. Pages wrap themselves in a Container, whose own gutter is
          // trimmed here too rather than in every page.
          px: { xs: 2, md: 4 },
          pt: { xs: 2, md: 3.5 },
          pb: { xs: 2, md: 4 },
          '& .MuiContainer-root': { px: { xs: 0, sm: 0.5, md: 1 } },
          marginTop: '72px',
          minHeight: 'calc(100vh - 72px)',
          overflowX: 'hidden'
        }}
      >
        <DemoModeBanner />
        <DesktopUpdateBanner />
        <Box
          sx={{
            position: 'relative',
            zIndex: 1,
            // The main area already supplies the top gutter; a page's own
            // Container py would double it. This selector outranks a page sx.
            '& > .MuiContainer-root': { paddingTop: 0 }
          }}
        >
          {children}
        </Box>
      </Box>
      <ShiftCountdown />
    </Box>
  );
};

export default Layout;
