import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography
} from '@mui/material';
import ContentCopyRounded from '@mui/icons-material/ContentCopyRounded';
import OpenInNewRounded from '@mui/icons-material/OpenInNewRounded';
import RefreshRounded from '@mui/icons-material/RefreshRounded';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FormLink, salesService } from '../../services/sales.service';
import { copyText } from '../../utils/copyText';

const copy = copyText;

const useLinkActions = (setNote: (n: { type: 'success' | 'error' | 'info'; text: string } | null) => void) => {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['sales-form-links'] });
  return {
    copyLink: async (link: FormLink) => {
      const url = salesService.formLinkUrl(link.path);
      const ok = await copy(url);
      setNote(
        ok
          ? { type: 'success', text: 'Link copied. Paste it into WhatsApp, email or a text message.' }
          : { type: 'error', text: `Your browser blocked copying. Select this link and copy it by hand: ${url}` }
      );
    },
    toggle: async (link: FormLink, isActive: boolean) => {
      await salesService.updateFormLink(link.id, { isActive });
      await refresh();
    },
    regenerate: async (link: FormLink) => {
      if (!window.confirm('Make a new address for this form? The old link will stop working for everyone who has it.')) return;
      await salesService.regenerateFormLink(link.id);
      await refresh();
      setNote({ type: 'info', text: 'New link made. The old one no longer works.' });
    },
    refresh
  };
};

/** A salesperson's own reusable profiling link, shown on their pipeline. */
export const MyFormLinkCard = () => {
  const [note, setNote] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const { data, isLoading } = useQuery({ queryKey: ['sales-form-links'], queryFn: salesService.formLinks });
  const actions = useLinkActions(setNote);
  const link = data?.links?.[0];
  if (isLoading) return null;
  if (!link) return null;
  const url = salesService.formLinkUrl(link.path);

  return (
    <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, mb: 2 }} data-testid="my-form-link">
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ md: 'center' }} justifyContent="space-between">
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontWeight: 700 }}>My profiling form link</Typography>
          <Typography variant="body2" color="text.secondary">
            Share it with hotels or fill it in yourself on a visit. Every submission is priced and lands in your pipeline. {link.submissions} so far.
          </Typography>
          <Typography variant="body2" sx={{ mt: 0.5, fontFamily: 'monospace', wordBreak: 'break-all', opacity: link.isActive ? 1 : 0.5 }}>
            {url}
          </Typography>
        </Box>
        <Stack direction="row" spacing={1} alignItems="center" sx={{ flexShrink: 0 }}>
          <Button variant="contained" startIcon={<ContentCopyRounded />} onClick={() => actions.copyLink(link)} disabled={!link.isActive}>
            Copy link
          </Button>
          <Tooltip title="Open the form">
            <span>
              <IconButton href={url} target="_blank" rel="noopener" disabled={!link.isActive}>
                <OpenInNewRounded />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="New address (the old link stops working)">
            <IconButton onClick={() => actions.regenerate(link)}>
              <RefreshRounded />
            </IconButton>
          </Tooltip>
          <Tooltip title={link.isActive ? 'Switch the link off' : 'Switch the link on'}>
            <Switch checked={link.isActive} onChange={(e) => actions.toggle(link, e.target.checked)} />
          </Tooltip>
        </Stack>
      </Stack>
      {note && (
        <Alert severity={note.type} sx={{ mt: 1.5 }} onClose={() => setNote(null)}>
          {note.text}
        </Alert>
      )}
    </Paper>
  );
};

/** Super admin: every form link, and new ones for salespeople or partners without an account. */
export const FormLinksAdmin = ({ team }: { team: Array<{ id: string; firstName: string; lastName: string }> }) => {
  const [note, setNote] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [form, setForm] = useState({ label: '', ownerId: '', partnerName: '', partnerEmail: '' });
  const [busy, setBusy] = useState(false);
  const { data, isLoading } = useQuery({ queryKey: ['sales-form-links'], queryFn: salesService.formLinks });
  const actions = useLinkActions(setNote);

  const create = async () => {
    setBusy(true);
    try {
      const link = await salesService.createFormLink({
        label: form.label,
        ownerId: form.ownerId || null,
        partnerName: form.partnerName || undefined,
        partnerEmail: form.partnerEmail || undefined
      });
      await actions.refresh();
      setForm({ label: '', ownerId: '', partnerName: '', partnerEmail: '' });
      const url = salesService.formLinkUrl(link.path);
      const ok = await copy(url);
      setNote({ type: 'success', text: `Link “${link.label}” made${ok ? ' and copied' : ''}: ${url}` });
    } catch (e: any) {
      setNote({ type: 'error', text: e?.response?.data?.error === 'VALIDATION' ? 'Check the name and email.' : 'Could not make the link.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Stack spacing={2}>
      <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
        <Typography variant="h6">New form link</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
          A reusable link to the hotel profiling form. Anyone with it can profile a hotel without signing in; each submission is priced and added to the
          pipeline, credited to the owner you pick (or unassigned, for a partner).
        </Typography>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
          <TextField size="small" label="Link name" placeholder="e.g. Abuja hotel association" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} sx={{ flex: 1 }} />
          <TextField select size="small" label="Credit to" value={form.ownerId} onChange={(e) => setForm({ ...form, ownerId: e.target.value })} sx={{ minWidth: 180 }}>
            <MenuItem value="">Nobody (partner)</MenuItem>
            {team.map((u) => (
              <MenuItem key={u.id} value={u.id}>
                {u.firstName} {u.lastName}
              </MenuItem>
            ))}
          </TextField>
          <TextField size="small" label="Partner name" value={form.partnerName} onChange={(e) => setForm({ ...form, partnerName: e.target.value })} />
          <TextField size="small" label="Partner email" value={form.partnerEmail} onChange={(e) => setForm({ ...form, partnerEmail: e.target.value })} />
          <Button variant="contained" onClick={create} disabled={busy || form.label.trim().length < 2}>
            Make link
          </Button>
        </Stack>
      </Paper>
      {note && (
        <Alert severity={note.type} onClose={() => setNote(null)}>
          {note.text}
        </Alert>
      )}
      <Paper variant="outlined" sx={{ borderRadius: 2, overflowX: 'auto' }}>
        {isLoading ? (
          <Box sx={{ p: 3 }}>
            <CircularProgress size={24} />
          </Box>
        ) : (
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Link</TableCell>
                <TableCell>Credited to</TableCell>
                <TableCell align="right">Submissions</TableCell>
                <TableCell>Last used</TableCell>
                <TableCell align="right">Actions</TableCell>
                <TableCell align="right">On</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {(data?.links ?? []).map((link) => (
                <TableRow key={link.id}>
                  <TableCell>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {link.label}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace', textTransform: 'none', letterSpacing: 0, wordBreak: 'break-all', userSelect: 'all' }}>
                      {salesService.formLinkUrl(link.path)}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    {link.owner?.name ?? (link.partnerName ? <Chip size="small" label={`Partner: ${link.partnerName}`} /> : <Chip size="small" label="Unassigned" />)}
                  </TableCell>
                  <TableCell align="right">{link.submissions}</TableCell>
                  <TableCell>{link.lastUsedAt ? new Date(link.lastUsedAt).toLocaleDateString() : '—'}</TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                    <Tooltip title="Copy link">
                      <span>
                        <IconButton size="small" onClick={() => actions.copyLink(link)} disabled={!link.isActive}>
                          <ContentCopyRounded fontSize="small" />
                        </IconButton>
                      </span>
                    </Tooltip>
                    <Tooltip title="New address (the old link stops working)">
                      <IconButton size="small" onClick={() => actions.regenerate(link)}>
                        <RefreshRounded fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                  <TableCell align="right">
                    <Switch size="small" checked={link.isActive} onChange={(e) => actions.toggle(link, e.target.checked)} />
                  </TableCell>
                </TableRow>
              ))}
              {(data?.links ?? []).length === 0 && (
                <TableRow>
                  <TableCell colSpan={6}>
                    <Typography color="text.secondary">No links yet. Salespeople get one automatically the first time they open their pipeline.</Typography>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        )}
      </Paper>
    </Stack>
  );
};
