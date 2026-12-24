import { useEffect, useState } from 'react';
import { Alert, Button, Chip, CircularProgress, Container, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from '@mui/material';
import Layout from '../../../components/Layout';
import { organizationService } from '../../../services/organization.service';

/**
 * Shared guest profiles: find a guest who stayed at any property you can
 * reach, and bring their profile into the one you are working at.
 */
const GroupGuestsPage = () => {
  const [q, setQ] = useState('');
  const [guests, setGuests] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (q.trim().length < 2) {
      setGuests([]);
      return;
    }
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await organizationService.searchGuests(q.trim());
        setGuests(res.guests ?? []);
      } catch (err) {
        setMessage({ type: 'error', text: err instanceof Error ? err.message : 'Search failed' });
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [q]);

  const copy = async (id: string) => {
    setMessage(null);
    try {
      const res = await organizationService.copyGuest(id);
      setMessage({ type: 'success', text: res.copied ? `${res.profile.name} is now on this property's guest list.` : `${res.profile.name} is already on this property's guest list.` });
      setGuests((list) => list.map((g) => (g.id === id ? { ...g, copiedHere: true } : g)));
    } catch (err) {
      setMessage({ type: 'error', text: err instanceof Error ? err.message : 'Could not copy the profile' });
    }
  };

  return (
    <Layout>
      <Container maxWidth="lg" sx={{ py: 3 }}>
        <Typography variant="h4" sx={{ fontWeight: 700 }}>
          Guests across properties
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 3 }}>
          Search every property you can reach by name, email or phone. Use a guest here to copy their profile into this property.
        </Typography>
        <TextField fullWidth autoFocus placeholder="Name, email or phone" value={q} onChange={(e) => setQ(e.target.value)} sx={{ mb: 2 }} />
        {message && (
          <Alert severity={message.type} sx={{ mb: 2 }}>
            {message.text}
          </Alert>
        )}
        {loading && <CircularProgress size={22} />}
        {guests.length > 0 && (
          <TableContainer component={Paper} variant="outlined" sx={{ borderRadius: 2 }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Guest</TableCell>
                  <TableCell>Contact</TableCell>
                  <TableCell>Property</TableCell>
                  <TableCell />
                </TableRow>
              </TableHead>
              <TableBody>
                {guests.map((g) => (
                  <TableRow key={g.id}>
                    <TableCell>
                      {g.name}
                      {g.vipLevel && g.vipLevel !== 'NONE' && <Chip size="small" label={g.vipLevel} sx={{ ml: 1 }} />}
                      {g.isBlacklisted && <Chip size="small" color="error" label="Blacklisted" sx={{ ml: 1 }} />}
                    </TableCell>
                    <TableCell>{[g.email, g.phone].filter(Boolean).join(' · ')}</TableCell>
                    <TableCell>{g.property}</TableCell>
                    <TableCell align="right">
                      {g.atActiveProperty || g.copiedHere ? (
                        <Chip size="small" label="At this property" />
                      ) : (
                        <Button size="small" onClick={() => copy(g.id)}>
                          Use here
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
        {!loading && q.trim().length >= 2 && guests.length === 0 && <Typography color="text.secondary">No guests found.</Typography>}
      </Container>
    </Layout>
  );
};

export default GroupGuestsPage;
