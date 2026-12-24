import { useState } from 'react';
import { Box, Button, Chip, CircularProgress, Container, Paper, Stack, Tab, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Tabs, TextField, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import Layout from '../../components/Layout';
import { useAuthStore } from '../../store/authStore';
import { MyFormLinkCard } from '../../components/sales/FormLinksPanel';
import { SALES_STATUSES, naira, salesService } from '../../services/sales.service';

/** Prospects by status. The super admin sees everyone's; a salesperson their own. */
const SalesPipelinePage = () => {
  const navigate = useNavigate();
  const isAdmin = useAuthStore((s) => s.user?.role === 'SUPER_ADMIN');
  const [status, setStatus] = useState<string>('ALL');
  const [q, setQ] = useState('');
  const { data, isLoading } = useQuery({
    queryKey: ['sales-profiles', status, q],
    queryFn: () => salesService.list({ status: status === 'ALL' ? undefined : status, q: q || undefined })
  });
  const counts: Record<string, number> = data?.counts ?? {};
  const total = Object.values(counts).reduce((s, n) => s + n, 0);
  const wonMonthly = (data?.profiles ?? []).filter((p: any) => p.status === 'WON').reduce((s: number, p: any) => s + (p.monthlyPrice || 0), 0);

  return (
    <Layout>
      <Container maxWidth="xl" sx={{ py: 3 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" alignItems={{ md: 'center' }} spacing={2} sx={{ mb: 2 }}>
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 700 }}>
              {isAdmin ? 'Sales pipeline' : 'My pipeline'}
            </Typography>
            <Typography color="text.secondary">
              {total} prospect{total === 1 ? '' : 's'}
              {status === 'WON' || status === 'ALL' ? ` · won ${naira(wonMonthly)}/month` : ''}
            </Typography>
          </Box>
          <Stack direction="row" spacing={1}>
            <TextField size="small" placeholder="Search hotel, contact, city" value={q} onChange={(e) => setQ(e.target.value)} />
            <Button variant="contained" onClick={() => navigate('/sales/new')}>
              New prospect
            </Button>
          </Stack>
        </Stack>
        {!isAdmin && <MyFormLinkCard />}

        <Tabs value={status} onChange={(_e, v) => setStatus(v)} variant="scrollable" sx={{ mb: 2 }}>
          <Tab value="ALL" label={`All (${total})`} />
          {SALES_STATUSES.map((s) => (
            <Tab key={s.value} value={s.value} label={`${s.label} (${counts[s.value] ?? 0})`} />
          ))}
        </Tabs>
        {isLoading ? (
          <CircularProgress />
        ) : (
          <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 2 }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Hotel</TableCell>
                  <TableCell>Contact</TableCell>
                  <TableCell>Plan</TableCell>
                  <TableCell align="right">Monthly</TableCell>
                  <TableCell>Status</TableCell>
                  {isAdmin && <TableCell>Salesperson</TableCell>}
                  <TableCell>Updated</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(data?.profiles ?? []).length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7}>
                      <Typography color="text.secondary" sx={{ py: 2 }}>
                        No prospects yet.
                      </Typography>
                    </TableCell>
                  </TableRow>
                )}
                {(data?.profiles ?? []).map((p: any) => {
                  const s = SALES_STATUSES.find((x) => x.value === p.status);
                  return (
                    <TableRow key={p.id} hover sx={{ cursor: 'pointer' }} onClick={() => navigate(`/sales/${p.id}`)}>
                      <TableCell>
                        <Typography sx={{ fontWeight: 600 }}>{p.hotelName}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          {[p.city, p.source === 'WEBSITE' ? 'Website' : null].filter(Boolean).join(' · ')}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        {p.contactName}
                        <Typography variant="caption" display="block" color="text.secondary">
                          {p.email || p.phone}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        {p.tier ? p.tier.charAt(0) + p.tier.slice(1).toLowerCase() : '—'}
                        {p.needsReview && <Chip size="small" color="warning" label="Review" sx={{ ml: 1 }} />}
                      </TableCell>
                      <TableCell align="right">{naira(p.monthlyPrice)}</TableCell>
                      <TableCell>
                        <Chip size="small" color={s?.color ?? 'default'} label={s?.label ?? p.status} />
                      </TableCell>
                      {isAdmin && <TableCell>{p.owner?.name ?? '—'}</TableCell>}
                      <TableCell>{new Date(p.updatedAt).toLocaleDateString()}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Container>
    </Layout>
  );
};

export default SalesPipelinePage;
