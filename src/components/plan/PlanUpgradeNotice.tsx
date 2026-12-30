import { Box, Button, Container, Paper, Stack, Typography } from '@mui/material';
import WorkspacePremiumRounded from '@mui/icons-material/WorkspacePremiumRounded';
import { useNavigate } from 'react-router-dom';
import Layout from '../Layout';
import { FEATURE_LABEL, usePlanStore } from '../../store/planStore';

/**
 * Shown in place of a page the business's plan does not include.
 *
 * Banquet & events and minibar are add-ons, but only for Professional and
 * up; HR is part of Professional and up and then switched on per business.
 * Everything else comes with a plan.
 */
const ADD_ON_FEATURES = new Set(['EVENTS', 'MINIBAR']);
const PRO = 'Professional and Enterprise plans';
const PLANS_WITH: Record<string, string> = {
  PROMOTIONS: PRO,
  FULL_FINANCE: PRO,
  HR: PRO,
  ADVANCED_REPORTS: PRO,
  EVENTS: PRO,
  MINIBAR: PRO,
  SMART_ACCESS: PRO,
  LOYALTY: 'Enterprise plan',
  MULTI_PROPERTY: 'Enterprise plan'
};

const PlanUpgradeNotice = ({ feature }: { feature: string }) => {
  const navigate = useNavigate();
  const plan = usePlanStore((state) => state.plan);
  const addOnsAvailable = usePlanStore((state) => state.addOnsAvailable);
  const isEnterprise = plan?.code === 'E';
  const isProfessional = plan?.code === 'M' || isEnterprise;
  const label = FEATURE_LABEL[feature] ?? 'This feature';
  // On a plan that already includes it, it only needs switching on.
  const needsSwitchOn = (ADD_ON_FEATURES.has(feature) && addOnsAvailable) || (feature === 'HR' && isProfessional);
  const title = needsSwitchOn
    ? `${label} is not switched on`
    : (PLANS_WITH[feature] ?? 'Enterprise plan') === PRO ? 'Available on Professional' : 'Available on Enterprise';
  const body = needsSwitchOn
    ? `${label} is not switched on for your business. Contact HotelOpX to add it.`
    : `${label} comes with the ${PLANS_WITH[feature] ?? 'Enterprise plan'}${plan?.name ? `. Your business is on ${plan.name}` : ''}. Upgrade to use it.`;
  return (
    <Layout>
      <Container maxWidth="sm" sx={{ py: { xs: 4, md: 8 } }}>
        <Paper variant="outlined" sx={{ p: { xs: 3, md: 5 }, borderRadius: 3, textAlign: 'center' }}>
          <Stack spacing={2} alignItems="center">
            <Box sx={{ width: 64, height: 64, borderRadius: '50%', display: 'grid', placeItems: 'center', bgcolor: 'action.hover' }}>
              <WorkspacePremiumRounded color="secondary" sx={{ fontSize: 36 }} />
            </Box>
            <Typography variant="h5" fontWeight={800}>{title}</Typography>
            <Typography color="text.secondary">
              {body}
            </Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
              <Button variant="contained" onClick={() => navigate('/business/subscription')}>{needsSwitchOn ? 'See my plan' : 'See plans and upgrade'}</Button>
              <Button onClick={() => navigate(-1)}>Go back</Button>
            </Stack>
          </Stack>
        </Paper>
      </Container>
    </Layout>
  );
};

export default PlanUpgradeNotice;
