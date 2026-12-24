import { Alert, Box, CircularProgress, Container, Grid, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import Layout from '../../../components/Layout';
import { organizationService } from '../../../services/organization.service';
import GroupFilters, { naira, useGroupFilter } from './GroupFilters';

/** Consolidated income and spending, by property and by month. */
const GroupFinancePage = () => {
  const [filter, setFilter] = useGroupFilter();
  const { data, isLoading, error } = useQuery({
    queryKey: ['group-finance', filter],
    queryFn: () => organizationService.finance(filter)
  });
  const rows: any[] = data?.byProperty ?? [];
  const categories = Array.from(new Set(rows.flatMap((r) => Object.keys(r.expensesByCategory || {}))));

  return (
    <Layout>
      <Container maxWidth="xl" sx={{ py: 3 }}>
        <Typography variant="h4" sx={{ fontWeight: 700 }}>
          Group finance
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 3 }}>
          Payments received, expenses and approved payroll across your properties.
        </Typography>
        <GroupFilters value={filter} onChange={setFilter} />
        {error && <Alert severity="error">{(error as Error).message}</Alert>}
        {isLoading && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
            <CircularProgress />
          </Box>
        )}
        {data && (
          <>
            <Grid container spacing={2} sx={{ mb: 3 }}>
              {[
                ['Income', data.totals.income],
                ['Expenses', data.totals.expenses],
                ['Payroll', data.totals.payroll],
                ['Net', data.totals.net]
              ].map(([label, value]) => (
                <Grid item xs={6} md={3} key={label as string}>
                  <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                    <Typography variant="caption" color="text.secondary">
                      {String(label).toUpperCase()}
                    </Typography>
                    <Typography variant="h5" sx={{ fontWeight: 700, color: label === 'Net' && Number(value) < 0 ? 'error.main' : undefined }}>
                      {naira(value as number)}
                    </Typography>
                  </Paper>
                </Grid>
              ))}
            </Grid>

            {data.byMonth.length > 0 && (
              <Paper variant="outlined" sx={{ p: 2, mb: 3, borderRadius: 2 }}>
                <Typography variant="h6" sx={{ mb: 2 }}>
                  By month
                </Typography>
                <Box sx={{ height: 280 }}>
                  <ResponsiveContainer>
                    <LineChart data={data.byMonth}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="month" />
                      <YAxis tickFormatter={(v) => `₦${(v / 1000).toFixed(0)}k`} />
                      <Tooltip formatter={(v: number) => naira(v)} />
                      <Legend />
                      <Line dataKey="income" name="Income" stroke="#10b981" strokeWidth={2} />
                      <Line dataKey="expenses" name="Expenses" stroke="#f59e0b" strokeWidth={2} />
                      <Line dataKey="payroll" name="Payroll" stroke="#6366f1" strokeWidth={2} />
                      <Line dataKey="net" name="Net" stroke="#2563eb" strokeWidth={2} strokeDasharray="4 3" />
                    </LineChart>
                  </ResponsiveContainer>
                </Box>
              </Paper>
            )}

            <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 2 }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Property</TableCell>
                    <TableCell align="right">Income</TableCell>
                    {categories.map((c) => (
                      <TableCell key={c} align="right">
                        {c.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (x) => x.toUpperCase())}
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
                      <TableCell sx={{ fontWeight: 600 }}>{r.name}</TableCell>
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
                </TableBody>
              </Table>
            </TableContainer>
          </>
        )}
      </Container>
    </Layout>
  );
};

export default GroupFinancePage;
