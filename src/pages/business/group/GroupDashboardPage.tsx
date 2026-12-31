import { Alert, Box, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import HotelOutlined from '@mui/icons-material/HotelOutlined';
import SellOutlined from '@mui/icons-material/SellOutlined';
import QueryStatsOutlined from '@mui/icons-material/QueryStatsOutlined';
import PaymentsOutlined from '@mui/icons-material/PaymentsOutlined';
import AccountBalanceWalletOutlined from '@mui/icons-material/AccountBalanceWalletOutlined';
import ReceiptLongOutlined from '@mui/icons-material/ReceiptLongOutlined';
import PersonOutline from '@mui/icons-material/PersonOutline';
import LocalShippingOutlined from '@mui/icons-material/LocalShippingOutlined';
import BarChartRounded from '@mui/icons-material/BarChartRounded';
import TableChartOutlined from '@mui/icons-material/TableChartOutlined';
import LogoLoader from '../../../components/LogoLoader';
import { MetricCard, MetricGrid } from '../../../components/dashboard';
import { organizationService } from '../../../services/organization.service';
import GroupFilters, { naira, useGroupFilter } from './GroupFilters';
import { axisTick, EmptyNote, gridStroke, GroupShell, headSx, PropertyName, SectionCard, SERIES, totalSx } from './GroupUi';

const departmentLabel: Record<string, string> = {
  ROOMS: 'Room revenue',
  RESTAURANT: 'Restaurant',
  BAR: 'Bar',
  FOOD_BEVERAGE: 'F&B',
  OTHER: 'Other'
};

const compact = (v: number) => (Math.abs(v) >= 1_000_000 ? `₦${(v / 1_000_000).toFixed(1)}m` : `₦${Math.round(v / 1000)}k`);

/** The owner's and regional managers' consolidated view, with properties side by side. */
const GroupDashboardPage = () => {
  const [filter, setFilter] = useGroupFilter();
  const { data, isLoading, error } = useQuery({
    queryKey: ['group-dashboard', filter],
    queryFn: () => organizationService.dashboard(filter)
  });

  const combined = data?.combined;
  const rows: any[] = data?.byProperty ?? [];
  const departments = Array.from(new Set(rows.flatMap((r) => Object.keys(r.revenueByDepartment || {}))));
  const chart = rows.map((r) => ({ name: r.name, Revenue: r.totalRevenue, Payments: r.paymentsReceived, Expenses: r.expenses }));

  return (
    <GroupShell title="Group overview" subtitle={`${data?.organization ? `${data.organization}: ` : ''}all your properties together, and side by side.`}>
      <GroupFilters value={filter} onChange={setFilter} />
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {(error as Error).message}
        </Alert>
      )}
      {isLoading && <LogoLoader inline minHeight={200} label="Loading group figures" />}
      {combined && (
        <Stack spacing={3}>
          <MetricGrid>
            <MetricCard label="Occupancy" value={`${combined.occupancyRate}%`} caption={`${combined.roomNightsSold} of ${combined.roomNightsAvailable} room nights`} icon={HotelOutlined} tone="primary" />
            <MetricCard label="ADR" value={naira(combined.adr)} caption="Average daily rate" icon={SellOutlined} />
            <MetricCard label="RevPAR" value={naira(combined.revpar)} caption="Revenue per available room" icon={QueryStatsOutlined} />
            <MetricCard label="Revenue" value={naira(combined.totalRevenue)} caption={`${combined.properties} properties · ${combined.rooms} rooms`} icon={AccountBalanceWalletOutlined} />
          </MetricGrid>
          <MetricGrid>
            <MetricCard label="Payments received" value={naira(combined.paymentsReceived)} icon={PaymentsOutlined} />
            <MetricCard label="Expenses" value={naira(combined.expenses)} icon={ReceiptLongOutlined} />
            <MetricCard label="Owed by guests" value={naira(combined.guestBalances)} icon={PersonOutline} tone={combined.guestBalances > 0 ? 'attention' : 'neutral'} />
            <MetricCard label="Owed to suppliers" value={naira(combined.supplierBalances)} icon={LocalShippingOutlined} />
          </MetricGrid>

          <SectionCard icon={BarChartRounded} title="By property" subtitle="Revenue, payments received and expenses for the period. Hover a bar for the figure.">
            {chart.every((c) => !c.Revenue && !c.Payments && !c.Expenses) ? (
              <EmptyNote icon={BarChartRounded} title="Nothing to show for this period" hint="Pick a wider date range or more properties." />
            ) : (
              <Box sx={{ height: 320, p: 2 }}>
                <ResponsiveContainer>
                  <BarChart data={chart} barGap={2} barCategoryGap="28%">
                    <CartesianGrid stroke={gridStroke} vertical={false} />
                    <XAxis dataKey="name" tick={axisTick} axisLine={false} tickLine={false} />
                    <YAxis tickFormatter={compact} tick={axisTick} axisLine={false} tickLine={false} width={64} />
                    <Tooltip formatter={(v: number) => naira(v)} cursor={{ fill: 'rgba(0,0,0,0.04)' }} />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: 13 }} />
                    <Bar dataKey="Revenue" fill={SERIES[0]} radius={[4, 4, 0, 0]} maxBarSize={36} />
                    <Bar dataKey="Payments" fill={SERIES[1]} radius={[4, 4, 0, 0]} maxBarSize={36} />
                    <Bar dataKey="Expenses" fill={SERIES[2]} radius={[4, 4, 0, 0]} maxBarSize={36} />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            )}
          </SectionCard>

          <SectionCard icon={TableChartOutlined} title="Side by side" subtitle="Each property's figures for the period, with the group total.">
            <TableContainer sx={{ overflowX: 'auto' }}>
              <Table size="small" sx={{ '& th, & td': { whiteSpace: 'nowrap' } }}>
                <TableHead sx={headSx}>
                  <TableRow>
                    <TableCell>Property</TableCell>
                    <TableCell align="right">Rooms</TableCell>
                    <TableCell align="right">Occupancy</TableCell>
                    <TableCell align="right">ADR</TableCell>
                    <TableCell align="right">RevPAR</TableCell>
                    {departments.map((d) => (
                      <TableCell key={d} align="right">
                        {departmentLabel[d] || d}
                      </TableCell>
                    ))}
                    <TableCell align="right">Total revenue</TableCell>
                    <TableCell align="right">Owed by guests</TableCell>
                    <TableCell align="right">Owed to suppliers</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.map((r) => (
                    <TableRow key={r.hotelId} hover>
                      <TableCell>
                        <PropertyName name={r.name} />
                      </TableCell>
                      <TableCell align="right">{r.rooms}</TableCell>
                      <TableCell align="right">{r.occupancyRate}%</TableCell>
                      <TableCell align="right">{naira(r.adr)}</TableCell>
                      <TableCell align="right">{naira(r.revpar)}</TableCell>
                      {departments.map((d) => (
                        <TableCell key={d} align="right">
                          {naira(r.revenueByDepartment?.[d])}
                        </TableCell>
                      ))}
                      <TableCell align="right" sx={{ fontWeight: 600 }}>
                        {naira(r.totalRevenue)}
                      </TableCell>
                      <TableCell align="right">{naira(r.guestBalances)}</TableCell>
                      <TableCell align="right">{naira(r.supplierBalances)}</TableCell>
                    </TableRow>
                  ))}
                  <TableRow sx={totalSx}>
                    <TableCell>All properties</TableCell>
                    <TableCell align="right">{combined.rooms}</TableCell>
                    <TableCell align="right">{combined.occupancyRate}%</TableCell>
                    <TableCell align="right">{naira(combined.adr)}</TableCell>
                    <TableCell align="right">{naira(combined.revpar)}</TableCell>
                    {departments.map((d) => (
                      <TableCell key={d} align="right">
                        {naira(combined.revenueByDepartment?.[d])}
                      </TableCell>
                    ))}
                    <TableCell align="right">{naira(combined.totalRevenue)}</TableCell>
                    <TableCell align="right">{naira(combined.guestBalances)}</TableCell>
                    <TableCell align="right">{naira(combined.supplierBalances)}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </TableContainer>
          </SectionCard>
        </Stack>
      )}
    </GroupShell>
  );
};

export default GroupDashboardPage;
