import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Container,
  FormControlLabel,
  FormGroup,
  IconButton,
  LinearProgress,
  MenuItem,
  Paper,
  Radio,
  RadioGroup,
  Stack,
  TextField,
  Typography
} from '@mui/material';
import AddRounded from '@mui/icons-material/AddRounded';
import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import { assetUrl } from '../../utils/assetUrl';

/**
 * The shareable hotel profiling form (/f/:code), in the style of a Google
 * Form: one question card after another, no sign-in. Salespeople and partners
 * reuse the same link for every hotel; each submission is priced by HotelOpX
 * and lands in the pipeline credited to the link's owner.
 */

const API = (import.meta.env.VITE_API_URL || 'http://localhost:3000/api').replace(/\/$/, '');
type Option = { value: string; label: string };
interface Options {
  rateBands: Option[];
  hotelClasses: Option[];
  propertyValueBands: Option[];
  currentSystems: Option[];
  locations: Option[];
  modules: Option[];
  integrations: Option[];
}

const naira = (n: number) => `₦${Math.round(n).toLocaleString('en-NG')}`;

const blank = () => ({
  submittedBy: '',
  contactName: '',
  hotelName: '',
  phone: '',
  email: '',
  city: '',
  decisionMaker: '',
  painPoints: '',
  notes: '',
  rooms: [''] as string[],
  rateBand: '',
  hotelClass: '',
  propertyValueBand: '',
  currentSystem: '',
  location: '',
  outlets: '',
  staff: '',
  logins: '',
  modules: ['PMS'] as string[],
  integrations: [] as string[],
  billingCycle: 'MONTHLY' as 'MONTHLY' | 'ANNUAL'
});

const Card = ({ title, help, required, children }: { title: string; help?: string; required?: boolean; children: React.ReactNode }) => (
  <Paper variant="outlined" sx={{ p: { xs: 2.5, sm: 3 }, borderRadius: 2, mb: 2 }}>
    <Typography sx={{ fontWeight: 600, mb: help ? 0.5 : 1.5 }}>
      {title}
      {required && <Box component="span" sx={{ color: 'error.main' }}> *</Box>}
    </Typography>
    {help && (
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
        {help}
      </Typography>
    )}
    {children}
  </Paper>
);

const Section = ({ title, subtitle }: { title: string; subtitle?: string }) => (
  <Paper sx={{ p: 2.5, mb: 2, borderRadius: 2, bgcolor: 'primary.main', color: 'primary.contrastText' }}>
    <Typography variant="h6" sx={{ fontWeight: 700 }}>
      {title}
    </Typography>
    {subtitle && <Typography variant="body2" sx={{ opacity: 0.85 }}>{subtitle}</Typography>}
  </Paper>
);

const ProfileFormPage = () => {
  const { code } = useParams();
  const [form, setForm] = useState<{ label: string; options: Options } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [v, setV] = useState(blank);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<any>(null);

  useEffect(() => {
    axios
      .get(`${API}/public/profile-forms/${code}`)
      .then((res) => setForm(res.data))
      .catch((err) => setLoadError(err?.response?.data?.message || 'This form could not be opened.'));
  }, [code]);

  const set = (key: keyof ReturnType<typeof blank>, value: any) => setV((s) => ({ ...s, [key]: value }));
  const toggle = (key: 'modules' | 'integrations', value: string) =>
    setV((s) => ({ ...s, [key]: s[key].includes(value) ? s[key].filter((x) => x !== value) : [...s[key], value] }));

  const roomsOk = v.rooms.every((r) => Number(r) >= 1);
  const ready = v.contactName.trim().length >= 2 && v.hotelName.trim().length >= 2 && roomsOk && v.rateBand && v.hotelClass && v.location;

  const submit = async () => {
    if (!ready) {
      setError('Please answer the required questions (marked *).');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const num = (x: string) => (x === '' ? undefined : Math.max(0, Number(x) || 0));
      const res = await axios.post(`${API}/public/profile-forms/${code}`, {
        submittedBy: v.submittedBy || undefined,
        contactName: v.contactName,
        hotelName: v.hotelName,
        phone: v.phone || null,
        email: v.email || null,
        city: v.city || null,
        decisionMaker: v.decisionMaker || null,
        painPoints: v.painPoints || null,
        notes: v.notes || null,
        profile: {
          rooms: v.rooms.map((r) => Math.max(1, Number(r) || 1)),
          rateBand: v.rateBand,
          hotelClass: v.hotelClass,
          propertyValueBand: v.propertyValueBand || 'UNDER_500M',
          currentSystem: v.currentSystem || 'NONE',
          location: v.location,
          outlets: num(v.outlets) ?? 0,
          staff: num(v.staff),
          logins: num(v.logins),
          modules: v.modules,
          integrations: v.integrations,
          billingCycle: v.billingCycle
        }
      });
      setResult(res.data);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
      const issues = err?.response?.data?.issues;
      setError(issues?.[0] ? `${issues[0].path?.join('.')}: ${issues[0].message}` : err?.response?.data?.message || 'Could not submit. Check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const another = () => {
    // Keep who is filling it in; everything about the hotel starts fresh.
    setV({ ...blank(), submittedBy: v.submittedBy });
    setResult(null);
    window.scrollTo({ top: 0 });
  };

  const header = (
    <Paper variant="outlined" sx={{ borderRadius: 2, mb: 2, overflow: 'hidden', borderTop: 8, borderTopColor: 'primary.main' }}>
      <Box sx={{ p: { xs: 2.5, sm: 3 } }}>
        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 1 }}>
          <Box component="img" src={assetUrl('logo.png')} alt="HotelOpX" sx={{ height: 32 }} onError={(e: any) => (e.currentTarget.style.display = 'none')} />
        </Stack>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>
          Hotel profiling form
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 0.5 }}>
          Tell us about the hotel and we will work out the right HotelOpX plan and price. Takes about 3 minutes.
        </Typography>
        {form && <Chip size="small" label={form.label} sx={{ mt: 1.5 }} />}
      </Box>
    </Paper>
  );

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: (t) => (t.palette.mode === 'dark' ? 'background.default' : '#eef2f7'), py: { xs: 2, sm: 4 } }}>
      <Container maxWidth="sm">
        {header}
        {loadError && <Alert severity="error">{loadError}</Alert>}
        {!form && !loadError && <LinearProgress />}

        {form && result && (
          <Paper variant="outlined" sx={{ p: 3, borderRadius: 2, textAlign: 'center' }}>
            <CheckCircleRounded color="success" sx={{ fontSize: 56 }} />
            <Typography variant="h6" sx={{ fontWeight: 700, mt: 1 }}>
              {result.hotelName} is profiled
            </Typography>
            <Typography color="text.secondary">Reference {result.reference}</Typography>
            <Box sx={{ my: 3 }}>
              <Chip color="primary" label={`${result.tier.name} plan`} />
              <Typography variant="h3" sx={{ fontWeight: 800, mt: 1 }} data-testid="form-price">
                {naira(result.monthly)}
                <Typography component="span" variant="h6" color="text.secondary"> /month</Typography>
              </Typography>
              <Typography color="text.secondary">or {naira(result.annual)} a year paid annually</Typography>
              {result.needsReview && (
                <Alert severity="info" sx={{ mt: 2, textAlign: 'left' }}>
                  A hotel or group this size gets a tailored quote — the HotelOpX team will review this price.
                </Alert>
              )}
            </Box>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              The HotelOpX team has it and will follow up with the hotel and a formal quote.
            </Typography>
            <Button variant="contained" size="large" onClick={another}>
              Profile another hotel
            </Button>
          </Paper>
        )}

        {form && !result && (
          <>
            <Card title="Your name" help="Who is filling this in (salesperson or partner).">
              <TextField fullWidth variant="standard" placeholder="Your answer" value={v.submittedBy} onChange={(e) => set('submittedBy', e.target.value)} />
            </Card>

            <Section title="1. The hotel" subtitle="Who we are talking to" />
            <Card title="Hotel or group name" required>
              <TextField fullWidth variant="standard" placeholder="Your answer" value={v.hotelName} onChange={(e) => set('hotelName', e.target.value)} />
            </Card>
            <Card title="Contact person" required>
              <TextField fullWidth variant="standard" placeholder="Full name" value={v.contactName} onChange={(e) => set('contactName', e.target.value)} />
            </Card>
            <Card title="Contact details">
              <Stack spacing={2}>
                <TextField fullWidth variant="standard" label="Phone" type="tel" value={v.phone} onChange={(e) => set('phone', e.target.value)} />
                <TextField fullWidth variant="standard" label="Email" type="email" value={v.email} onChange={(e) => set('email', e.target.value)} />
                <TextField fullWidth variant="standard" label="City / area" value={v.city} onChange={(e) => set('city', e.target.value)} />
              </Stack>
            </Card>
            <Card title="Who makes the decision?" help="Name and role of the person who signs off.">
              <TextField fullWidth variant="standard" placeholder="e.g. Mrs Ade, Owner" value={v.decisionMaker} onChange={(e) => set('decisionMaker', e.target.value)} />
            </Card>
            <Card title="Location" required>
              <RadioGroup value={v.location} onChange={(e) => set('location', e.target.value)}>
                {form.options.locations.map((o) => <FormControlLabel key={o.value} value={o.value} control={<Radio />} label={o.label} />)}
              </RadioGroup>
            </Card>

            <Section title="2. Size and type" />
            <Card title="Rooms" required help="One line per property. Add more for a group.">
              <Stack spacing={1}>
                {v.rooms.map((r, i) => (
                  <Stack key={i} direction="row" spacing={1} alignItems="center">
                    <TextField
                      variant="standard"
                      type="number"
                      inputProps={{ min: 1 }}
                      label={v.rooms.length > 1 ? `Property ${i + 1} — rooms` : 'Number of rooms'}
                      value={r}
                      onChange={(e) => set('rooms', v.rooms.map((x, j) => (j === i ? e.target.value : x)))}
                      sx={{ flex: 1 }}
                    />
                    {v.rooms.length > 1 && (
                      <IconButton onClick={() => set('rooms', v.rooms.filter((_, j) => j !== i))} aria-label="Remove property">
                        <DeleteOutlineRounded />
                      </IconButton>
                    )}
                  </Stack>
                ))}
                <Box>
                  <Button size="small" startIcon={<AddRounded />} onClick={() => set('rooms', [...v.rooms, ''])}>
                    Add another property
                  </Button>
                </Box>
              </Stack>
            </Card>
            <Card title="Type of property" required>
              <RadioGroup value={v.hotelClass} onChange={(e) => set('hotelClass', e.target.value)}>
                {form.options.hotelClasses.map((o) => <FormControlLabel key={o.value} value={o.value} control={<Radio />} label={o.label} />)}
              </RadioGroup>
            </Card>
            <Card title="Average room rate per night" required>
              <RadioGroup value={v.rateBand} onChange={(e) => set('rateBand', e.target.value)}>
                {form.options.rateBands.map((o) => <FormControlLabel key={o.value} value={o.value} control={<Radio />} label={o.label} />)}
              </RadioGroup>
            </Card>
            <Card title="Estimated value of the property">
              <TextField select fullWidth variant="standard" value={v.propertyValueBand} onChange={(e) => set('propertyValueBand', e.target.value)} SelectProps={{ displayEmpty: true }}>
                <MenuItem value="">Choose</MenuItem>
                {form.options.propertyValueBands.map((o) => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
              </TextField>
            </Card>

            <Section title="3. Operations" />
            <Card title="Restaurants, bars and other outlets" help="Restaurant, bar, pool bar, spa, laundry… across all properties.">
              <TextField variant="standard" type="number" inputProps={{ min: 0 }} value={v.outlets} onChange={(e) => set('outlets', e.target.value)} />
            </Card>
            <Card title="Staff and system logins">
              <Stack direction="row" spacing={2}>
                <TextField variant="standard" type="number" label="Total staff" value={v.staff} onChange={(e) => set('staff', e.target.value)} />
                <TextField variant="standard" type="number" label="People who need a login" value={v.logins} onChange={(e) => set('logins', e.target.value)} />
              </Stack>
            </Card>
            <Card title="What do they want to run on HotelOpX?" help="Front office is always included.">
              <FormGroup>
                {form.options.modules.filter((o) => o.value !== 'PMS').map((o) => (
                  <FormControlLabel key={o.value} control={<Checkbox checked={v.modules.includes(o.value)} onChange={() => toggle('modules', o.value)} />} label={o.label} />
                ))}
              </FormGroup>
            </Card>
            <Card title="What do they use today?">
              <RadioGroup value={v.currentSystem} onChange={(e) => set('currentSystem', e.target.value)}>
                {form.options.currentSystems.map((o) => <FormControlLabel key={o.value} value={o.value} control={<Radio />} label={o.label} />)}
              </RadioGroup>
            </Card>
            <Card title="Integrations needed">
              <FormGroup>
                {form.options.integrations.map((o) => (
                  <FormControlLabel key={o.value} control={<Checkbox checked={v.integrations.includes(o.value)} onChange={() => toggle('integrations', o.value)} />} label={o.label} />
                ))}
              </FormGroup>
            </Card>
            <Card title="How would they like to pay?">
              <RadioGroup value={v.billingCycle} onChange={(e) => set('billingCycle', e.target.value)}>
                <FormControlLabel value="MONTHLY" control={<Radio />} label="Monthly" />
                <FormControlLabel value="ANNUAL" control={<Radio />} label="Annually (2 months free)" />
              </RadioGroup>
            </Card>

            <Section title="4. Their situation" />
            <Card title="Pain points" help="What frustrates them today? (revenue leakage, stock, staff, reports…)">
              <TextField fullWidth multiline minRows={3} variant="standard" placeholder="Your answer" value={v.painPoints} onChange={(e) => set('painPoints', e.target.value)} />
            </Card>
            <Card title="Anything else?">
              <TextField fullWidth multiline minRows={2} variant="standard" placeholder="Your answer" value={v.notes} onChange={(e) => set('notes', e.target.value)} />
            </Card>

            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 4 }}>
              <Button variant="contained" size="large" onClick={submit} disabled={submitting}>
                {submitting ? <CircularProgress size={22} color="inherit" /> : 'Submit'}
              </Button>
              <Button color="inherit" onClick={() => setV({ ...blank(), submittedBy: v.submittedBy })}>
                Clear form
              </Button>
            </Stack>
          </>
        )}
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', textAlign: 'center', pb: 2 }}>
          HotelOpX · a product of Polynovex Limited
        </Typography>
      </Container>
    </Box>
  );
};

export default ProfileFormPage;
