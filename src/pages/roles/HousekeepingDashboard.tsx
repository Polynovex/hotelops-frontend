import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Box, Button, Chip, Snackbar, Stack, Typography, useTheme } from '@mui/material';
import { designTokens as dt } from '../../theme/theme';
import { alpha } from '@mui/material/styles';
import { useNavigate } from 'react-router-dom';
import CleaningServicesRounded from '@mui/icons-material/CleaningServicesRounded';
import DoneAllRounded from '@mui/icons-material/DoneAllRounded';
import PendingActionsRounded from '@mui/icons-material/PendingActionsRounded';
import BuildRounded from '@mui/icons-material/BuildRounded';
import MeetingRoomRounded from '@mui/icons-material/MeetingRoomRounded';
import ChecklistRounded from '@mui/icons-material/ChecklistRounded';
import {
  DashboardShell,
  MetricCard,
  MetricGrid,
  QuickActions,
  SectionBlock,
  StatRows,
  RoomStatusPanel
} from '../../components/dashboard';
import type { QuickAction } from '../../components/dashboard';
import {
  housekeepingOpsService,
  roomOpsService,
  type HousekeepingTaskRecord,
  type RoomRecord
} from '../../services/operations';
import { useAuthStore } from '../../store/authStore';
import ReportIssueDialog from '../../components/housekeeping/ReportIssueDialog';
import { getApiErrorMessage } from '../../utils/apiError';

/**
 * The housekeeper's landing screen.
 *
 * Housekeepers previously landed on the room status board — a grid of every
 * room in the property, which answers "what is the state of the hotel?" rather
 * than "what am I supposed to do next?". This leads with the work: rooms
 * waiting to be cleaned, what is in progress, and what is blocked on
 * maintenance.
 *
 * No shift bar here: housekeeping does not run a till, and the server refuses
 * them shift routes, so offering one would be a control that only ever errors.
 */
const HousekeepingDashboard = () => {
  const theme = useTheme();
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const isDark = theme.palette.mode === 'dark';

  const [rooms, setRooms] = useState<RoomRecord[]>([]);
  const [tasks, setTasks] = useState<HousekeepingTaskRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reporting, setReporting] = useState(false);
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [roomList, taskList] = await Promise.all([
        roomOpsService.listRooms(),
        housekeepingOpsService.listTasks()
      ]);
      setRooms(roomList);
      setTasks(taskList);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not load your rooms and tasks.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const counts = useMemo(() => {
    const byStatus = (status: string) => rooms.filter((room) => room.status === status).length;
    return {
      // Dirty rooms wait for a cleaner; cleaning ones have one. Both are work.
      toClean: byStatus('DIRTY') + byStatus('CLEANING'),
      dirty: byStatus('DIRTY'),
      reserved: byStatus('RESERVED'),
      maintenance: byStatus('MAINTENANCE'),
      available: byStatus('AVAILABLE'),
      occupied: byStatus('OCCUPIED')
    };
  }, [rooms]);

  const inProgress = tasks.filter((task) => task.status === 'IN_PROGRESS');
  const todo = tasks.filter((task) => task.status === 'TODO');
  const doneToday = tasks.filter((task) => task.status === 'DONE').length;

  const firstName = user?.firstName?.trim() || 'there';

  const actions: QuickAction[] = [
    {
      label: 'Room status board',
      hint: 'Update a room',
      icon: MeetingRoomRounded,
      primary: true,
      onClick: () => navigate('/business/rooms/status-board')
    },
    {
      label: 'My tasks',
      hint: 'Assigned work',
      icon: ChecklistRounded,
      // Was '/business/housekeeping', which no route matches — a 404.
      onClick: () => navigate('/business/housekeeping/my-tasks')
    },
    {
      label: 'Report an issue',
      hint: 'Maintenance request',
      icon: BuildRounded,
      onClick: () => setReporting(true)
    },
    {
      label: 'My HR',
      hint: 'Shifts and payslips',
      icon: PendingActionsRounded,
      onClick: () => navigate('/my-hr')
    }
  ];

  return (
    <DashboardShell
      eyebrow="Housekeeping"
      title={`Welcome back, ${firstName}`}
      subtitle="Rooms waiting on you, what is in progress, and anything blocked."
      onRefresh={() => void load()}
      refreshing={loading}
    >
      {error ? (
        <Alert severity="warning" action={<Button size="small" onClick={() => void load()}>Retry</Button>}>
          {error}
        </Alert>
      ) : null}

      <SectionBlock title="Your board today">
        <MetricGrid>
          <MetricCard
            label="To clean"
            value={counts.toClean}
            caption="Rooms needing service"
            icon={CleaningServicesRounded}
            loading={loading}
            tone={counts.toClean > 0 ? 'attention' : 'good'}
            onClick={() => navigate('/business/rooms/status-board')}
          />
          <MetricCard
            label="In progress"
            value={inProgress.length}
            caption="Started, not finished"
            icon={PendingActionsRounded}
            loading={loading}
          />
          <MetricCard
            label="Out of order"
            value={counts.maintenance}
            caption="Blocked on maintenance"
            icon={BuildRounded}
            loading={loading}
            tone={counts.maintenance > 0 ? 'critical' : 'neutral'}
          />
          <MetricCard
            label="Ready"
            value={counts.available}
            caption="Clean and sellable"
            icon={DoneAllRounded}
            loading={loading}
            tone="good"
          />
        </MetricGrid>
      </SectionBlock>

      <SectionBlock title="Quick actions">
        <QuickActions actions={actions} />
      </SectionBlock>

      {/* Room status + next up, as on the owner dashboard */}
      <Stack direction={{ xs: 'column', lg: 'row' }} spacing={2} alignItems="stretch">
        <RoomStatusPanel
          counts={{
            clean: counts.available,
            dirty: counts.toClean,
            occupied: counts.occupied,
            reserved: counts.reserved,
            outOfOrder: counts.maintenance
          }}
          description="Every room in the property."
          onOpenBoard={() => navigate('/business/rooms/status-board')}
        />
        <Box sx={{ width: { xs: '100%', lg: 380 }, flexShrink: 0, display: 'flex' }}>
          <Box sx={{ flex: 1, '& > section': { height: '100%' } }}>
            <SectionBlock
              card
              title="Next up"
              description={
                doneToday > 0
                  ? `${doneToday} task${doneToday === 1 ? '' : 's'} completed today.`
                  : 'Tasks waiting to be started.'
              }
              action={
                <Button size="small" variant="outlined" onClick={() => navigate('/business/housekeeping/my-tasks')}>
                  All tasks
                </Button>
              }
            >
              {todo.length === 0 && inProgress.length === 0 ? (
                <Box sx={{ py: 5, textAlign: 'center' }}>
                  <Typography variant="subtitle2">{loading ? 'Loading your board…' : 'Nothing waiting'}</Typography>
                  {!loading ? (
                    <Typography variant="caption">Every room on your board is clean. New work appears here as guests check out.</Typography>
                  ) : null}
                </Box>
              ) : (
                <StatRows
                  rows={[...inProgress, ...todo].slice(0, 8).map((task) => ({
                    label: `Room ${task.roomNumber}`,
                    helper: task.title,
                    icon: task.status === 'IN_PROGRESS' ? PendingActionsRounded : CleaningServicesRounded,
                    color: task.status === 'IN_PROGRESS' ? dt.amber : dt.red,
                    onClick: () => navigate('/business/housekeeping/my-tasks'),
                    extra:
                      task.priority === 'HIGH' ? (
                        <Chip
                          size="small"
                          label="High"
                          sx={{ height: 21, fontSize: 10.5, fontWeight: 700, color: theme.palette.error.main, background: alpha(theme.palette.error.main, isDark ? 0.2 : 0.1) }}
                        />
                      ) : undefined,
                    value: (
                      <Typography component="span" sx={{ fontSize: '0.75rem', fontWeight: 600, color: task.status === 'IN_PROGRESS' ? 'warning.main' : 'text.secondary' }}>
                        {task.status === 'IN_PROGRESS' ? 'In progress' : 'To do'}
                      </Typography>
                    )
                  }))}
                />
              )}
            </SectionBlock>
          </Box>
        </Box>
      </Stack>

      <ReportIssueDialog
        open={reporting}
        onClose={() => setReporting(false)}
        onReported={(message) => {
          setReporting(false);
          setNotice(message);
          void load();
        }}
      />
      <Snackbar open={Boolean(notice)} autoHideDuration={6000} onClose={() => setNotice('')} message={notice} />
    </DashboardShell>
  );
};

export default HousekeepingDashboard;
