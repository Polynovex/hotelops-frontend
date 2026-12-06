import { Container, Typography } from '@mui/material';
import { useSnackbar } from 'notistack';
import Layout from '../../../components/Layout';
import LeaveTypesPanel from '../../../components/hr/LeaveTypesPanel';
import { SettingsTabs } from './SettingsTabs';

/**
 * Leave settings: the leave types staff can request, how many days a year
 * each allows, and whether it is paid. Staff balances count down from these.
 */
export default function LeaveSettingsPage() {
  const { enqueueSnackbar } = useSnackbar();
  return (
    <Layout>
      <Container maxWidth="md" sx={{ py: 4 }}>
        <SettingsTabs />
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>
          Leave
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          Set the leave types your staff can take and the days allowed for each per year. As staff take leave, their balance for that type goes down; they cannot request more days than they have left.
        </Typography>
        <LeaveTypesPanel onChanged={(message) => enqueueSnackbar(message, { variant: 'success' })} />
      </Container>
    </Layout>
  );
}
