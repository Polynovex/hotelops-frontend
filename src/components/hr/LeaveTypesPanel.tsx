import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Paper,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { hrService, type LeaveTypeConfig } from '../../services/hr.service';
import { getApiErrorMessage } from '../../utils/apiError';

type Draft = { id?: string; name: string; daysPerYear: string; isPaid: boolean };

/**
 * The hotel's leave types and how many days a year each staff member gets of
 * each. Approved leave draws down that type's days for the year; staff cannot
 * ask for more than is left. A type is switched off rather than deleted, so
 * past requests keep their name.
 */
export default function LeaveTypesPanel({ onChanged }: { onChanged?: (message: string) => void }) {
  const [types, setTypes] = useState<LeaveTypeConfig[] | null>(null);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [dialogError, setDialogError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setTypes(await hrService.listLeaveTypes());
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not load leave types'));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async () => {
    if (!draft) return;
    const days = Number(draft.daysPerYear);
    if (!draft.name.trim()) return setDialogError('Give the leave type a name.');
    if (!Number.isFinite(days) || days < 0 || days > 366) return setDialogError('Days a year must be between 0 and 366.');
    setBusy(true);
    setDialogError('');
    try {
      if (draft.id) await hrService.updateLeaveType(draft.id, { name: draft.name.trim(), daysPerYear: days, isPaid: draft.isPaid });
      else await hrService.createLeaveType({ name: draft.name.trim(), daysPerYear: days, isPaid: draft.isPaid });
      onChanged?.(draft.id ? `${draft.name.trim()} updated` : `${draft.name.trim()} added`);
      setDraft(null);
      await load();
    } catch (err) {
      setDialogError(getApiErrorMessage(err, 'Could not save the leave type'));
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (type: LeaveTypeConfig) => {
    try {
      await hrService.updateLeaveType(type.id, { isActive: !type.isActive });
      onChanged?.(`${type.name} ${type.isActive ? 'switched off' : 'switched on'}`);
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not update the leave type'));
    }
  };

  return (
    <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2, mb: 3 }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} spacing={1} sx={{ mb: 1.5 }}>
        <Box>
          <Typography variant="h6" fontWeight={700}>
            Leave types
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Days each staff member gets a year. Approved leave reduces that type's days until they are used up.
          </Typography>
        </Box>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => { setDialogError(''); setDraft({ name: '', daysPerYear: '', isPaid: true }); }}>
          Add leave type
        </Button>
      </Stack>
      {error && (
        <Alert severity="error" sx={{ mb: 1.5 }} onClose={() => setError('')}>
          {error}
        </Alert>
      )}
      <Box sx={{ overflowX: 'auto' }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Leave type</TableCell>
              <TableCell align="right">Days a year</TableCell>
              <TableCell>Pay</TableCell>
              <TableCell>In use</TableCell>
              <TableCell align="right" />
            </TableRow>
          </TableHead>
          <TableBody>
            {(types ?? []).map((type) => (
              <TableRow key={type.id} sx={{ opacity: type.isActive ? 1 : 0.55 }}>
                <TableCell sx={{ fontWeight: 600 }}>{type.name}</TableCell>
                <TableCell align="right">{type.daysPerYear}</TableCell>
                <TableCell>{type.isPaid ? 'Paid' : 'Unpaid'}</TableCell>
                <TableCell>
                  <Switch size="small" checked={type.isActive} onChange={() => void toggle(type)} inputProps={{ 'aria-label': `${type.name} in use` }} />
                </TableCell>
                <TableCell align="right">
                  <Button size="small" onClick={() => { setDialogError(''); setDraft({ id: type.id, name: type.name, daysPerYear: String(type.daysPerYear), isPaid: type.isPaid }); }}>
                    Edit
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {types && types.length === 0 && (
              <TableRow>
                <TableCell colSpan={5}>
                  <Typography variant="body2" color="text.secondary">No leave types yet.</Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Box>

      <Dialog open={Boolean(draft)} onClose={() => setDraft(null)} fullWidth maxWidth="xs">
        <DialogTitle>{draft?.id ? 'Edit leave type' : 'Add leave type'}</DialogTitle>
        <DialogContent>
          {draft && (
            <Stack spacing={2} sx={{ pt: 1 }}>
              {dialogError && <Alert severity="error">{dialogError}</Alert>}
              <TextField label="Name" placeholder="e.g. Exam leave" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} fullWidth autoFocus />
              <TextField
                label="Days a year"
                type="number"
                inputProps={{ min: 0, max: 366, step: 0.5 }}
                value={draft.daysPerYear}
                onChange={(e) => setDraft({ ...draft, daysPerYear: e.target.value })}
                helperText="Each staff member's allowance of this leave per calendar year"
                fullWidth
              />
              <FormControlLabel control={<Switch checked={draft.isPaid} onChange={(e) => setDraft({ ...draft, isPaid: e.target.checked })} />} label={draft.isPaid ? 'Paid leave' : 'Unpaid leave'} />
              {draft.id && (
                <Typography variant="caption" color="text.secondary">
                  Changing the days applies to this year's balances straight away; leave already approved stays approved.
                </Typography>
              )}
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDraft(null)}>Cancel</Button>
          <Button variant="contained" disabled={busy} onClick={() => void save()}>
            Save
          </Button>
        </DialogActions>
      </Dialog>
    </Paper>
  );
}
