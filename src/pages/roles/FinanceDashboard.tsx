import { useCallback, useEffect, useState } from 'react';
import { Alert, Box, Button, Paper, Stack, Typography } from '@mui/material';
import { ApartmentOutlined, CalendarMonthOutlined, EventAvailableOutlined, KingBedOutlined, NightsStayOutlined, PaymentsOutlined } from '@mui/icons-material';
import { designTokens as dt } from '../../theme/theme';
import { useAuthStore } from '../../store/authStore';
import { usePlanStore } from '../../store/planStore';
import { useNavigate } from 'react-router-dom';
import AccountBalanceWalletRounded from '@mui/icons-material/AccountBalanceWalletRounded';
import TrendingUpRounded from '@mui/icons-material/TrendingUpRounded';
import ReceiptLongRounded from '@mui/icons-material/ReceiptLongRounded';
import PointOfSaleRounded from '@mui/icons-material/PointOfSaleRounded';
import FactCheckRounded from '@mui/icons-material/FactCheckRounded';
import BalanceRounded from '@mui/icons-material/BalanceRounded';
import HistoryRounded from '@mui/icons-material/HistoryRounded';
import {
  DashboardShell,
  MetricCard,
  MetricGrid,
  QuickActions,
  SectionBlock,
  ShiftStatusBar,
  StatRows,
  panelSx
} from '../../components/dashboard';
import type { QuickAction, StatRowItem } from '../../components/dashboard';
import { DashboardOverview, dashboardService } from '../../services/api';
import { financeService } from '../../services/finance.service';
import { formatCurrency } from '../../utils/formatters';
import { getApiErrorMessage } from '../../utils/apiError';

interface ExpenseSummary {
  total?: number;
  pending?: number;
  pendingCount?: number;
  approvedCount?: number;
}

/**
 * The accountant's landing screen.
 *
 * Accountants previously landed on the shift page. Their day starts with
 * yesterday's takings and today's exposure: revenue in, expenses out, and
 * anything waiting on a decision.
 *
 * Expense figures are loaded separately from the revenue overview because the
 * two endpoints have different permissions — an accountant who can read one
 * but not the other should still get a working screen, so a failure in either
 * degrades to a dash rather than blanking the page.
 */
const FinanceDashboard = () => {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  // Trial balance and the full ledger are Professional and up.
  const fullFinance = usePlanStore((state) => state.has('FULL_FINANCE'));

  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [expenses, setExpenses] = useState<ExpenseSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);

    const [overviewResult, expenseResult] = await Promise.allSettled([
      dashboardService.getOverview(),
      financeService.expenseSummary()
    ]);

    if (overviewResult.status === 'fulfilled') {
      setOverview(overviewResult.value);
    } else {
      setError(getApiErrorMessage(overviewResult.reason, 'Could not load revenue figures.'));
    }

    setExpenses(
      expenseResult.status === 'fulfilled' ? (expenseResult.value as ExpenseSummary) : null
    );
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const revenue = overview?.revenue;
  const pendingCount = expenses?.pendingCount ?? 0;

  const actions: QuickAction[] = [
    {
      label: 'Record expense',
      hint: 'Log a payment out',
      icon: ReceiptLongRounded,
      primary: true,
      onClick: () => navigate('/business/finance/expenses')
    },
    {
      label: 'Transactions',
      hint: 'Full ledger',
      icon: HistoryRounded,
      onClick: () => navigate('/business/finance/transactions')
    },
    ...(fullFinance
      ? [{
          label: 'Trial balance',
          hint: 'Account balances',
          icon: BalanceRounded,
          // Was /business/finance/trial-balance, which no route matches.
          onClick: () => navigate('/accountant/trial-balance')
        }]
      : []),
    {
      label: 'Revenue report',
      hint: 'By day and source',
      icon: TrendingUpRounded,
      onClick: () => navigate('/accountant/revenue')
    },
    {
      label: 'Night audit',
      hint: 'Close the day',
      icon: FactCheckRounded,
      // Was the owner's dashboard.
      onClick: () => navigate('/accountant/night-audit/run')
    }
  ];

  const attentionRows: StatRowItem[] = [
    { label: 'Expenses awaiting approval', helper: expenses ? 'Need sign-off' : 'Not available for your role', value: expenses ? pendingCount : '—', icon: FactCheckRounded, color: pendingCount > 0 ? dt.red : dt.green, onClick: () => navigate('/business/finance/expenses') },
    { label: 'Payment book', helper: 'Approved payments to pay', value: 'Open', icon: PaymentsOutlined, color: dt.violet, onClick: () => navigate('/business/finance/payments') },
    { label: 'Daily record', helper: "Today's takings and banking", value: 'Open', icon: CalendarMonthOutlined, color: dt.blue, onClick: () => navigate('/business/finance/daily-records') },
    { label: 'Night audit', helper: 'Close the business day', value: 'Run', icon: NightsStayOutlined, color: '#E8A317', onClick: () => navigate('/accountant/night-audit/status') }
  ];

  const contextRows: StatRowItem[] = [
    { label: 'Occupancy', helper: `${overview?.widgets.occupiedRooms ?? 0} of ${overview?.widgets.totalRooms ?? 0} rooms sold`, value: `${Math.round(overview?.widgets.occupancyRate ?? 0)}%`, icon: ApartmentOutlined, color: dt.blue },
    { label: 'Guests in house', helper: 'Driving F&B and incidental spend', value: overview?.widgets.inHouseGuests ?? 0, icon: KingBedOutlined, color: dt.green },
    { label: 'Arrivals today', helper: 'Expected to check in and post charges', value: overview?.widgets.arrivalsToday ?? 0, icon: EventAvailableOutlined, color: '#E8A317' }
  ];

  return (
    <DashboardShell
      eyebrow="Finance"
      title={`Welcome back, ${user?.firstName?.trim() || 'there'}`}
      subtitle="Revenue in, money out, and anything waiting on your decision."
      onRefresh={() => void load()}
      refreshing={loading}
    >
      <ShiftStatusBar />

      {error ? (
        <Alert severity="warning" action={<Button size="small" onClick={() => void load()}>Retry</Button>}>
          {error}
        </Alert>
      ) : null}

      <SectionBlock title="Money today">
        <MetricGrid>
          <MetricCard
            label="Revenue today"
            value={revenue ? formatCurrency(revenue.today) : '—'}
            caption="Rooms and services"
            icon={TrendingUpRounded}
            loading={loading}
            tone={revenue && revenue.today > 0 ? 'good' : 'neutral'}
          />
          <MetricCard
            label="POS sales today"
            value={revenue ? formatCurrency(revenue.posSales) : '—'}
            caption="Food and beverage"
            icon={PointOfSaleRounded}
            loading={loading}
          />
          <MetricCard
            label="Month to date"
            value={revenue ? formatCurrency(revenue.month) : '—'}
            caption="All revenue this month"
            icon={AccountBalanceWalletRounded}
            loading={loading}
          />
          <MetricCard
            label="Awaiting approval"
            value={pendingCount}
            caption={
              expenses
                ? 'Expenses needing sign-off'
                : 'Expense summary unavailable for your role'
            }
            icon={FactCheckRounded}
            loading={loading}
            tone={pendingCount > 0 ? 'attention' : 'neutral'}
            onClick={() => navigate('/business/finance/expenses')}
          />
        </MetricGrid>
      </SectionBlock>

      <SectionBlock title="Quick actions">
        <QuickActions actions={actions} />
      </SectionBlock>

      {/* Two panels, as on the owner dashboard */}
      <Stack direction={{ xs: 'column', lg: 'row' }} spacing={2} alignItems="stretch">
        <Paper sx={{ ...panelSx, flex: 1, minWidth: 0, p: 2.5 }}>
          <Box sx={{ pb: 1 }}>
            <Typography variant="h6">Needs your attention</Typography>
            <Typography variant="body2" color="text.secondary">Approvals, payments and closing the day.</Typography>
          </Box>
          <StatRows rows={attentionRows} />
        </Paper>
        <Paper sx={{ ...panelSx, width: { xs: '100%', lg: 340 }, flexShrink: 0, p: 2.5 }}>
          <Box sx={{ pb: 1 }}>
            <Typography variant="h6">Occupancy · Today</Typography>
            <Typography variant="body2" color="text.secondary">Revenue reads better next to how full the house is.</Typography>
          </Box>
          <StatRows rows={contextRows} />
        </Paper>
      </Stack>
    </DashboardShell>
  );
};

export default FinanceDashboard;
