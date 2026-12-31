import { Alert, Box, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import PaymentsOutlined from '@mui/icons-material/PaymentsOutlined';
import ReceiptLongOutlined from '@mui/icons-material/ReceiptLongOutlined';
import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import AccountBalanceOutlined from '@mui/icons-material/AccountBalanceOutlined';
import ShowChartRounded from '@mui/icons-material/ShowChartRounded';
import TableChartOutlined from '@mui/icons-material/TableChartOutlined';
import LogoLoader from '../../../components/LogoLoader';
import { MetricCard, MetricGrid } from '../../../components/dashboard';
import { organizationService } from '../../../services/organization.service';
import GroupFilters, { naira, useGroupFilter } from './GroupFilters';
import { axisTick, EmptyNote, gridStroke, GroupShell, headSx, PropertyName, SectionCard, SERIES, totalSx } from './GroupUi';

const compact = (v: number) => (Math.abs(v) >= 1_000_000 ? `₦${(v / 1_000_000).toFixed(1)}m` : `₦${Math.round(v / 1000)}k`);
const categoryLabel = (c: string) => c.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (x) => x.toUpperCase());

/** Consolidated income and spending, by property and by month. */
const GroupFinancePage = () => {
  const [filter, setFilter] = useGroupFilter();
  const { data, isLoading, error } = useQuery({
    queryKey: ['group-finance', filter],
    queryFn: () => organizationService.finance(filter)
  });
  const rows: any[] = data?.byProperty ?? [];
  const categories = Array.from(new Set(rows.flatMap((r) => Object.keys(r.expensesByCategory || {}))));
  const sum = (key: string) => rows.reduce((total, r) => total + (Number(r[key]) || 0), 0);

  return (
    <GroupShell title="Group finance" subtitle="Payments received, expenses and approved payroll across your properties.">
      <GroupFilters value={filter} onChange={setFilter} />
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {(error as Error).message}
        </Alert>
      )}
      {isLoading && <LogoLoader inline minHeight={200} label="Loading group finance" />}
      {data && (
        <Stack spacing={3}>
          <MetricGrid>
            <MetricCard label="Income" value={naira(data.totals.income)} caption="Payments received" icon={PaymentsOutlined} tone="primary" />
            <MetricCard label="Expenses" value={naira(data.totals.expenses)} icon={ReceiptLongOutlined} />
            <MetricCard label="Payroll" value={naira(data.totals.payroll)} caption="Approved payroll" icon={BadgeOutlined} />
            <MetricCard
              label="Net"
              value={naira(data.totals.net)}
              caption="Income less expenses and payroll"
              icon={AccountBalanceOutlined}
              tone={Number(data.totals.net) < 0 ? 'critical' : 'good'}
            />
          </MetricGrid>

          <SectionCard icon={ShowChartRounded} title="By month" subtitle="Income, expenses, payroll and net for each month in the period.">
            {data.byMonth.every((m: any) => !m.income && !m.expenses && !m.payroll) ? (
              <EmptyNote icon={ShowChartRounded} title="No months to show" hint="Pick a date range that covers at least one month with activity." />
            ) : (
              <Box sx={{ height: 300, p: 2 }}>
                <ResponsiveContainer>
                  {data.byMonth.length === 1 ? (
                    <BarChart data={data.byMonth} barGap={2}>
                      <CartesianGrid stroke={gridStroke} vertical={false} />
                      <XAxis dataKey="month" tick={axisTick} axisLine={false} tickLine={false} />
                      <YAxis tickFormatter={compact} tick={axisTick} axisLine={false} tickLine={false} width={64} />
                      <ReferenceLine y={0} stroke={gridStroke} />
                      <Tooltip formatter={(v: number) => naira(v)} cursor={{ fill: 'rgba(0,0,0,0.04)' }} />
                      <Legend iconType="circle" wrapperStyle={{ fontSize: 13 }} />
                      <Bar dataKey="income" name="Income" fill={SERIES[0]} radius={4} maxBarSize={48} />
                      <Bar dataKey="expenses" name="Expenses" fill={SERIES[1]} radius={4} maxBarSize={48} />
                      <Bar dataKey="payroll" name="Payroll" fill={SERIES[2]} radius={4} maxBarSize={48} />
                      <Bar dataKey="net" name="Net" fill={SERIES[3]} radius={4} maxBarSize={48} />
                    </BarChart>
                  ) : (
                  <LineChart data={data.byMonth}>
                    <CartesianGrid stroke={gridStroke} vertical={false} />
                    <XAxis dataKey="month" tick={axisTick} axisLine={false} tickLine={false} />
                    <YAxis tickFormatter={compact} tick={axisTick} axisLine={false} tickLine={false} width={64} />
                    <Tooltip formatter={(v: number) => naira(v)} />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: 13 }} />
                    <Line dataKey="income" name="Income" stroke={SERIES[0]} strokeWidth={2} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                    <Line dataKey="expenses" name="Expenses" stroke={SERIES[1]} strokeWidth={2} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                    <Line dataKey="payroll" name="Payroll" stroke={SERIES[2]} strokeWidth={2} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                    <Line dataKey="net" name="Net" stroke={SERIES[3]} strokeWidth={2} strokeDasharray="5 4" dot={{ r: 4 }} activeDot={{ r: 6 }} />
                  </LineChart>
                  )}
                </ResponsiveContainer>
              </Box>
            )}
          </SectionCard>

          <SectionCard icon={TableChartOutlined} title="By property" subtitle="Expenses are split by category; net is income less expenses and payroll.">
            <TableContainer>
              <Table size="small">
                <TableHead sx={headSx}>
                  <TableRow>
                    <TableCell>Property</TableCell>
                    <TableCell align="right">Income</TableCell>
                    {categories.map((c) => (
                      <TableCell key={c} align="right">
                        {categoryLabel(c)}
                      </TableCell>
                    ))}
                    <TableCell align="right">Expenses</TableCell>
                    <TableCell align="right">Payroll</TableCell>
                    <TableCell align="right">Net</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.map((r) => (
                    <TableRow key={r.hotelId} hover>
                      <TableCell>
                        <PropertyName name={r.name} />
                      </TableCell>
                      <TableCell align="right">{naira(r.income)}</TableCell>
                      {categories.map((c) => (
                        <TableCell key={c} align="right">
                          {naira(r.expensesByCategory?.[c])}
                        </TableCell>
                      ))}
                      <TableCell align="right">{naira(r.expenses)}</TableCell>
                      <TableCell align="right">{naira(r.payroll)}</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 600, color: r.net < 0 ? 'error.main' : undefined }}>
                        {naira(r.net)}
                      </TableCell>
                    </TableRow>
                  ))}
                  {rows.length > 1 && (
                    <TableRow sx={totalSx}>
                      <TableCell>All properties</TableCell>
                      <TableCell align="right">{naira(data.totals.income)}</TableCell>
                      {categories.map((c) => (
                        <TableCell key={c} align="right">
                          {naira(rows.reduce((t, r) => t + (Number(r.expensesByCategory?.[c]) || 0), 0))}
                        </TableCell>
                      ))}
                      <TableCell align="right">{naira(sum('expenses'))}</TableCell>
                      <TableCell align="right">{naira(sum('payroll'))}</TableCell>
                      <TableCell align="right" sx={{ color: Number(data.totals.net) < 0 ? 'error.main' : undefined }}>
                        {naira(data.totals.net)}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </SectionCard>
        </Stack>
      )}
    </GroupShell>
  );
};

export default GroupFinancePage;
