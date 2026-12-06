import { useEffect, useState } from 'react';
import { Alert, Box, Button, FormControlLabel, Paper, Stack, Switch, TextField, Typography } from '@mui/material';
import { api } from '../../services/api';
import { getApiErrorMessage } from '../../utils/apiError';

type FreeTrial = { enabled: boolean; days: number };

/**
 * The free trial for new businesses. On: a new business starts on trial and
 * its first paid period begins when the trial ends. Off: billing starts the
 * day the business is created. Businesses already on trial keep theirs.
 */
export default function FreeTrialCard() {
  const [saved, setSaved] = useState<FreeTrial | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [days, setDays] = useState('30');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  useEffect(() => {
    api
      .get('/admin/settings/free-trial')
      .then(({ data }) => {
        setSaved(data);
        setEnabled(data.enabled);
        setDays(String(data.days));
      })
      .catch((err) => setError(getApiErrorMessage(err, 'Could not load the free trial setting')));
  }, []);

  const dayCount = Number(days);
  const valid = Number.isInteger(dayCount) && dayCount >= 1 && dayCount <= 365;
  const changed = saved !== null && (saved.enabled !== enabled || (enabled && String(saved.days) !== days));

  const save = async () => {
    setBusy(true);
    setError('');
    setDone('');
    try {
      const { data } = await api.put('/admin/settings/free-trial', { enabled, ...(valid ? { days: dayCount } : {}) });
      setSaved(data);
      setDone(data.enabled ? `New businesses get a ${data.days}-day free trial.` : 'Free trial off: new businesses are billed from the day they are created.');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not save the free trial setting'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Paper variant="outlined" sx={{ p: 2.5, mb: 2, borderRadius: 2 }}>
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ md: 'center' }} justifyContent="space-between">
        <Box sx={{ maxWidth: 620 }}>
          <Typography variant="subtitle1" fontWeight={700}>
            Free trial for new businesses
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {enabled
              ? `On: each new business gets ${valid ? dayCount : '…'} days free, and its subscription starts counting when the trial ends.`
              : 'Off: new businesses start paying straight away; the first period runs from the day they are created.'}{' '}
            Businesses already on trial keep their trial.
          </Typography>
        </Box>
        <Stack direction="row" spacing={2} alignItems="center">
          <FormControlLabel
            control={<Switch checked={enabled} onChange={(e) => setEnabled(e.target.checked)} disabled={saved === null} />}
            label={enabled ? 'On' : 'Off'}
          />
          <TextField
            label="Trial days"
            type="number"
            size="small"
            value={days}
            onChange={(e) => setDays(e.target.value)}
            disabled={!enabled || saved === null}
            error={enabled && !valid}
            inputProps={{ min: 1, max: 365 }}
            sx={{ width: 120 }}
          />
          <Button variant="contained" onClick={() => void save()} disabled={busy || !changed || (enabled && !valid)}>
            Save
          </Button>
        </Stack>
      </Stack>
      {error && <Alert severity="error" sx={{ mt: 1.5 }}>{error}</Alert>}
      {done && <Alert severity="success" sx={{ mt: 1.5 }} onClose={() => setDone('')}>{done}</Alert>}
    </Paper>
  );
}
