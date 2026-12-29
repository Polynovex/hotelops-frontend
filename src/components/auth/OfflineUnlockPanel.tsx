import React, { FormEvent, useEffect, useState } from 'react';
import { Alert, Button, Stack, TextField, Typography } from '@mui/material';
import CloudOffRounded from '@mui/icons-material/CloudOffRounded';
import { useAuthStore } from '../../store/authStore';
import { rememberForOfflineUnlock, unlockFailureMessage, unlockOffline } from '../../services/offlineUnlock';
import type { AuthUser } from '../../services/api';
import { desktopBridge } from '../../services/desktopBridge';

/**
 * False while the device has no connection. In the desktop app it also
 * follows the app's own check that the server answers, so office Wi-Fi with
 * no internet still offers the offline unlock.
 */
export const useOnline = () => {
  const [network, setNetwork] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  const [server, setServer] = useState(true);
  useEffect(() => {
    const up = () => setNetwork(true);
    const down = () => setNetwork(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    let unsubscribe: (() => void) | undefined;
    if (desktopBridge) {
      void desktopBridge.status().then((s) => setServer(s.online)).catch(() => undefined);
      unsubscribe = desktopBridge.onSyncStatus((s) => setServer(s.online));
    }
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
      unsubscribe?.();
    };
  }, []);
  return network && server;
};

const isUserCode = (value: string) => /^\d{5,6}$/.test(value.trim());

/**
 * After a successful online sign-in: save an encrypted copy of the profile so
 * this person can unlock this device offline for the next 24 hours, with what
 * they signed in with online: usercode + PIN, email + password, or — for
 * staff who have no PIN and sign in with the code alone — the code alone.
 * Offline never asks for more than online did.
 */
export const rememberSignIn = (identifier: string, secret: string | undefined, user: AuthUser) => {
  const key = secret || (isUserCode(identifier) ? identifier.trim() : '');
  if (!key) return;
  void rememberForOfflineUnlock(identifier.trim(), key, user);
};

const OfflineUnlockPanel: React.FC<{ onUnlocked: (user: AuthUser) => void }> = ({ onUnlocked }) => {
  const [identifier, setIdentifier] = useState('');
  const [secret, setSecret] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    // No PIN typed: staff without a PIN unlock with their code alone.
    const result = await unlockOffline<AuthUser>(identifier.trim(), secret || identifier.trim());
    setBusy(false);
    if (!result.ok) {
      setError(unlockFailureMessage(result));
      return;
    }
    useAuthStore.getState().unlockOffline(result.profile);
    onUnlocked(result.profile);
  };

  return (
    <Stack component="form" spacing={1.75} onSubmit={submit}>
      <Alert severity="warning" icon={<CloudOffRounded />}>
        You are offline. Signing in needs a connection, but if you signed in on this device in the last 24 hours you can unlock it with
        your usercode (and PIN, if you have one) or your email and password. Your work is saved here and syncs after you sign in online again.
      </Alert>
      {error && <Alert severity="error">{error}</Alert>}
      <TextField label="Usercode or email" value={identifier} onChange={(e) => setIdentifier(e.target.value)} autoFocus fullWidth />
      <TextField
        label="PIN or password"
        helperText="Leave empty if you sign in with your usercode alone"
        type="password"
        value={secret}
        onChange={(e) => setSecret(e.target.value)}
        fullWidth
      />
      <Button type="submit" variant="contained" size="large" disabled={busy || !identifier.trim() || (!secret && !isUserCode(identifier))}>
        {busy ? 'Unlocking…' : 'Unlock offline'}
      </Button>
      <Typography variant="caption" color="text.secondary">
        Five wrong attempts turn offline unlock off for you on this device.
      </Typography>
    </Stack>
  );
};

export default OfflineUnlockPanel;
