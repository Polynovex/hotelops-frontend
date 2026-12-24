import { useEffect, useRef, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Paper,
  Tooltip,
  Typography,
  alpha,
  useTheme
} from '@mui/material';
import ApartmentRounded from '@mui/icons-material/ApartmentRounded';
import CheckRounded from '@mui/icons-material/CheckRounded';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import DevicesRounded from '@mui/icons-material/DevicesRounded';
import DashboardCustomizeRounded from '@mui/icons-material/DashboardCustomizeRounded';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { organizationService, type MyProperties } from '../services/organization.service';

const roleLabel: Record<string, string> = {
  BUSINESS_ADMIN: 'Admin',
  MANAGER: 'Manager',
  RECEPTIONIST: 'Front desk',
  FRONT_OFFICE: 'Front desk',
  POS_STAFF: 'POS',
  HOUSEKEEPING: 'Housekeeping',
  ACCOUNTANT: 'Accounts',
  HR: 'HR',
  SUPPORT_STAFF: 'Staff'
};

/** Shared with the layout so the Group menu appears only for people who have it. */
export const useMyProperties = (enabled = true) => {
  const token = useAuthStore((s) => s.token);
  return useQuery<MyProperties>({
    queryKey: ['my-properties', token ? token.slice(-16) : 'none'],
    queryFn: organizationService.myProperties,
    enabled: enabled && Boolean(token) && !token?.startsWith('demo-token'),
    staleTime: 5 * 60_000,
    retry: false
  });
};

/**
 * The current property, always visible in the header, and — for anyone with
 * more than one — the way to move between them.
 */
const PropertySwitcher = () => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const { data } = useMyProperties();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [switching, setSwitching] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const autoSwitched = useRef(false);

  const properties = data?.properties ?? [];
  const activeId = data?.activeHotelId ?? user?.hotelId;
  const active = properties.find((p) => p.hotelId === activeId);
  const activeName = active?.name || user?.hotelName || 'Property';
  const many = properties.length > 1;
  const deviceProperty = organizationService.deviceProperty();

  /**
   * A device bound to a branch opens there after sign-in, for anyone who has
   * access to it — the front desk PC at Branch B stays at Branch B whoever
   * signs in. Once per session load, and never against the server's answer.
   */
  useEffect(() => {
    if (!data || autoSwitched.current || !deviceProperty) return;
    autoSwitched.current = true;
    const flag = `hox-device-switched-${data.activeHotelId}`;
    if (deviceProperty !== data.activeHotelId && properties.some((p) => p.hotelId === deviceProperty) && !sessionStorage.getItem(flag)) {
      sessionStorage.setItem(flag, '1');
      setSwitching(deviceProperty);
      organizationService.switchTo(deviceProperty).catch(() => setSwitching(null));
    }
  }, [data, deviceProperty, properties]);

  const choose = async (hotelId: string) => {
    if (hotelId === activeId) {
      setAnchor(null);
      return;
    }
    setSwitching(hotelId);
    setError(null);
    try {
      await organizationService.switchTo(hotelId);
    } catch (err) {
      setSwitching(null);
      setError(err instanceof Error ? err.message : 'Could not switch property');
    }
  };

  const label = (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
      <ApartmentRounded fontSize="small" sx={{ color: 'primary.main' }} />
      <Box sx={{ minWidth: 0, textAlign: 'left' }}>
        {data?.organization && many && (
          <Typography variant="caption" sx={{ display: 'block', lineHeight: 1.1, color: 'text.secondary' }} noWrap>
            {data.organization.name}
          </Typography>
        )}
        <Typography variant="body2" sx={{ fontWeight: 600, lineHeight: 1.2, maxWidth: 220 }} noWrap data-testid="current-property">
          {activeName}
        </Typography>
      </Box>
      {switching ? <CircularProgress size={14} /> : many ? <ExpandMoreRounded fontSize="small" /> : null}
    </Box>
  );

  const frame = {
    display: 'flex',
    alignItems: 'center',
    px: 1.5,
    py: 0.75,
    mr: 1.5,
    borderRadius: '10px',
    bgcolor: alpha(theme.palette.background.paper, isDark ? 0.82 : 0.84),
    border: `1px solid ${alpha(theme.palette.primary.main, many ? 0.35 : isDark ? 0.18 : 0.08)}`,
    textTransform: 'none',
    color: 'text.primary',
    maxWidth: { xs: 170, sm: 280 }
  } as const;

  if (!many) {
    return <Paper sx={{ ...frame, display: { xs: 'none', md: 'flex' } }}>{label}</Paper>;
  }

  return (
    <>
      <Tooltip title="Switch property">
        <Button onClick={(e) => setAnchor(e.currentTarget)} sx={frame} aria-label="Switch property" data-testid="property-switcher">
          {label}
        </Button>
      </Tooltip>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)} PaperProps={{ sx: { minWidth: 300 } }}>
        <Typography variant="overline" sx={{ px: 2, color: 'text.secondary' }}>
          {data?.organization?.name || 'Your properties'}
        </Typography>
        {properties.map((p) => (
          <MenuItem key={p.hotelId} onClick={() => choose(p.hotelId)} disabled={Boolean(switching)} selected={p.hotelId === activeId}>
            <ListItemIcon>{p.hotelId === activeId ? <CheckRounded fontSize="small" /> : switching === p.hotelId ? <CircularProgress size={16} /> : null}</ListItemIcon>
            <ListItemText primary={p.name} secondary={p.hotelId === data?.homeHotelId ? 'Home property' : undefined} />
            <Chip size="small" label={roleLabel[p.role] || p.role} sx={{ ml: 1 }} />
          </MenuItem>
        ))}
        {error && (
          <Typography variant="caption" color="error" sx={{ px: 2, display: 'block' }}>
            {error}
          </Typography>
        )}
        <Divider />
        {data?.groupAccess && (
          <MenuItem
            onClick={() => {
              setAnchor(null);
              navigate('/business/group');
            }}
          >
            <ListItemIcon>
              <DashboardCustomizeRounded fontSize="small" />
            </ListItemIcon>
            <ListItemText primary="Group overview" secondary="All your properties together" />
          </MenuItem>
        )}
        <MenuItem
          onClick={() => {
            organizationService.setDeviceProperty(deviceProperty === activeId ? null : activeId ?? null);
            setAnchor(null);
          }}
        >
          <ListItemIcon>
            <DevicesRounded fontSize="small" />
          </ListItemIcon>
          <ListItemText
            primary={deviceProperty === activeId ? 'Unbind this device' : 'Keep this device at this property'}
            secondary={deviceProperty === activeId ? `Bound to ${activeName}` : 'Opens here after anyone signs in'}
          />
        </MenuItem>
      </Menu>
    </>
  );
};

export default PropertySwitcher;
