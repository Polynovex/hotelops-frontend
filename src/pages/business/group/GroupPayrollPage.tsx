import { useState } from 'react';
import { Alert, Button, Chip, CircularProgress, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow } from '@mui/material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { format, parseISO } from 'date-fns';
import PlaylistAddCheckRounded from '@mui/icons-material/PlaylistAddCheckRounded';
import ApartmentOutlined from '@mui/icons-material/ApartmentOutlined';
import PeopleOutline from '@mui/icons-material/PeopleOutline';
import ScheduleOutlined from '@mui/icons-material/ScheduleOutlined';
import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import SwapHorizRounded from '@mui/icons-material/SwapHorizRounded';
import LogoLoader from '../../../components/LogoLoader';
import ConfirmationDialog from '../../../components/common/ConfirmationDialog';
import { MetricCard, MetricGrid } from '../../../components/dashboard';
import { organizationService } from '../../../services/organization.service';
import GroupFilters, { naira, useGroupFilter } from './GroupFilters';
import { EmptyNote, GroupShell, headSx, PropertyName, SectionCard, totalSx } from './GroupUi';

const day = (ymd: string) => {
  try {
    return format(parseISO(ymd), 'd MMM yyyy');
  } catch {
    return ymd;
  }
};

/**
 * One payroll run for the whole group. Each person is paid once, by the
 * property that employs them, for approved hours worked at any branch; the
 * cost is then split by where those hours were worked.
 */
const GroupPayrollPage = () => {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useGroupFilter();
  const [running, setRunning] = useState(false);
  const [confirming, setConfirming] = useState(false);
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
  const totalHours = byProperty.reduce((t, [, r]) => t + (Number(r.hours) || 0), 0);
  const totalCost = byProperty.reduce((t, [, r]) => t + (Number(r.cost) || 0), 0);
  const rotating = people.filter((p) => (p.byProperty?.length ?? 0) > 1).length;

  return (
    <GroupShell
      title="Group payroll"
      subtitle="Staff who rotate between branches are paid once, by their home property, for HR-approved hours at any branch."
      actions={
        <Button variant="contained" startIcon={running ? <CircularProgress size={16} color="inherit" /> : <PlaylistAddCheckRounded />} onClick={() => setConfirming(true)} disabled={running}>
          {running ? 'Generating…' : 'Generate group payroll'}
        </Button>
      }
    >
      <GroupFilters value={filter} onChange={setFilter} />
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      {result && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setResult(null)}>
          {result.created} payslip{result.created === 1 ? '' : 's'} created, {result.skipped} skipped
          {result.byProperty?.length ? `: ${result.byProperty.map((p: any) => `${p.name} ${p.created}`).join(', ')}` : ''}. HR reviews and approves them at each property as usual.
        </Alert>
      )}

      {split.isLoading ? (
        <LogoLoader inline minHeight={200} label="Loading approved hours" />
      ) : (
        <Stack spacing={3}>
          <MetricGrid>
            <MetricCard label="Payroll cost" value={naira(totalCost)} caption={`${day(filter.from)} – ${day(filter.to)}`} icon={BadgeOutlined} tone="primary" />
            <MetricCard label="Approved hours" value={totalHours.toLocaleString('en-NG')} icon={ScheduleOutlined} />
            <MetricCard label="Staff paid" value={people.length} icon={PeopleOutline} />
            <MetricCard label="Worked at more than one branch" value={rotating} icon={SwapHorizRounded} />
          </MetricGrid>

          <SectionCard icon={ApartmentOutlined} title="Cost by branch worked" subtitle="Where the approved hours were worked, whichever property employs the person.">
            {byProperty.length === 0 ? (
              <EmptyNote icon={ScheduleOutlined} title="No approved hours in this period" hint="Hours appear here once HR approves attendance at each property." />
            ) : (
              <TableContainer>
                <Table size="small">
                  <TableHead sx={headSx}>
                    <TableRow>
                      <TableCell>Property</TableCell>
                      <TableCell align="right">Approved hours</TableCell>
                      <TableCell align="right">Payroll cost</TableCell>
                      <TableCell align="right">Share</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {byProperty.map(([id, row]) => (
                      <TableRow key={id} hover>
                        <TableCell>
                          <PropertyName name={row.name || id} />
                        </TableCell>
                        <TableCell align="right">{row.hours}</TableCell>
                        <TableCell align="right">{naira(row.cost)}</TableCell>
                        <TableCell align="right">{totalCost ? `${Math.round((row.cost / totalCost) * 100)}%` : '—'}</TableCell>
                      </TableRow>
                    ))}
                    {byProperty.length > 1 && (
                      <TableRow sx={totalSx}>
                        <TableCell>All properties</TableCell>
                        <TableCell align="right">{totalHours}</TableCell>
                        <TableCell align="right">{naira(totalCost)}</TableCell>
                        <TableCell align="right">100%</TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </SectionCard>

          {people.length > 0 && (
            <SectionCard icon={PeopleOutline} title="Staff" subtitle="Each person, the property that pays them, and where they worked.">
              <TableContainer>
                <Table size="small">
                  <TableHead sx={headSx}>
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
                      <TableRow key={p.staffId} hover>
                        <TableCell sx={{ fontWeight: 600 }}>{p.name}</TableCell>
                        <TableCell>{p.employedBy}</TableCell>
                        <TableCell align="right">{p.totalHours}</TableCell>
                        <TableCell align="right">{naira(p.payrollCost)}</TableCell>
                        <TableCell>
                          <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                            {p.byProperty.map((b: any) => (
                              <Chip key={b.name} size="small" variant="outlined" label={`${b.name}: ${b.hours}h · ${naira(b.cost)}`} />
                            ))}
                          </Stack>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </SectionCard>
          )}
        </Stack>
      )}

      <ConfirmationDialog
        open={confirming}
        title="Generate group payroll?"
        message={`Draft payslips are created at each property for ${day(filter.from)} to ${day(filter.to)}${
          filter.properties.length ? ` (${filter.properties.length} selected propert${filter.properties.length === 1 ? 'y' : 'ies'})` : ''
        }. Nothing is paid until HR approves them at each property.`}
        confirmLabel="Generate"
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          void run();
        }}
      />
    </GroupShell>
  );
};

export default GroupPayrollPage;
