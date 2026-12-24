import { Alert, Box, Card, CardContent, CircularProgress, Container, Grid, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import Layout from '../../../components/Layout';
import { organizationService } from '../../../services/organization.service';
import GroupFilters, { naira, useGroupFilter } from './GroupFilters';

const departmentLabel: Record<string, string> = {
  ROOMS: 'Room revenue',
  RESTAURANT: 'Restaurant',
  BAR: 'Bar',
  FOOD_BEVERAGE: 'F&B',
  OTHER: 'Other'
};

const Kpi = ({ label, value, hint }: { label: string; value: string; hint?: string }) => (
  <Card variant="outlined" sx={{ borderRadius: 2, height: '100%' }}>
    <CardContent>
      <Typography variant="caption" color="text.secondary" sx={{ letterSpacing: '0.08em' }}>
        {label.toUpperCase()}
      </Typography>
      <Typography variant="h5" sx={{ fontWeight: 700, mt: 0.5 }}>
        {value}
      </Typography>
      {hint && (
        <Typography variant="caption" color="text.secondary">
          {hint}
        </Typography>
      )}
    </CardContent>
  </Card>
);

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
    <Layout>
      <Container maxWidth="xl" sx={{ py: 3 }}>
        <Typography variant="h4" sx={{ fontWeight: 700 }}>
          {data?.organization || 'Group'} overview
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 3 }}>
          All your properties together, and side by side.
        </Typography>
        <GroupFilters value={filter} onChange={setFilter} />
        {error && <Alert severity="error">{(error as Error).message}</Alert>}
        {isLoading && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
            <CircularProgress />
          </Box>
        )}
        {combined && (
          <>
            <Grid container spacing={2} sx={{ mb: 3 }}>
              <Grid item xs={6} md={3}>
                <Kpi label="Occupancy" value={`${combined.occupancyRate}%`} hint={`${combined.roomNightsSold} of ${combined.roomNightsAvailable} room nights`} />
              </Grid>
              <Grid item xs={6} md={3}>
                <Kpi label="ADR" value={naira(combined.adr)} hint="Average daily rate" />
              </Grid>
              <Grid item xs={6} md={3}>
                <Kpi label="RevPAR" value={naira(combined.revpar)} hint="Revenue per available room" />
              </Grid>
              <Grid item xs={6} md={3}>
                <Kpi label="Revenue" value={naira(combined.totalRevenue)} hint={`${combined.properties} properties · ${combined.rooms} rooms`} />
              </Grid>
              <Grid item xs={6} md={3}>
                <Kpi label="Payments received" value={naira(combined.paymentsReceived)} />
              </Grid>
              <Grid item xs={6} md={3}>
                <Kpi label="Expenses" value={naira(combined.expenses)} />
              </Grid>
              <Grid item xs={6} md={3}>
                <Kpi label="Owed by guests" value={naira(combined.guestBalances)} />
              </Grid>
              <Grid item xs={6} md={3}>
                <Kpi label="Owed to suppliers" value={naira(combined.supplierBalances)} />
              </Grid>
            </Grid>

            <Paper variant="outlined" sx={{ p: 2, mb: 3, borderRadius: 2 }}>
              <Typography variant="h6" sx={{ mb: 2 }}>
                Revenue, payments and expenses by property
              </Typography>
              <Box sx={{ height: 300 }}>
                <ResponsiveContainer>
                  <BarChart data={chart}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="name" />
                    <YAxis tickFormatter={(v) => `₦${(v / 1000).toFixed(0)}k`} />
                    <Tooltip formatter={(v: number) => naira(v)} />
                    <Legend />
                    <Bar dataKey="Revenue" fill="#2563eb" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Payments" fill="#10b981" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Expenses" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            </Paper>

            <Typography variant="h6" sx={{ mb: 1 }}>
              Side by side
            </Typography>
            <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 2 }}>
              <Table size="small">
                <TableHead>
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
                      <TableCell sx={{ fontWeight: 600 }}>{r.name}</TableCell>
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
                  <TableRow sx={{ '& td': { fontWeight: 700, borderTop: 2 } }}>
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
          </>
        )}
      </Container>
    </Layout>
  );
};

export default GroupDashboardPage;
