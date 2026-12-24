import { useState } from 'react';
import { Alert, Box, Button, CircularProgress, Container, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Layout from '../../../components/Layout';
import { organizationService } from '../../../services/organization.service';
import GroupFilters, { naira, useGroupFilter } from './GroupFilters';

/**
 * One payroll run for the whole group. Each person is paid once, by the
 * property that employs them, for approved hours worked at any branch; the
 * cost is then split by where those hours were worked.
 */
const GroupPayrollPage = () => {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useGroupFilter();
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const split = useQuery({
    queryKey: ['group-payroll-split', filter],
    queryFn: () => organizationService.payrollCostSplit(filter)
  });

  const run = async () => {
    setRunning(true);
    setError(null);
    try {
      const res = await organizationService.generatePayroll({ periodStart: filter.from, periodEnd: filter.to, properties: filter.properties });
      setResult(res);
      await queryClient.invalidateQueries({ queryKey: ['group-payroll-split'] });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payroll could not be generated');
    } finally {
      setRunning(false);
    }
  };

  const byProperty = Object.entries((split.data?.byProperty ?? {}) as Record<string, { name?: string; hours: number; cost: number }>);
  const people: any[] = split.data?.people ?? [];

  return (
    <Layout>
      <Container maxWidth="xl" sx={{ py: 3 }}>
        <Typography variant="h4" sx={{ fontWeight: 700 }}>
          Group payroll
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 3 }}>
          Staff who rotate between branches are paid once, by their home property, for HR-approved hours at any branch.
        </Typography>
        <GroupFilters value={filter} onChange={setFilter} />
        <Paper variant="outlined" sx={{ p: 2, mb: 3, borderRadius: 2, display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
          <Box sx={{ flex: 1, minWidth: 240 }}>
            <Typography sx={{ fontWeight: 600 }}>Generate payroll for {filter.from} to {filter.to}</Typography>
            <Typography variant="body2" color="text.secondary">
              Draft payslips are created at each property for HR to review and approve as usual.
            </Typography>
          </Box>
          <Button variant="contained" onClick={run} disabled={running}>
            {running ? <CircularProgress size={18} /> : 'Generate group payroll'}
          </Button>
        </Paper>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {result && (
          <Alert severity="success" sx={{ mb: 2 }}>
            {result.created} payslip{result.created === 1 ? '' : 's'} created, {result.skipped} skipped
            {result.byProperty?.length ? ` — ${result.byProperty.map((p: any) => `${p.name}: ${p.created}`).join(', ')}` : ''}
          </Alert>
        )}

        <Typography variant="h6" sx={{ mb: 1 }}>
          Cost by branch worked
        </Typography>
        {split.isLoading ? (
          <CircularProgress />
        ) : (
          <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 2, mb: 3 }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Property</TableCell>
                  <TableCell align="right">Approved hours</TableCell>
                  <TableCell align="right">Payroll cost</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {byProperty.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={3}>
                      <Typography variant="body2" color="text.secondary">
                        No approved hours in this period.
                      </Typography>
                    </TableCell>
                  </TableRow>
                )}
                {byProperty.map(([id, row]) => (
                  <TableRow key={id}>
                    <TableCell>{row.name || id}</TableCell>
                    <TableCell align="right">{row.hours}</TableCell>
                    <TableCell align="right">{naira(row.cost)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}

        {people.length > 0 && (
          <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 2 }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Staff</TableCell>
                  <TableCell>Employed by</TableCell>
                  <TableCell align="right">Hours</TableCell>
                  <TableCell align="right">Pay</TableCell>
                  <TableCell>Where they worked</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {people.map((p) => (
                  <TableRow key={p.staffId}>
                    <TableCell>{p.name}</TableCell>
                    <TableCell>{p.employedBy}</TableCell>
                    <TableCell align="right">{p.totalHours}</TableCell>
                    <TableCell align="right">{naira(p.payrollCost)}</TableCell>
                    <TableCell>
                      {p.byProperty.map((b: any) => `${b.name}: ${b.hours}h (${naira(b.cost)})`).join(' · ')}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Container>
    </Layout>
  );
};

export default GroupPayrollPage;
