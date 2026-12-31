import { useEffect } from 'react';
import { featureForPath, usePlanStore } from './store/planStore';
import PlanUpgradeNotice from './components/plan/PlanUpgradeNotice';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SnackbarProvider } from 'notistack';
import { IdleLogoutGuard } from './components/IdleLogoutGuard';
import { OfflineSessionGuard } from './components/OfflineSessionGuard';
import { useAuthStore } from './store/authStore';
import { useWebSocket } from './hooks/useWebSocket';
import { ColorModeProvider } from './theme/colorMode';
import { authService } from './services/api';
import LoginPage from './pages/LoginPage';
import UserCodeLoginPage from './pages/auth/UserCodeLogin';
import ShiftDashboardPage from './pages/business/ShiftDashboard';
import PromotionsAdminPage from './pages/business/promotions/PromotionsPage';
import SalesSummaryPage from './pages/business/pos/SalesSummaryPage';
import ExpenseBudgetsPage from './pages/business/finance/BudgetsPage';
import BirthdayWishesPage from './pages/business/guests/BirthdayWishesPage';
import AnomaliesPage from './pages/business/AnomaliesPage';
import DashboardPage from './pages/DashboardPage';
import SuperAdminPage from './pages/SuperAdminPage';
import PaymentReturnPage from './pages/PaymentReturn';
import { landingPathForRole } from './utils/roleLanding';
import SupportPortalPage from './pages/support/SupportPortal';
import LiveLogsPage from './pages/super-admin/LiveLogs';
import PosOrdersPage from './pages/business/pos/PosOrdersPage';
import KdsPage from './pages/business/pos/KdsPage';
import PlansPage from './pages/super-admin/PlansPage';
import SubscriptionsPage from './pages/super-admin/SubscriptionsPage';
import SystemHealthPage from './pages/super-admin/SystemHealthPage';
import ChartOfAccountsPage from './pages/business/accounting/ChartOfAccountsPage';
import JournalsPage from './pages/business/accounting/JournalsPage';
import BankReconciliationPage from './pages/business/accounting/BankReconciliationPage';
import BudgetsPage from './pages/business/accounting/BudgetsPage';
import FixedAssetsPage from './pages/business/accounting/FixedAssetsPage';
import TrialBalancePage from './pages/business/accounting/TrialBalancePage';
import ProfitLossPage from './pages/business/accounting/ProfitLossPage';
import BalanceSheetPage from './pages/business/accounting/BalanceSheetPage';
import AgingReportsPage from './pages/business/accounting/AgingReportsPage';
import VatSummaryPage from './pages/business/accounting/VatSummaryPage';
import GeneralLedgerPage from './pages/business/accounting/GeneralLedgerPage';
import NightAuditStatusPage from './pages/business/accounting/NightAuditStatusPage';
import NightAuditValidatePage from './pages/business/accounting/NightAuditValidatePage';
import NightAuditRunPage from './pages/business/accounting/NightAuditRunPage';
import NightAuditHistoryPage from './pages/business/accounting/NightAuditHistoryPage';
import FinancialForecastingPage from './pages/business/accounting/FinancialForecastingPage';
import InventoryPage from './pages/business/accounting/InventoryPage';
import MenuEngineeringPage from './pages/business/pos/MenuEngineeringPage';
import LogoutPage from './pages/auth/Logout';
import ForgotPasswordPage from './pages/auth/ForgotPassword';
import ResetPasswordPage from './pages/auth/ResetPassword';
import ChangePasswordPage from './pages/auth/ChangePassword';
import SecuritySettingsPage from './pages/settings/SecuritySettings';
import MfaSetupPage from './pages/auth/MfaSetup';
import MfaVerifyPage from './pages/auth/MfaVerify';
import SuperAdminDashboardPage from './pages/super-admin/Dashboard';
import SuperAdminAuditLogPage from './pages/super-admin/AuditLog';
import ProfileListPage from './pages/business/ProfileManagement/ProfileList';
import CreateProfilePage from './pages/business/ProfileManagement/CreateProfile';
import ProfileDetailPage from './pages/business/ProfileManagement/ProfileDetail';
import CompanyProfilesPage from './pages/business/ProfileManagement/CompanyProfiles';
import TravelAgentProfilesPage from './pages/business/ProfileManagement/TravelAgentProfiles';
import SourceProfilesPage from './pages/business/ProfileManagement/SourceProfiles';
import GroupProfilesPage from './pages/business/ProfileManagement/GroupProfiles';
import StayViewPage from './pages/business/Reservations/StayView';
import CreateReservationPage from './pages/business/Reservations/CreateReservation';
import ReservationListPage from './pages/business/Reservations/ReservationList';
import ReservationDetailPage from './pages/business/Reservations/ReservationDetail';
import CheckInPage from './pages/business/Reservations/CheckIn';
import CheckOutPage from './pages/business/Reservations/CheckOut';
import ArrivalsPage from './pages/business/Reservations/Arrivals';
import DeparturesPage from './pages/business/Reservations/Departures';
import InHousePage from './pages/business/Reservations/InHouse';
import QRoomPage from './pages/business/Reservations/QRoom';
import StaffProfilePage from './pages/business/hr/StaffProfilePage';
import CheckoutReviewPage from './pages/business/Reservations/CheckoutReviewPage';
import CheckoutApprovalsPage from './pages/business/Rooms/CheckoutApprovalsPage';
import MinibarPage from './pages/business/Rooms/MinibarPage';
import RoomInspectionPage from './pages/business/Housekeeping/RoomInspectionPage';
import ShiftLockedPage from './pages/ShiftLockedPage';
import StaffHomePage from './pages/StaffHomePage';
import EventsPage from './pages/business/events/EventsPage';
import EventFormPage from './pages/business/events/EventFormPage';
import EventDetailPage from './pages/business/events/EventDetailPage';
import EventTypesPage from './pages/business/events/EventTypesPage';
import RoomListPage from './pages/business/Rooms/RoomList';
import RoomDetailPage from './pages/business/Rooms/RoomDetail';
import RoomTypeListPage from './pages/business/Rooms/RoomTypeList';
import CreateRoomTypePage from './pages/business/Rooms/CreateRoomType';
import EditRoomTypePage from './pages/business/Rooms/EditRoomType';
import RoomStatusBoardPage from './pages/business/Rooms/RoomStatusBoard';
import RoomCalendarPage from './pages/business/Rooms/RoomCalendar';
import HousekeepingTaskBoardPage from './pages/business/Housekeeping/TaskBoard';
import HousekeepingManagerDashboard from './pages/business/Housekeeping/ManagerDashboard';
import SubscriptionPage from './pages/business/SubscriptionPage';
import OrganizationPage from './pages/business/group/OrganizationPage';
import SalesPipelinePage from './pages/sales/SalesPipelinePage';
import SalesProfileEditor from './pages/sales/SalesProfileEditor';
import PricingSettingsPage from './pages/super-admin/PricingSettingsPage';
import GroupDashboardPage from './pages/business/group/GroupDashboardPage';
import GroupFinancePage from './pages/business/group/GroupFinancePage';
import GroupPayrollPage from './pages/business/group/GroupPayrollPage';
import StockTransferPage from './pages/business/group/StockTransferPage';
import GroupGuestsPage from './pages/business/group/GroupGuestsPage';
import PermissionsPage from './pages/business/PermissionsPage';
import LoyaltyPage from './pages/business/LoyaltyPage';
import ChannelIntegrationsPage from './pages/business/Settings/ChannelIntegrations';
import SmartAccessDashboardPage from './pages/business/smartAccess/SmartAccessDashboardPage';
import SmartAccessDevicesPage from './pages/business/smartAccess/SmartAccessDevicesPage';
import SmartAccessGuestsPage from './pages/business/smartAccess/SmartAccessGuestsPage';
import SmartAccessStaffPage from './pages/business/smartAccess/SmartAccessStaffPage';
import SmartAccessHistoryPage from './pages/business/smartAccess/SmartAccessHistoryPage';
import SmartAccessProvidersPage from './pages/business/smartAccess/SmartAccessProvidersPage';
import SmartAccessSettingsPage from './pages/business/smartAccess/SmartAccessSettingsPage';
import SchedulePage from './pages/business/hr/SchedulePage';
import MyHrPortal from './pages/business/hr/MyHrPortal';
import HrDashboard from './pages/business/hr/HrDashboard';
import StaffManagement from './pages/business/hr/StaffManagement';
import AttendancePage from './pages/business/hr/AttendancePage';
import LeavePage from './pages/business/hr/LeavePage';
import PayrollPage from './pages/business/hr/PayrollPage';
import HousekeeperDashboard from './pages/business/Housekeeping/HousekeeperDashboard';
import RoomStatusUpdatePage from './pages/business/Housekeeping/RoomStatusUpdate';
import InspectionViewPage from './pages/business/Housekeeping/InspectionView';
import LostAndFoundPage from './pages/business/Housekeeping/LostAndFound';
import BusinessProfileSettingsPage from './pages/business/Settings/BusinessProfile';
import UsersSettingsPage from './pages/business/Settings/Users';
import TaxSettingsPage from './pages/business/Settings/TaxSettings';
import SessionPolicyPage from './pages/business/Settings/SessionPolicy';
import LeaveSettingsPage from './pages/business/Settings/LeaveSettingsPage';
import PaymentGatewaysSettingsPage from './pages/business/Settings/PaymentGateways';
import BackupRestoreSettingsPage from './pages/business/Settings/BackupRestore';
import BusinessAuditTrailPage from './pages/business/AuditTrail';
import PosOutletsPage from './pages/business/pos/OutletList';
import PosMenuManagementPage from './pages/business/pos/MenuManagementPage';
import TablesPage from './pages/business/pos/TablesPage';
import PosPaymentsPage from './pages/business/pos/PosPaymentsPage';
import KitchenDashboard from './pages/business/kitchen/KitchenDashboard';
import { DailyRecordsPage, FinanceApprovalsPage } from './pages/business/finance/DailyRecordsPages';
import FinanceReportsPage from './pages/business/finance/FinanceReportsPage';
import SuppliersPage from './pages/business/finance/SuppliersPage';
import QrCodesPage from './pages/business/pos/QrCodesPage';
import PublicOrderPage from './pages/public/PublicOrderPage';
import ProfileFormPage from './pages/public/ProfileFormPage';
import GuestRegistrationPage from './pages/public/GuestRegistrationPage';
import PublicFeedbackPage from './pages/public/PublicFeedbackPage';
import GuestFeedbackPage from './pages/business/feedback/GuestFeedbackPage';
import GuestBookPage from './pages/business/guests/GuestBookPage';
import DailyExpensesPage from './pages/business/finance/DailyExpensesPage';
import TransactionHistoryPage from './pages/business/finance/TransactionHistoryPage';
import GuestRegistrationLinksPage from './pages/business/guests/GuestRegistrationLinksPage';
import OccupancyReportPage from './pages/business/Reports/OperationalReports/OccupancyReport';
import RevenueReportPage from './pages/business/Reports/OperationalReports/RevenueReport';
import HousekeepingReportPage from './pages/business/Reports/OperationalReports/HousekeepingReport';
import PosReportPage from './pages/business/Reports/OperationalReports/POSReport';
import CustomReportBuilderPage from './pages/business/Reports/CustomReportBuilder';
import NotFoundPage from './pages/errors/NotFound';
import DesktopOfflineIndicator from './components/DesktopOfflineIndicator';
import ShiftGatedRoute from './components/ShiftGatedRoute';
import DemoRequestsPage from './pages/super-admin/DemoRequests';
import TestimonialsPage from './pages/super-admin/Testimonials';
import AddOnsPage from './pages/super-admin/AddOnsPage';
import PlatformSettingsPage from './pages/super-admin/PlatformSettingsPage';
import { BillingDocumentPage, BillingListPage } from './pages/super-admin/BillingPages';
import AddOnOutletPage from './pages/business/addons/AddOnOutletPage';
import AddOnsSettingsPage from './pages/business/addons/AddOnsSettingsPage';
import PaymentsPage from './pages/business/finance/PaymentsPage';
import NotificationsPage from './pages/NotificationsPage';
import ReceptionDashboard from './pages/roles/ReceptionDashboard';
import PosDashboard from './pages/roles/PosDashboard';
import FinanceDashboard from './pages/roles/FinanceDashboard';
import HousekeepingDashboard from './pages/roles/HousekeepingDashboard';
import BlogPostsPage from './pages/super-admin/BlogPosts';
import PlatformMetricsPage from './pages/super-admin/PlatformMetrics';
import EmailSuppressionsPage from './pages/super-admin/EmailSuppressions';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false
    }
  }
});

const normalizeRouteRole = (role?: string) => (role === 'RECEPTION' ? 'RECEPTIONIST' : role || '');

type AppModule = 'pms' | 'pos' | 'finance';
type ModuleAwareUser = {
  role: string;
  pmsEnabled?: boolean;
  posEnabled?: boolean;
  financeEnabled?: boolean;
};

const resolveModuleForPath = (path: string): AppModule | null => {
  if (
    path.startsWith('/business/reservations') ||
    path.startsWith('/business/events') ||
    path.startsWith('/business/profiles') ||
    path.startsWith('/business/rooms') ||
    path.startsWith('/business/housekeeping') ||
    path === '/business/reports/occupancy' ||
    path === '/business/reports/housekeeping' ||
    path.startsWith('/reception') ||
    path.startsWith('/housekeeping')
  ) {
    return 'pms';
  }

  if (
    path.startsWith('/business/pos') ||
    path.startsWith('/business/menu') ||
    path.startsWith('/pos') ||
    path === '/business/reports/pos'
  ) {
    return 'pos';
  }

  if (
    path.startsWith('/business/accounting') ||
    path.startsWith('/accountant') ||
    path === '/business/reports/revenue' ||
    path === '/business/reports/custom'
  ) {
    return 'finance';
  }

  return null;
};

const isModuleEnabledForUser = (user: ModuleAwareUser, module: AppModule) => {
  if (normalizeRouteRole(user.role) === 'SUPER_ADMIN') {
    return true;
  }

  // The business's products as the server last reported them; the copy on
  // the signed-in user only until they load. Finance is always on.
  const products = usePlanStore.getState().products;
  if (module === 'pms') {
    return products ? products.pms : user.pmsEnabled !== false;
  }

  if (module === 'pos') {
    return products ? products.pos : user.posEnabled !== false;
  }

  return true;
};

const resolveModuleFallbackPath = (user: ModuleAwareUser) => {
  const role = normalizeRouteRole(user.role);
  const pmsEnabled = user.pmsEnabled !== false;
  const posEnabled = user.posEnabled !== false;
  const financeEnabled = user.financeEnabled !== false;

  if (role === 'SUPER_ADMIN') {
    return '/super-admin/dashboard';
  }

  if (role === 'BUSINESS_ADMIN') {
    if (pmsEnabled || posEnabled || financeEnabled) {
      return '/business/dashboard';
    }
    return '/business/settings/profile';
  }

  if (role === 'MANAGER') {
    if (pmsEnabled) {
      return '/business/reservations';
    }
    if (financeEnabled) {
      return '/business/accounting/reports/profit-loss';
    }
    return '/business/audit-trail';
  }

  if (role === 'ACCOUNTANT') {
    if (financeEnabled) {
      return '/business/accounting/night-audit/status';
    }
    return '/business/audit-trail';
  }

  // FRONT_OFFICE is the canonical alias for RECEPTIONIST.
  if (role === 'RECEPTIONIST' || role === 'FRONT_OFFICE') {
    if (pmsEnabled) {
      return '/business/reservations/arrivals';
    }
    if (posEnabled) {
      return '/business/pos/orders';
    }
    return '/login';
  }

  if (role === 'POS_STAFF') {
    return posEnabled ? '/shift' : '/login';
  }

  if (role === 'HOUSEKEEPING') {
    return pmsEnabled ? '/business/rooms/status-board' : '/login';
  }

  return '/login';
};

const ProtectedRoute = ({
  children,
  allowedRoles,
  anyPermission
}: {
  children: JSX.Element;
  allowedRoles: string[];
  /**
   * An alternative way in, for access granted by the RBAC layer rather than by
   * the legacy role.
   *
   * An HR Manager holds the SUPPORT_STAFF role on purpose — so it inherits no
   * operational authority — and its HR access comes entirely from permissions.
   * Without this the client refused routes the server was willing to serve.
   *
   * Holding any one of the listed codes admits the user. This is a routing
   * decision only; the API re-checks permissions on every request.
   */
  anyPermission?: string[];
}) => {
  const user = useAuthStore((state) => state.user);
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" />;
  }

  const permissions = user.permissions ?? [];
  const permitted =
    anyPermission?.some(
      (code) => permissions.includes('*') || permissions.includes(code)
    ) ?? false;

  /*
   * To the user's own landing page, not "/".
   *
   * "/" redirects to /login, so a signed-in member of staff who opened a page
   * their role cannot use — a POS attendant following a link to Promotions,
   * say — was dropped on the sign-in screen as though logged out. That reads
   * as the page failing, and signing in again only loops back to it.
   */
  if (allowedRoles && !allowedRoles.includes(normalizeRouteRole(user.role)) && !permitted) {
    // The landing page can be the very page just refused: an HR account whose
    // HR permission role was removed lands on /business/hr. Redirecting there
    // again renders nothing, so fall back to the staff self-service portal.
    const landing = landingPathForRole(user.role);
    return <Navigate to={landing === location.pathname ? '/my-hr' : landing} replace />;
  }

  const requiredModule = resolveModuleForPath(location.pathname);
  if (requiredModule && !isModuleEnabledForUser(user, requiredModule)) {
    return <Navigate to={resolveModuleFallbackPath(user)} replace />;
  }

  return <PlanGate>{children}</PlanGate>;
};

/** Pages the business's plan does not include show the upgrade notice instead. */
const PlanGate = ({ children }: { children: JSX.Element }) => {
  const location = useLocation();
  const role = useAuthStore((state) => String(state.user?.role || '').toUpperCase());
  const has = usePlanStore((state) => state.has);
  usePlanStore((state) => state.features);
  const feature = role === 'SUPER_ADMIN' ? null : featureForPath(location.pathname);
  return feature && !has(feature) ? <PlanUpgradeNotice feature={feature} /> : children;
};

/** Sends /business/housekeeping to the right screen for the signed-in role. */
const HousekeepingIndexRedirect = () => {
  const role = useAuthStore((state) => String(state.user?.role || '').toUpperCase());
  const supervisor = role === 'BUSINESS_ADMIN' || role === 'MANAGER' || role === 'SUPER_ADMIN';
  return <Navigate to={supervisor ? '/business/housekeeping/manager' : '/business/housekeeping/my-tasks'} replace />;
};

function App() {
  useWebSocket();
  const token = useAuthStore((state) => state.token);
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);

  useEffect(() => {
    let active = true;
    if (!token || !user || normalizeRouteRole(user.role) === 'SUPER_ADMIN') {
      return () => {
        active = false;
      };
    }

    const syncSessionUser = async () => {
      try {
        const me = await authService.getMe();
        if (!active) {
          return;
        }
        setUser({
          id: me.id,
          email: me.email,
          firstName: me.firstName,
          lastName: me.lastName,
          name: me.name,
          role: me.role,
          hotelId: me.hotelId,
          hotelName: me.hotelName,
          logoUrl: me.logoUrl,
          pmsEnabled: me.pmsEnabled,
          posEnabled: me.posEnabled,
          financeEnabled: me.financeEnabled,
          userCode: me.userCode,
          // Drives which navigation the layout offers; the server still checks
          // permissions on every guarded route.
          permissions: me.permissions,
          roleName: me.roleName,
          idleTimeoutMinutes: me.idleTimeoutMinutes
        });
      } catch (_error) {
        // ignore sync failures and continue with current session context
      }
    };

    void syncSessionUser();
    const intervalId = window.setInterval(() => {
      void syncSessionUser();
    }, 60000);
    const onFocus = () => {
      void syncSessionUser();
    };
    window.addEventListener('focus', onFocus);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener('focus', onFocus);
    };
  }, [token, user?.id, user?.role, setUser]);

  return (
    <ColorModeProvider>
      <SnackbarProvider
        maxSnack={3}
        anchorOrigin={{
          vertical: 'top',
          horizontal: 'right'
        }}
        // Errors are dismissible on click: a message that disappears before it
        // has been read is barely better than no message.
        preventDuplicate
        dense
      >
        <QueryClientProvider client={queryClient}>
          <BrowserRouter>
            <DesktopOfflineIndicator />
            <IdleLogoutGuard />
            <OfflineSessionGuard />
            <Routes>
              {/*
                Where a payment provider returns the payer. Unauthenticated,
                because a guest paying for a table order has no account — and
                the page only reports what the server confirms with the
                provider, so it decides nothing itself.
              */}
              <Route path="/payment/return" element={<PaymentReturnPage />} />

              {/* Public QR ordering — intentionally unauthenticated */}
              <Route path="/order/:code" element={<PublicOrderPage />} />
              <Route path="/f/:code" element={<ProfileFormPage />} />

              {/* Guest self-registration — also reached by scanning a printed code */}
              <Route path="/guest/register/:code" element={<GuestRegistrationPage />} />
              <Route path="/feedback/:code" element={<PublicFeedbackPage />} />
              <Route
                path="/business/add-ons/:code"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER']}>
                    <AddOnOutletPage />
                  </ProtectedRoute>
                }
              />
              {/* Settings → Add-ons: property add-ons, guest extras, staff access. */}
              <Route
                path="/business/add-ons"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER']} anyPermission={['MANAGE_ADD_ONS']}>
                    <AddOnsSettingsPage />
                  </ProtectedRoute>
                }
              />
              {/* Finance → Payments: HR prepares, Admin/GM approves, Accountant pays. */}
              <Route
                path="/business/finance/payments"
                element={
                  <ProtectedRoute
                    allowedRoles={['BUSINESS_ADMIN', 'MANAGER', 'ACCOUNTANT']}
                    anyPermission={['CREATE_PAYMENT', 'APPROVE_PAYMENT', 'VIEW_PAYMENT_BOOK']}
                  >
                    <PaymentsPage />
                  </ProtectedRoute>
                }
              />
              {/* Staff Hub → Notifications, for every signed-in member of staff. */}
              <Route
                path="/notifications"
                element={
                  <ProtectedRoute
                    allowedRoles={['BUSINESS_ADMIN', 'MANAGER', 'RECEPTIONIST', 'FRONT_OFFICE', 'POS_STAFF', 'HOUSEKEEPING', 'ACCOUNTANT', 'SUPPORT_STAFF', 'HR']}
                  >
                    <NotificationsPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/super-admin/settings" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}><PlatformSettingsPage /></ProtectedRoute>} />
              <Route path="/super-admin/subscriptions" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}><SubscriptionsPage /></ProtectedRoute>} />
              <Route path="/super-admin/billing" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}><BillingListPage /></ProtectedRoute>} />
              <Route path="/super-admin/billing/:id" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}><BillingDocumentPage /></ProtectedRoute>} />
              <Route
                path="/super-admin/add-ons"
                element={
                  <ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
                    <AddOnsPage />
                  </ProtectedRoute>
                }
              />

              <Route path="/login" element={<LoginPage />} />
              <Route path="/shift-locked" element={<ShiftLockedPage />} />
              <Route
                path="/staff/home"
                element={
                  <ProtectedRoute allowedRoles={['SUPPORT_STAFF', 'HR', 'BUSINESS_ADMIN', 'MANAGER', 'RECEPTIONIST', 'FRONT_OFFICE', 'POS_STAFF', 'HOUSEKEEPING', 'ACCOUNTANT']}>
                    <StaffHomePage />
                  </ProtectedRoute>
                }
              />
              <Route path="/usercode-login" element={<UserCodeLoginPage />} />
              <Route path="/logout" element={<LogoutPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route
                path="/change-password"
                element={
                  <ProtectedRoute
                    allowedRoles={[
                      'SUPER_ADMIN',
                      'BUSINESS_ADMIN',
                      'MANAGER',
                      'RECEPTIONIST',
                      'FRONT_OFFICE',
                      'POS_STAFF',
                      'HOUSEKEEPING',
                      'ACCOUNTANT'
                    ]}
                  >
                    <ChangePasswordPage />
                  </ProtectedRoute>
                }
              />
              {/* Personal credentials. Every role has these, so the list mirrors
                  /mfa/setup rather than the narrower change-password list. */}
              <Route
                path="/settings/security"
                element={
                  <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'BUSINESS_ADMIN', 'MANAGER', 'RECEPTIONIST', 'FRONT_OFFICE', 'POS_STAFF', 'HOUSEKEEPING', 'ACCOUNTANT', 'SUPPORT_STAFF', 'HR']}>
                    <SecuritySettingsPage />
                  </ProtectedRoute>
                }
              />
              {/* Requires a session but no particular role: this is where a
                  privileged account lands before it is allowed anywhere else. */}
              <Route
                path="/mfa/setup"
                element={
                  <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'BUSINESS_ADMIN', 'MANAGER', 'RECEPTIONIST', 'FRONT_OFFICE', 'POS_STAFF', 'HOUSEKEEPING', 'ACCOUNTANT', 'SUPPORT_STAFF', 'HR']}>
                    <MfaSetupPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/mfa/verify"
                element={
                  <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'BUSINESS_ADMIN', 'MANAGER', 'RECEPTIONIST', 'FRONT_OFFICE', 'POS_STAFF', 'HOUSEKEEPING', 'ACCOUNTANT', 'SUPPORT_STAFF', 'HR']}>
                    <MfaVerifyPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/super-admin/testimonials"
                element={
                  <ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
                    <TestimonialsPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/super-admin/metrics"
                element={
                  <ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
                    <PlatformMetricsPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/super-admin/blog"
                element={
                  <ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
                    <BlogPostsPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/super-admin/demo-requests"
                element={
                  <ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
                    <DemoRequestsPage />
                  </ProtectedRoute>
                }
              />

              {/*
                The support desk. Open to operations and admin roles rather
                than super admin alone — the people answering the phone are
                usually not the people who can delete a business.
              */}
              <Route
                path="/support"
                element={
                  <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'BUSINESS_ADMIN', 'MANAGER']}>
                    <SupportPortalPage />
                  </ProtectedRoute>
                }
              />

              {/*
                Application logs span every tenant, so this is the one screen a
                business admin must not reach — it would show another
                property's activity.
              */}
              <Route
                path="/super-admin/logs"
                element={
                  <ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
                    <LiveLogsPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/super-admin/email-suppressions"
                element={
                  <ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
                    <EmailSuppressionsPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/super-admin/businesses"
                element={
                  <ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
                    <SuperAdminPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/super-admin/plans"
                element={
                  <ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
                    <PlansPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/super-admin/system-health"
                element={
                  <ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
                    <SystemHealthPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/super-admin/dashboard"
                element={
                  <ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
                    <SuperAdminDashboardPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/super-admin/audit-log"
                element={
                  <ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
                    <SuperAdminAuditLogPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/dashboard"
                element={
                  <ProtectedRoute
                    allowedRoles={['BUSINESS_ADMIN', 'MANAGER', 'ACCOUNTANT', 'RECEPTIONIST',
                      'FRONT_OFFICE']}
                  >
                    <ShiftGatedRoute>
                      <DashboardPage />
                    </ShiftGatedRoute>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/shift"
                element={
                  <ProtectedRoute
                    allowedRoles={[
                      'BUSINESS_ADMIN',
                      'MANAGER',
                      'POS_STAFF',
                      'RECEPTIONIST',
                      'FRONT_OFFICE',
                      'ACCOUNTANT',
                      'HR'
                    ]}
                  >
                    <ShiftDashboardPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/pos/sales"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER']} anyPermission={['VIEW_SALES']}>
                    <SalesSummaryPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/business/finance/budgets"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN']} anyPermission={['FINANCE_ACCESS', 'VIEW_REPORTS']}>
                    <ExpenseBudgetsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/business/settings/birthdays"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN']}>
                    <BirthdayWishesPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/promotions"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER']} anyPermission={['MANAGE_PROMOTIONS', 'APPROVE_PROMOTIONS']}>
                    <PromotionsAdminPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/anomalies"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER']}>
                    <AnomaliesPage />
                  </ProtectedRoute>
                }
              />

              {/* Banquet & events: access comes from the event permissions. */}
              <Route
                path="/business/events"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER']} anyPermission={['VIEW_EVENTS', 'MANAGE_EVENTS', 'EVENT_PRICING']}>
                    <EventsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/business/events/new"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER']} anyPermission={['MANAGE_EVENTS']}>
                    <EventFormPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/business/events/types"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER']} anyPermission={['EVENT_PRICING']}>
                    <EventTypesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/business/events/:id"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER']} anyPermission={['VIEW_EVENTS', 'MANAGE_EVENTS', 'EVENT_PRICING']}>
                    <EventDetailPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/business/events/:id/edit"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER']} anyPermission={['MANAGE_EVENTS']}>
                    <EventFormPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/reservations"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'RECEPTIONIST',
                      'FRONT_OFFICE', 'MANAGER']}>
                    <ReservationListPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/profiles"
                element={
                  <ProtectedRoute
                    allowedRoles={['BUSINESS_ADMIN', 'RECEPTIONIST',
                      'FRONT_OFFICE', 'MANAGER', 'ACCOUNTANT']}
                  >
                    <ProfileListPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/profiles/individual"
                element={
                  <ProtectedRoute
                    allowedRoles={['BUSINESS_ADMIN', 'RECEPTIONIST',
                      'FRONT_OFFICE', 'MANAGER', 'ACCOUNTANT']}
                  >
                    <ProfileListPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/profiles/individual/create"
                element={
                  <ProtectedRoute allowedRoles={['RECEPTIONIST',
                      'FRONT_OFFICE']}>
                    <CreateProfilePage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/profiles/:id"
                element={
                  <ProtectedRoute
                    allowedRoles={['BUSINESS_ADMIN', 'RECEPTIONIST',
                      'FRONT_OFFICE', 'MANAGER', 'ACCOUNTANT']}
                  >
                    <ProfileDetailPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/profiles/company"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN']}>
                    <CompanyProfilesPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/profiles/travel-agent"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER', 'ACCOUNTANT']}>
                    <TravelAgentProfilesPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/profiles/source"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN']}>
                    <SourceProfilesPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/profiles/group"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'RECEPTIONIST',
                      'FRONT_OFFICE']}>
                    <GroupProfilesPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/reservations/stay-view"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'RECEPTIONIST',
                      'FRONT_OFFICE', 'MANAGER']}>
                    <StayViewPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/reservations/create"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'RECEPTIONIST',
                      'FRONT_OFFICE', 'MANAGER']}>
                    <ShiftGatedRoute>
                      <CreateReservationPage />
                    </ShiftGatedRoute>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/reservations/:id"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'RECEPTIONIST',
                      'FRONT_OFFICE', 'MANAGER']}>
                    <ReservationDetailPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/reservations/arrivals"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'RECEPTIONIST',
                      'FRONT_OFFICE', 'MANAGER']}>
                    <ArrivalsPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/reservations/departures"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'RECEPTIONIST',
                      'FRONT_OFFICE', 'MANAGER']}>
                    <DeparturesPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/reservations/in-house"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'RECEPTIONIST',
                      'FRONT_OFFICE', 'MANAGER']}>
                    <InHousePage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/reservations/q-room"
                element={
                  <ProtectedRoute allowedRoles={['RECEPTIONIST',
                      'FRONT_OFFICE', 'MANAGER']}>
                    <QRoomPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/reservations/checkin"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'RECEPTIONIST',
                      'FRONT_OFFICE', 'MANAGER']}>
                    <CheckInPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/checkout-approvals"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER', 'FRONT_OFFICE']} anyPermission={['APPROVE_CHECKOUT_CHARGES']}>
                    <CheckoutApprovalsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/business/feedback"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER', 'FRONT_OFFICE']} anyPermission={['VIEW_FEEDBACK']}>
                    <GuestFeedbackPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/business/minibar"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER', 'RECEPTIONIST', 'FRONT_OFFICE']} anyPermission={['MANAGE_MINIBAR', 'CHECKOUT_CHARGES']}>
                    <MinibarPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/housekeeping/inspection"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER', 'HOUSEKEEPING', 'RECEPTIONIST', 'FRONT_OFFICE']} anyPermission={['ROOM_INSPECTION']}>
                    <RoomInspectionPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/business/reservations/:id/checkout"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'RECEPTIONIST', 'FRONT_OFFICE', 'MANAGER']} anyPermission={['CHECKOUT_CHARGES', 'APPROVE_CHECKOUT_CHARGES']}>
                    <CheckoutReviewPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/reservations/checkout"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'RECEPTIONIST',
                      'FRONT_OFFICE', 'MANAGER']}>
                    <CheckOutPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/rooms"
                element={
                  <ProtectedRoute
                    allowedRoles={['BUSINESS_ADMIN', 'RECEPTIONIST',
                      'FRONT_OFFICE', 'MANAGER', 'HOUSEKEEPING']}
                  >
                    <RoomListPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/rooms/types"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER']}>
                    <RoomTypeListPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/rooms/types/create"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN']}>
                    <CreateRoomTypePage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/rooms/types/:id/edit"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN']}>
                    <EditRoomTypePage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/rooms/:id"
                element={
                  <ProtectedRoute
                    allowedRoles={['BUSINESS_ADMIN', 'RECEPTIONIST',
                      'FRONT_OFFICE', 'MANAGER', 'HOUSEKEEPING']}
                  >
                    <RoomDetailPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/rooms/calendar"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'RECEPTIONIST',
                      'FRONT_OFFICE', 'MANAGER']}>
                    <RoomCalendarPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/rooms/status-board"
                element={
                  <ProtectedRoute
                    allowedRoles={['HOUSEKEEPING', 'RECEPTIONIST',
                      'FRONT_OFFICE', 'MANAGER', 'BUSINESS_ADMIN']}
                  >
                    <RoomStatusBoardPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/housekeeping/tasks"
                element={
                  <ProtectedRoute allowedRoles={['HOUSEKEEPING', 'MANAGER']}>
                    <HousekeepingTaskBoardPage />
                  </ProtectedRoute>
                }
              />

              {/* Part 3: assignment & approval workflow */}
              {/* HotelOpX sales: the super admin sees every prospect, a salesperson their own. */}
              <Route path="/sales" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN', 'SALES']}><SalesPipelinePage /></ProtectedRoute>} />
              <Route path="/sales/new" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN', 'SALES']}><SalesProfileEditor /></ProtectedRoute>} />
              <Route path="/sales/:id" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN', 'SALES']}><SalesProfileEditor /></ProtectedRoute>} />
              <Route path="/super-admin/pricing" element={<ProtectedRoute allowedRoles={['SUPER_ADMIN']}><PricingSettingsPage /></ProtectedRoute>} />
              {/* Multi-property: the server decides who may see each group view. */}
              <Route
                path="/business/organization"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER']}>
                    <OrganizationPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/business/group"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER']}>
                    <GroupDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/business/group/finance"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER']}>
                    <GroupFinancePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/business/group/payroll"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER']}>
                    <GroupPayrollPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/business/group/transfer"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER']}>
                    <StockTransferPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/business/group/guests"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER', 'RECEPTIONIST', 'FRONT_OFFICE', 'ACCOUNTANT']}>
                    <GroupGuestsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/business/subscription"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN']}>
                    <SubscriptionPage />
                  </ProtectedRoute>
                }
              />

              {/* Smart Access Management (Professional and Enterprise). The
                  server checks the plan and each permission again. */}
              <Route
                path="/business/smart-access"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN']} anyPermission={['SMART_ACCESS_VIEW', 'SMART_ACCESS_MANAGE']}>
                    <SmartAccessDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/business/smart-access/devices"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN']} anyPermission={['SMART_ACCESS_VIEW', 'SMART_ACCESS_MANAGE']}>
                    <SmartAccessDevicesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/business/smart-access/guests"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN']} anyPermission={['SMART_ACCESS_GUEST']}>
                    <SmartAccessGuestsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/business/smart-access/staff"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN']} anyPermission={['SMART_ACCESS_STAFF']}>
                    <SmartAccessStaffPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/business/smart-access/history"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN']} anyPermission={['SMART_ACCESS_VIEW', 'SMART_ACCESS_MANAGE']}>
                    <SmartAccessHistoryPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/business/smart-access/providers"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN']} anyPermission={['SMART_ACCESS_VIEW', 'SMART_ACCESS_MANAGE']}>
                    <SmartAccessProvidersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/business/smart-access/settings"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN']} anyPermission={['SMART_ACCESS_MANAGE']}>
                    <SmartAccessSettingsPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/loyalty"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER']}>
                    <LoyaltyPage />
                  </ProtectedRoute>
                }
              />

              {/* Finance. The accountant records spend; approval is gated by
                  permission on the server, not by which page you can reach. */}
              <Route
                path="/business/finance/expenses"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER', 'ACCOUNTANT']}>
                    <DailyExpensesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/business/finance/transactions"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER', 'ACCOUNTANT']}>
                    <TransactionHistoryPage />
                  </ProtectedRoute>
                }
              />

              {/* Guest book. Front desk needs it too — they create and look up
                  guests all day — so it is not admin-only. */}
              <Route
                path="/business/guests"
                element={
                  <ProtectedRoute
                    allowedRoles={['BUSINESS_ADMIN', 'MANAGER', 'RECEPTIONIST', 'FRONT_OFFICE']}
                  >
                    <GuestBookPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/business/guests/registration-links"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER', 'FRONT_OFFICE']}>
                    <GuestRegistrationLinksPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/business/hr/rota"
                element={
                  <ProtectedRoute
                    allowedRoles={['BUSINESS_ADMIN', 'MANAGER']}
                    anyPermission={['VIEW_ATTENDANCE', 'VIEW_STAFF']}
                  >
                    <SchedulePage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/permissions"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER']}>
                    <PermissionsPage />
                  </ProtectedRoute>
                }
              />

              {/* Employee self-service — every role, including staff who have
                  no HR admin permissions at all. */}
              <Route
                path="/my-hr"
                element={
                  <ProtectedRoute
                    allowedRoles={[
                      'BUSINESS_ADMIN', 'MANAGER', 'RECEPTIONIST',
                      'FRONT_OFFICE',
                      'POS_STAFF', 'HOUSEKEEPING', 'ACCOUNTANT',
                      // Their only screen: without this they could not reach
                      // the one portal their account exists for.
                      'SUPPORT_STAFF', 'HR'
                    ]}
                  >
                    <MyHrPortal />
                  </ProtectedRoute>
                }
              />

              {/* HR & Payroll (Part 4) */}
              <Route
                path="/business/hr"
                element={
                  <ProtectedRoute
                    allowedRoles={['BUSINESS_ADMIN', 'MANAGER']}
                    anyPermission={['HR_ACCESS', 'VIEW_STAFF']}
                  >
                    <HrDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/business/hr/staff/:id"
                element={
                  <ProtectedRoute
                    allowedRoles={['BUSINESS_ADMIN', 'MANAGER']}
                    anyPermission={['VIEW_STAFF']}
                  >
                    <StaffProfilePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/business/hr/staff"
                element={
                  <ProtectedRoute
                    allowedRoles={['BUSINESS_ADMIN', 'MANAGER']}
                    anyPermission={['VIEW_STAFF']}
                  >
                    <StaffManagement />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/business/hr/attendance"
                element={
                  <ProtectedRoute
                    allowedRoles={['BUSINESS_ADMIN', 'MANAGER']}
                    anyPermission={['VIEW_ATTENDANCE']}
                  >
                    <AttendancePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/business/hr/leave"
                element={
                  <ProtectedRoute
                    allowedRoles={['BUSINESS_ADMIN', 'MANAGER']}
                    anyPermission={['MANAGE_LEAVE']}
                  >
                    <LeavePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/business/hr/payroll"
                element={
                  <ProtectedRoute
                    allowedRoles={['BUSINESS_ADMIN', 'MANAGER']}
                    anyPermission={['VIEW_PAYROLL']}
                  >
                    <PayrollPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/housekeeping/manager"
                element={
                  <ProtectedRoute allowedRoles={['MANAGER', 'BUSINESS_ADMIN']}>
                    <HousekeepingManagerDashboard />
                  </ProtectedRoute>
                }
              />

              {/* The bare section path had no route and showed a 404. It
                  lands supervisors on the manager board and housekeepers on
                  their own tasks. */}
              <Route path="/business/housekeeping" element={<HousekeepingIndexRedirect />} />
              <Route
                path="/business/housekeeping/my-tasks"
                element={
                  <ProtectedRoute allowedRoles={['HOUSEKEEPING', 'MANAGER', 'BUSINESS_ADMIN']}>
                    <HousekeeperDashboard />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/housekeeping/room-status"
                element={
                  <ProtectedRoute allowedRoles={['HOUSEKEEPING', 'MANAGER', 'RECEPTIONIST',
                      'FRONT_OFFICE']}>
                    <RoomStatusUpdatePage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/housekeeping/inspection"
                element={
                  <ProtectedRoute allowedRoles={['HOUSEKEEPING']}>
                    <InspectionViewPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/housekeeping/lost-found"
                element={
                  <ProtectedRoute allowedRoles={['HOUSEKEEPING', 'RECEPTIONIST',
                      'FRONT_OFFICE', 'MANAGER']}>
                    <LostAndFoundPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/pos/outlets"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER']}>
                    <PosOutletsPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/pos/menu"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER']}>
                    <PosMenuManagementPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/pos/tables"
                element={
                  // Owners and managers configure tables; floor staff see them.
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER', 'RECEPTIONIST', 'FRONT_OFFICE', 'POS_STAFF']}>
                    <TablesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/business/pos/payments"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER', 'ACCOUNTANT', 'POS_STAFF', 'RECEPTIONIST', 'FRONT_OFFICE']}>
                    <PosPaymentsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/business/kitchen"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER', 'POS_STAFF']} anyPermission={['VIEW_KDS']}>
                    <KitchenDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/business/finance/daily-records"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER', 'ACCOUNTANT']} anyPermission={['FINANCE_ACCESS']}>
                    <DailyRecordsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/business/finance/approvals"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN']}>
                    <FinanceApprovalsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/business/finance/reports"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER', 'ACCOUNTANT']} anyPermission={['FINANCE_ACCESS', 'VIEW_REPORTS']}>
                    <FinanceReportsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/business/finance/suppliers"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER', 'ACCOUNTANT']} anyPermission={['FINANCE_ACCESS']}>
                    <SuppliersPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/pos/qr-codes"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER']}>
                    <QrCodesPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/pos/orders"
                element={
                  <ProtectedRoute allowedRoles={['POS_STAFF', 'RECEPTIONIST',
                      'FRONT_OFFICE']}>
                    <ShiftGatedRoute>
                      <PosOrdersPage />
                    </ShiftGatedRoute>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/pos/kds"
                element={
                  <ProtectedRoute allowedRoles={['POS_STAFF', 'RECEPTIONIST',
                      'FRONT_OFFICE']}>
                    <KdsPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/accounting/chart-of-accounts"
                element={
                  <ProtectedRoute allowedRoles={['ACCOUNTANT', 'BUSINESS_ADMIN']}>
                    <ChartOfAccountsPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/accounting/journals"
                element={
                  <ProtectedRoute allowedRoles={['ACCOUNTANT', 'BUSINESS_ADMIN']}>
                    <JournalsPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/accounting/bank-reconciliation"
                element={
                  <ProtectedRoute allowedRoles={['ACCOUNTANT']}>
                    <BankReconciliationPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/accounting/budgets"
                element={
                  <ProtectedRoute allowedRoles={['ACCOUNTANT', 'BUSINESS_ADMIN']}>
                    <BudgetsPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/accounting/fixed-assets"
                element={
                  <ProtectedRoute allowedRoles={['ACCOUNTANT', 'BUSINESS_ADMIN']}>
                    <FixedAssetsPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/accounting/reports/trial-balance"
                element={
                  <ProtectedRoute allowedRoles={['ACCOUNTANT', 'BUSINESS_ADMIN', 'MANAGER']}>
                    <TrialBalancePage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/accounting/reports/profit-loss"
                element={
                  <ProtectedRoute allowedRoles={['ACCOUNTANT', 'BUSINESS_ADMIN', 'MANAGER']}>
                    <ProfitLossPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/accounting/reports/balance-sheet"
                element={
                  <ProtectedRoute allowedRoles={['ACCOUNTANT', 'BUSINESS_ADMIN', 'MANAGER']}>
                    <BalanceSheetPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/accounting/reports/aging"
                element={
                  <ProtectedRoute allowedRoles={['ACCOUNTANT', 'BUSINESS_ADMIN', 'MANAGER']}>
                    <AgingReportsPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/accounting/reports/vat"
                element={
                  <ProtectedRoute allowedRoles={['ACCOUNTANT', 'BUSINESS_ADMIN', 'MANAGER']}>
                    <VatSummaryPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/accounting/reports/general-ledger"
                element={
                  <ProtectedRoute allowedRoles={['ACCOUNTANT', 'BUSINESS_ADMIN', 'MANAGER']}>
                    <GeneralLedgerPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/accounting/night-audit/status"
                element={
                  <ProtectedRoute allowedRoles={['ACCOUNTANT']}>
                    <NightAuditStatusPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/accounting/night-audit/validate"
                element={
                  <ProtectedRoute allowedRoles={['ACCOUNTANT']}>
                    <NightAuditValidatePage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/accounting/night-audit/run"
                element={
                  <ProtectedRoute allowedRoles={['ACCOUNTANT']}>
                    <NightAuditRunPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/accounting/night-audit/history"
                element={
                  <ProtectedRoute allowedRoles={['ACCOUNTANT']}>
                    <NightAuditHistoryPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/accounting/forecasting"
                element={
                  <ProtectedRoute allowedRoles={['ACCOUNTANT', 'BUSINESS_ADMIN', 'MANAGER']}>
                    <FinancialForecastingPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/accounting/inventory"
                element={
                  <ProtectedRoute allowedRoles={['ACCOUNTANT', 'BUSINESS_ADMIN', 'MANAGER']}>
                    <InventoryPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/pos/menu-engineering"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER', 'ACCOUNTANT']}>
                    <MenuEngineeringPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/settings"
                element={
                  <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'BUSINESS_ADMIN', 'MANAGER']}>
                    <Navigate to="/business/settings/profile" replace />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/reports/occupancy"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER']}>
                    <OccupancyReportPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/reports/revenue"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER']}>
                    <RevenueReportPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/reports/housekeeping"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'HOUSEKEEPING']}>
                    <HousekeepingReportPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/reports/pos"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER']}>
                    <PosReportPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/reports/custom"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN']}>
                    <CustomReportBuilderPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/settings/profile"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN']}>
                    <BusinessProfileSettingsPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/settings/users"
                element={
                  // HR holds MANAGE_USERS and gets the owner's staff screen.
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN']} anyPermission={['MANAGE_USERS']}>
                    <UsersSettingsPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/settings/roles"
                element={<Navigate to="/business/permissions" replace />}
              />

              <Route
                path="/business/settings/tax"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN']}>
                    <TaxSettingsPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/settings/payments"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN']}>
                    <PaymentGatewaysSettingsPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/settings/security"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN']}>
                    <SessionPolicyPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/settings/leave"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN']}>
                    <LeaveSettingsPage />
                  </ProtectedRoute>
                }
              />

              {/* Channel integrations (iCal) for every plan with the PMS. The
                  server checks VIEW_CHANNELS / MANAGE_CHANNELS again; the desk
                  (check-in rights) sees only the dates channels hold. */}
              <Route
                path="/business/settings/channels"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN']} anyPermission={['VIEW_CHANNELS', 'MANAGE_CHANNELS', 'CHECK_IN', 'MODIFY_RESERVATION']}>
                    <ChannelIntegrationsPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/settings/backup"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN']}>
                    <BackupRestoreSettingsPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/audit-trail"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'MANAGER', 'ACCOUNTANT']}>
                    <BusinessAuditTrailPage />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/business/reception"
                element={
                  <ProtectedRoute allowedRoles={['RECEPTIONIST',
                      'FRONT_OFFICE', 'MANAGER']}>
                    <Navigate to="/business/reservations/arrivals" replace />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/super-admin/stats"
                element={<Navigate to="/super-admin/system-health" replace />}
              />
              <Route
                path="/super-admin/audit"
                element={<Navigate to="/super-admin/audit-log" replace />}
              />

              <Route
                path="/business/users"
                element={<Navigate to="/business/settings/users" replace />}
              />
              <Route
                path="/business/room-types"
                element={<Navigate to="/business/rooms/types" replace />}
              />
              <Route path="/business/menu" element={<Navigate to="/business/pos/menu" replace />} />
              <Route
                path="/business/audit"
                element={<Navigate to="/business/audit-trail" replace />}
              />

              <Route
                path="/reception/dashboard"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'RECEPTIONIST', 'FRONT_OFFICE', 'MANAGER']}>
                    <ReceptionDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/reception/stay-view"
                element={<Navigate to="/business/reservations/stay-view" replace />}
              />
              <Route
                path="/reception/arrivals"
                element={<Navigate to="/business/reservations/arrivals" replace />}
              />
              <Route
                path="/reception/departures"
                element={<Navigate to="/business/reservations/departures" replace />}
              />
              <Route
                path="/reception/in-house"
                element={<Navigate to="/business/reservations/in-house" replace />}
              />
              <Route
                path="/reception/waitlist"
                element={<Navigate to="/business/reservations/q-room" replace />}
              />
              <Route
                path="/reception/new-reservation"
                element={<Navigate to="/business/reservations/create" replace />}
              />

              <Route
                path="/pos/dashboard"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'POS_STAFF', 'MANAGER', 'RECEPTIONIST', 'FRONT_OFFICE']}>
                    <PosDashboard />
                  </ProtectedRoute>
                }
              />
              <Route path="/pos/order" element={<Navigate to="/business/pos/orders" replace />} />
              <Route path="/pos/tables" element={<Navigate to="/business/pos/tables" replace />} />
              <Route path="/pos/orders" element={<Navigate to="/business/pos/orders" replace />} />

              <Route
                path="/housekeeping/dashboard"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'HOUSEKEEPING', 'MANAGER']}>
                    <HousekeepingDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/housekeeping/rooms"
                element={<Navigate to="/business/rooms/status-board" replace />}
              />
              <Route
                path="/housekeeping/tasks"
                element={<Navigate to="/business/housekeeping/tasks" replace />}
              />

              <Route
                path="/accountant/dashboard"
                element={
                  <ProtectedRoute allowedRoles={['BUSINESS_ADMIN', 'ACCOUNTANT', 'MANAGER']}>
                    <FinanceDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/accountant/night-audit"
                element={<Navigate to="/business/accounting/night-audit/status" replace />}
              />
              <Route
                path="/accountant/night-audit/status"
                element={<Navigate to="/business/accounting/night-audit/status" replace />}
              />
              <Route
                path="/accountant/night-audit/validate"
                element={<Navigate to="/business/accounting/night-audit/validate" replace />}
              />
              <Route
                path="/accountant/night-audit/run"
                element={<Navigate to="/business/accounting/night-audit/run" replace />}
              />
              <Route
                path="/accountant/night-audit/history"
                element={<Navigate to="/business/accounting/night-audit/history" replace />}
              />
              <Route
                path="/accountant/revenue"
                element={<Navigate to="/business/accounting/reports/profit-loss" replace />}
              />
              <Route
                path="/accountant/aging"
                element={<Navigate to="/business/accounting/reports/aging" replace />}
              />
              <Route
                path="/accountant/vat"
                element={<Navigate to="/business/accounting/reports/vat" replace />}
              />
              <Route
                path="/accountant/trial-balance"
                element={<Navigate to="/business/accounting/reports/trial-balance" replace />}
              />
              <Route
                path="/accountant/audit"
                element={<Navigate to="/business/audit-trail" replace />}
              />

              <Route
                path="/super-admin"
                element={<Navigate to="/super-admin/businesses" replace />}
              />
              <Route path="/business" element={<Navigate to="/business/dashboard" replace />} />
              <Route
                path="/business/accounting/night-audit"
                element={<Navigate to="/business/accounting/night-audit/status" replace />}
              />
              <Route
                path="/business/accounting"
                element={<Navigate to="/business/accounting/chart-of-accounts" replace />}
              />

              <Route path="/dashboard" element={<Navigate to="/business/dashboard" replace />} />
              <Route path="/bookings" element={<Navigate to="/business/reservations" replace />} />
              <Route path="/pos" element={<Navigate to="/business/pos/orders" replace />} />
              <Route
                path="/settings"
                element={<Navigate to="/business/settings/profile" replace />}
              />
              <Route
                path="/reception"
                element={<Navigate to="/business/reservations/arrivals" replace />}
              />

              <Route path="/" element={<Navigate to="/login" replace />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </BrowserRouter>
        </QueryClientProvider>
      </SnackbarProvider>
    </ColorModeProvider>
  );
}

export default App;
