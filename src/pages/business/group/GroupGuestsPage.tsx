import { useEffect, useState } from 'react';
import { Box, Button, Chip, CircularProgress, InputAdornment, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { useSnackbar } from 'notistack';
import SearchRounded from '@mui/icons-material/SearchRounded';
import PeopleOutline from '@mui/icons-material/PeopleOutline';
import PersonSearchOutlined from '@mui/icons-material/PersonSearchOutlined';
import { organizationService } from '../../../services/organization.service';
import { EmptyNote, GroupShell, headSx, PropertyName, SectionCard } from './GroupUi';

const initials = (name: string) =>
  String(name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');

/**
 * Shared guest profiles: find a guest who stayed at any property you can
 * reach, and bring their profile into the one you are working at.
 */
const GroupGuestsPage = () => {
  const { enqueueSnackbar } = useSnackbar();
  const [q, setQ] = useState('');
  const [guests, setGuests] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [copying, setCopying] = useState<string | null>(null);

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
        enqueueSnackbar(err instanceof Error ? err.message : 'Search failed', { variant: 'error' });
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [q, enqueueSnackbar]);

  const copy = async (id: string) => {
    setCopying(id);
    try {
      const res = await organizationService.copyGuest(id);
      enqueueSnackbar(res.copied ? `${res.profile.name} is now on this property's guest list.` : `${res.profile.name} is already on this property's guest list.`, {
        variant: 'success'
      });
      setGuests((list) => list.map((g) => (g.id === id ? { ...g, copiedHere: true } : g)));
    } catch (err) {
      enqueueSnackbar(err instanceof Error ? err.message : 'Could not copy the profile', { variant: 'error' });
    } finally {
      setCopying(null);
    }
  };

  const searching = q.trim().length >= 2;

  return (
    <GroupShell
      title="Guests across properties"
      subtitle="Find a guest who has stayed at any property you can reach, and bring their profile into the one you are working at."
    >
      <SectionCard
        icon={PersonSearchOutlined}
        title="Search guests"
        subtitle="By name, email or phone, across every property you can reach."
      >
        <Box sx={{ p: 2.5, pb: searching ? 1 : 2.5 }}>
          <TextField
            fullWidth
            autoFocus
            placeholder="Name, email or phone"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRounded />
                </InputAdornment>
              ),
              endAdornment: loading ? (
                <InputAdornment position="end">
                  <CircularProgress size={18} />
                </InputAdornment>
              ) : undefined
            }}
          />
        </Box>

        {!searching ? (
          <EmptyNote icon={PeopleOutline} title="Type at least two letters to search" hint="Guests already at this property show as such; others can be copied here in one click." />
        ) : !loading && guests.length === 0 ? (
          <EmptyNote icon={PeopleOutline} title="No guests found" hint="Try another spelling, an email address or a phone number." />
        ) : (
          guests.length > 0 && (
            <TableContainer>
              <Table size="small">
                <TableHead sx={headSx}>
                  <TableRow>
                    <TableCell>Guest</TableCell>
                    <TableCell>Contact</TableCell>
                    <TableCell>Stayed at</TableCell>
                    <TableCell align="right">Action</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {guests.map((g) => (
                    <TableRow key={`${g.kind ?? 'GUEST'}-${g.id}`} hover>
                      <TableCell>
                        <Stack direction="row" spacing={1.5} alignItems="center">
                          <Box
                            sx={{
                              width: 32,
                              height: 32,
                              borderRadius: '50%',
                              bgcolor: 'action.selected',
                              display: 'grid',
                              placeItems: 'center',
                              fontSize: 13,
                              fontWeight: 700,
                              flexShrink: 0
                            }}
                          >
                            {initials(g.name)}
                          </Box>
                          <Box>
                            <Typography sx={{ fontWeight: 600 }}>{g.name}</Typography>
                            <Stack direction="row" spacing={0.5} alignItems="center">
                              {g.kind === 'PROFILE' && <Chip size="small" variant="outlined" label={({ GROUP: 'Group', TRAVEL_AGENT: 'Travel agent', SOURCE: 'Source', COMPANY: 'Company' } as Record<string, string>)[g.profileType] ?? 'Profile'} />}
                              {g.kind === 'GUEST' && g.stayCount > 0 && (
                                <Typography variant="caption" color="text.secondary">
                                  {g.stayCount} {g.stayCount === 1 ? 'stay' : 'stays'}
                                </Typography>
                              )}
                              {g.vipLevel && g.vipLevel !== 'NONE' && <Chip size="small" color="primary" variant="outlined" label={g.vipLevel} />}
                              {g.isBlacklisted && <Chip size="small" color="error" label="Blacklisted" />}
                            </Stack>
                          </Box>
                        </Stack>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">{g.email || g.phone || '—'}</Typography>
                        {g.email && g.phone && (
                          <Typography variant="caption" color="text.secondary">
                            {g.phone}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>
                        <PropertyName name={g.property} />
                      </TableCell>
                      <TableCell align="right">
                        {g.atActiveProperty ? (
                          <Chip size="small" color="success" variant="outlined" label="At this property" />
                        ) : g.copiedHere || g.alreadyHere ? (
                          <Chip size="small" color="success" variant="outlined" label="Already here" />
                        ) : (
                          <Button size="small" variant="outlined" disabled={copying !== null} onClick={() => copy(g.id)}>
                            {copying === g.id ? 'Copying…' : 'Use here'}
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )
        )}
      </SectionCard>
    </GroupShell>
  );
};

export default GroupGuestsPage;
