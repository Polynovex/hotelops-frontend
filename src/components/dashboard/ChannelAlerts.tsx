import { useEffect, useState } from 'react';
import { Alert, Button, Stack } from '@mui/material';
import { format } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { channelCalendars, useChannelPermissions } from '../../services/channelCalendars';

/**
 * Dashboard notices from channel sync: possible double bookings and channel
 * calendars that cannot be read (for whoever can see channel integrations),
 * and stays sold on a channel that start today (for the desk, which books
 * the guest in). Shows nothing when there is nothing to act on, and stays
 * quiet if the request fails: the dashboard is not the place for that error.
 */
export default function ChannelAlerts() {
  const navigate = useNavigate();
  const perms = useChannelPermissions();
  const [conflicts, setConflicts] = useState(0);
  const [failing, setFailing] = useState(0);
  const [arrivingToday, setArrivingToday] = useState(0);

  useEffect(() => {
    let live = true;
    if (perms.view) {
      channelCalendars
        .overview()
        .then((data) => {
          if (!live) return;
          setConflicts(data.conflicts.length);
          setFailing(
            data.calendars.filter((c) => c.isActive && c.importConfigured && c.lastImportError)
              .length
          );
        })
        .catch(() => undefined);
    }
    if (perms.book || perms.view) {
      const today = format(new Date(), 'yyyy-MM-dd');
      channelCalendars
        .blocks()
        .then((blocks) => {
          if (live)
            setArrivingToday(
              blocks.filter((b) => b.holdsRoom && !b.matchesExisting && b.startDate === today)
                .length
            );
        })
        .catch(() => undefined);
    }
    return () => {
      live = false;
    };
  }, [perms.view, perms.book]);

  const open = () => navigate('/business/settings/channels');
  const action =
    perms.view || perms.book ? (
      <Button color="inherit" size="small" onClick={open}>
        Review
      </Button>
    ) : undefined;

  if (!conflicts && !failing && !arrivingToday) return null;

  return (
    <Stack spacing={1}>
      {conflicts > 0 && (
        <Alert severity="error" action={action}>
          {conflicts} possible double booking{conflicts === 1 ? '' : 's'} from channel sync. Settle{' '}
          {conflicts === 1 ? 'it' : 'them'} before the guests arrive.
        </Alert>
      )}
      {failing > 0 && (
        <Alert severity="warning" action={action}>
          {failing} channel calendar{failing === 1 ? ' is' : 's are'} not being read. Dates sold
          there are not held here until {failing === 1 ? 'it reads' : 'they read'} again.
        </Alert>
      )}
      {arrivingToday > 0 && (
        <Alert severity="info" action={action}>
          {arrivingToday} stay{arrivingToday === 1 ? '' : 's'} sold on a channel start
          {arrivingToday === 1 ? 's' : ''} today without a booking in HotelOpX. Book the guest in
          from Channel integrations when they arrive.
        </Alert>
      )}
    </Stack>
  );
}
