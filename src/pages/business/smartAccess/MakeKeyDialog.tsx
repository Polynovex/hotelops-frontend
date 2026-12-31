import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  LinearProgress,
  MenuItem,
  TextField,
  Typography
} from '@mui/material';
import { Credential, Encoder, errorText, smartAccessApi } from '../../../services/smartAccess';

const LAST_ENCODER = 'hox.smartAccess.lastEncoder';
const POLL_MS = 1500;
const GIVE_UP_MS = 4 * 60_000;

type Phase = 'choose' | 'writing' | 'done' | 'failed';

/**
 * Make a key card at the front desk: choose the encoder, put a blank card on
 * it, press Make key, and wait while the lock system writes it. The card is
 * shown as made only once the lock system has confirmed it.
 */
const MakeKeyDialog = ({
  credential,
  mode,
  onClose
}: {
  credential: Credential | null;
  /** NEW: first card or a replacement (cancels earlier cards). DUPLICATE: an extra card. */
  mode: 'NEW' | 'DUPLICATE';
  onClose: (changed: boolean) => void;
}) => {
  const [encoders, setEncoders] = useState<Encoder[]>([]);
  const [encoderId, setEncoderId] = useState('');
  const [phase, setPhase] = useState<Phase>('choose');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const changed = useRef(false);

  const open = Boolean(credential);
  const replacing = mode === 'NEW' && credential?.status === 'ACTIVE';

  useEffect(() => {
    if (!credential) return undefined;
    changed.current = false;
    setMessage('');
    // A card already being made: follow it instead of starting another.
    setPhase(credential.pendingOperation?.startsWith('ENCODE') ? 'writing' : 'choose');
    setLoading(true);
    smartAccessApi
      .encoders()
      .then((list) => {
        const usable = list.filter((e) => e.isActive && e.provider === credential.lock.provider);
        setEncoders(usable);
        const last = localStorage.getItem(LAST_ENCODER);
        setEncoderId(usable.find((e) => e.id === last)?.id ?? usable[0]?.id ?? '');
      })
      .catch((err) => setMessage(errorText(err, 'Could not load the encoders.')))
      .finally(() => setLoading(false));
    if (credential.pendingOperation?.startsWith('ENCODE')) follow(credential.id, Date.now(), credential.cardCount);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [credential?.id]);

  const follow = (id: string, startedAt: number, cardsBefore: number) => {
    timer.current = setTimeout(async () => {
      try {
        const current = await smartAccessApi.credential(id);
        if (current.pendingOperation?.startsWith('ENCODE')) {
          if (Date.now() - startedAt > GIVE_UP_MS) {
            setPhase('failed');
            setMessage('No answer from the lock system yet. Check the card on the encoder, then refresh the list.');
            return;
          }
          follow(id, startedAt, cardsBefore);
          return;
        }
        changed.current = true;
        const made = current.status === 'ACTIVE' && !(current.lastError ?? '').startsWith('Card not made') && current.cardCount >= 1 && (mode === 'NEW' || current.cardCount > cardsBefore);
        if (made) {
          setPhase('done');
          setMessage(mode === 'DUPLICATE' ? `Duplicate card made. ${current.cardCount} cards work for this key.` : 'Card made. Give it to the guest.');
        } else {
          setPhase('failed');
          setMessage(current.lastError || 'The card was not made.');
        }
      } catch (err) {
        setPhase('failed');
        setMessage(errorText(err, 'Could not check the card.'));
      }
    }, POLL_MS);
  };

  const start = async () => {
    if (!credential || !encoderId) return;
    localStorage.setItem(LAST_ENCODER, encoderId);
    setPhase('writing');
    setMessage('');
    try {
      const started = await smartAccessApi.encode(credential.id, { encoderId, duplicate: mode === 'DUPLICATE' });
      changed.current = true;
      if (started.pendingOperation?.startsWith('ENCODE')) {
        follow(credential.id, Date.now(), credential.cardCount);
        return;
      }
      // Finished at once.
      const failed = (started.lastError ?? '').startsWith('Card not made');
      setPhase(failed ? 'failed' : 'done');
      setMessage(failed ? started.lastError ?? 'The card was not made.' : 'Card made. Give it to the guest.');
    } catch (err) {
      setPhase('failed');
      setMessage(errorText(err, 'The card could not be made.'));
    }
  };

  const close = () => {
    if (timer.current) clearTimeout(timer.current);
    onClose(changed.current);
  };

  const place = credential?.lock.room ? `Room ${credential.lock.room.roomNumber}` : credential?.lock.areaName || credential?.lock.name;
  const title = mode === 'DUPLICATE' ? 'Make a duplicate card' : replacing ? 'Make a new card' : 'Make key card';

  return (
    <Dialog open={open} onClose={phase === 'writing' ? undefined : close} maxWidth="xs" fullWidth>
      <DialogTitle>{title} · {place}</DialogTitle>
      <DialogContent>
        {phase === 'choose' && (
          <>
            <DialogContentText variant="body2" mb={2}>
              For {credential?.holderName || 'the guest'}, valid until {credential ? new Date(credential.validUntil).toLocaleString() : ''}.{' '}
              {mode === 'DUPLICATE'
                ? 'The cards already made keep working.'
                : replacing
                  ? 'A new card cancels the cards made before it.'
                  : 'Put a blank card on the encoder, then press Make key.'}
            </DialogContentText>
            {loading ? (
              <LinearProgress aria-label="Loading encoders" />
            ) : encoders.length === 0 ? (
              <Alert severity="warning">No encoder is set up for this lock system. A manager can add one under Devices → Encoders.</Alert>
            ) : (
              <TextField select fullWidth size="small" label="Encoder" value={encoderId} onChange={(e) => setEncoderId(e.target.value)}>
                {encoders.map((e) => (
                  <MenuItem key={e.id} value={e.id}>{e.name}{e.location ? ` · ${e.location}` : ''}</MenuItem>
                ))}
              </TextField>
            )}
          </>
        )}
        {phase === 'writing' && (
          <Box sx={{ py: 1 }}>
            <Typography variant="body2" mb={1.5}>Writing the card. Keep it on the encoder until this finishes.</Typography>
            <LinearProgress aria-label="Writing the card" />
          </Box>
        )}
        {phase === 'done' && <Alert severity="success">{message}</Alert>}
        {phase === 'failed' && <Alert severity="error">{message}</Alert>}
        {phase === 'choose' && message && <Alert severity="error" sx={{ mt: 2 }}>{message}</Alert>}
      </DialogContent>
      <DialogActions>
        {phase === 'choose' && (
          <>
            <Button onClick={close}>Cancel</Button>
            <Button variant="contained" disabled={!encoderId || loading} onClick={() => void start()}>
              {mode === 'DUPLICATE' ? 'Make duplicate' : 'Make key'}
            </Button>
          </>
        )}
        {phase === 'failed' && (
          <>
            <Button onClick={close}>Close</Button>
            <Button variant="contained" onClick={() => { setPhase('choose'); setMessage(''); }}>Try again</Button>
          </>
        )}
        {phase === 'done' && <Button variant="contained" onClick={close}>Done</Button>}
      </DialogActions>
    </Dialog>
  );
};

export default MakeKeyDialog;
