import React, { FormEvent, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  IconButton,
  InputAdornment,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
  useTheme
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import {
  BackspaceRounded,
  DarkModeRounded,
  LightModeRounded,
  VisibilityOff
} from '@mui/icons-material';
import { motion } from 'framer-motion';
import { useAuthStore } from '../store/authStore';
import { authService, UserRole, type SignInChallenge } from '../services/api';
import { useColorMode } from '../theme/colorMode';
import { LoginSchema, loginSchema } from '../validation/auth.schema';
import { getApiErrorMessage } from '../utils/apiError';
import SignInCodeStep from '../components/auth/SignInCodeStep';
import OfflineUnlockPanel, { rememberSignIn, useOnline } from '../components/auth/OfflineUnlockPanel';
import { postLoginPath } from '../utils/roleLanding';
import { assetUrl } from '../utils/assetUrl';

type LoginMode = 'USERCODE' | 'EMAIL';

/** Monospaced, wide-tracked digits, with the keypad's target field highlighted. */
const codeFieldSx = (active: boolean) => ({
  fontFamily: '"JetBrains Mono", monospace',
  fontSize: 22,
  fontWeight: 700,
  letterSpacing: '0.28em',
  ...(active && {
    '& .MuiOutlinedInput-notchedOutline': { borderColor: '#0169FB' }
  })
});

/** Sign-in screen type and colour, from the design. */
const SERIF = '"Instrument Serif", Georgia, serif';
const SANS = '"Plus Jakarta Sans", "Inter", sans-serif';
const SIGN_IN_BLUE = '#0169FB';
const ghostSx = {
  position: 'absolute',
  width: 93,
  height: 93,
  borderRadius: '15.5px',
  border: '3.875px solid #FFFFFF',
  objectFit: 'cover',
  boxShadow: '0 15.5px 41px rgba(0,0,0,0.08), 0 5px 15.5px rgba(0,0,0,0.08)'
} as const;

const keypadSx = {
  py: 0.9,
  borderRadius: '8px',
  minWidth: 0,
  fontFamily: '"JetBrains Mono", monospace',
  fontSize: 17,
  fontWeight: 700
} as const;



const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  // Set by IdleLogoutGuard, so an automatic sign-out is explained rather than
  // looking like the session simply broke.
  const signOutReason = (useLocation().state as { reason?: string } | null)?.reason;
  const signedOutForIdle = signOutReason === 'idle';
  const online = useOnline();
  /** What was typed, kept until the sign-in completes, to enable offline unlock. */
  const pendingSecret = useRef<{ identifier: string; secret?: string } | null>(null);
  const theme = useTheme();
  const { mode: colorMode, toggleColorMode } = useColorMode();
  const isDark = colorMode === 'dark';

  // Email first; usercode is the second option.
  const [mode, setMode] = useState<LoginMode>('EMAIL');
  /** Set once the first factor passes and the emailed code is needed. */
  const [challenge, setChallenge] = useState<SignInChallenge | null>(null);
  /** Shown once the server says this account needs a second factor. */
  const [mfaRequired, setMfaRequired] = useState(false);
  const [mfaCode, setMfaCode] = useState('');
  const [usercode, setUsercode] = useState('');
  const [pin, setPin] = useState('');
  /**
   * Which field the on-screen keypad types into.
   *
   * The code and the PIN are now asked for together rather than in two
   * submissions, so the keypad needs to know where the digits are going.
   */
  const [activeField, setActiveField] = useState<'code' | 'pin'>('code');
  /**
   * Whether the PIN field is on screen. Shown by default so the roles that
   * always need one can sign in with a single submission; staff whose code
   * works alone can collapse it and leave it blank either way.
   */
  const [pinNeeded, setPinNeeded] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  /** Set when one email signs in to several businesses: the person picks one. */
  const [businessChoices, setBusinessChoices] = useState<Array<{ hotelId: string; name: string; role: string }> | null>(null);
  const chosenHotel = useRef<string | undefined>(undefined);
  const lastCredentials = useRef<LoginSchema | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset
  } = useForm<LoginSchema>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' }
  });

  /**
   * Reset the keypad when the sign-in method changes.
   *
   * This used to clear the error as well, which silently swallowed the one
   * message that matters here: an account with a code but no PIN is told to
   * use email instead, and that redirect switches the mode — clearing its own
   * explanation on the way out. The person was simply dropped on the email tab
   * with no idea why. The error is now cleared where the user actually chooses
   * a different tab, and on the next submission.
   */
  useEffect(() => {
    setPin('');
    setActiveField('code');
  }, [mode]);

  const completeLogin = (role: UserRole, mustResetPassword?: boolean) => {
    navigate(postLoginPath(role, mustResetPassword));
    reset();
  };

  const handleEmailLogin = async (data: LoginSchema) => {
    setLoading(true);
    setError('');
    try {
      pendingSecret.current = { identifier: data.email, secret: data.password };
      if (lastCredentials.current && lastCredentials.current.email.trim().toLowerCase() !== data.email.trim().toLowerCase()) {
        chosenHotel.current = undefined;
      }
      lastCredentials.current = data;
      const auth = await authService.login(data.email, data.password, mfaCode || undefined, chosenHotel.current);
      if ('challenge' in auth) {
        setChallenge(auth.challenge);
        return;
      }
      useAuthStore.getState().setAuth(auth.user, auth.token, auth.refreshToken);
      rememberSignIn(data.email, data.password, auth.user);
      completeLogin(auth.user.role, auth.user.mustResetPassword);
    } catch (err: any) {
      const response = err?.response?.data;

      /**
       * A login needing a second factor is a prompt, not a failure.
       *
       * The server replies with `mfaRequired` and no token; treating that as an
       * error left an enrolled user with no way to complete sign-in, because
       * nothing ever asked for the code.
       */
      if (response?.error === 'CHOOSE_BUSINESS' && Array.isArray(response.businesses)) {
        setBusinessChoices(response.businesses);
        return;
      }

      if (response?.mfaRequired) {
        setMfaRequired(true);
        setError(
          mfaCode
            ? 'That code was not accepted. Check your authenticator and try the current one.'
            : ''
        );
        return;
      }

      setError(getApiErrorMessage(err, 'Login failed'));
    } finally {
      setLoading(false);
    }
  };

  /** Form submit wrapper so the Enter key logs in, as on the email tab. */
  const handleUsercodeSubmit = (event: FormEvent) => {
    event.preventDefault();
    void handleUsercodeLogin();
  };

  const handleUsercodeLogin = async () => {
    if (!usercode || usercode.length < 5) {
      setError('Usercode must be 5 or 6 digits.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      pendingSecret.current = { identifier: usercode, secret: pin || undefined };
      const result = await authService.userCodeLogin(usercode, pin || undefined);
      /**
       * The server asks for a PIN when the account needs one and none was
       * sent. Both fields are on screen already, so this is a prompt to fill
       * the second one in — not a separate step to navigate to.
       */
      if ('requiresPin' in result) {
        setActiveField('pin');
        setError('This account also needs its PIN. Enter it below and sign in.');
        return;
      }
      if ('challenge' in result) {
        setChallenge(result.challenge);
        return;
      }
      useAuthStore.getState().setAuth(result.user, result.token, result.refreshToken);
      rememberSignIn(usercode, pin || undefined, result.user);
      completeLogin(result.user.role);
    } catch (err: any) {
      const code = err?.response?.data?.error;
      const map: Record<string, string> = {
        INVALID_CREDENTIALS: 'Invalid usercode or PIN.',
        LOCKED: 'Account locked. Try again later.',
        // An account with no PIN cannot sign in this way. Point at the email
        // tab, which is the only route in until a PIN exists.
        PIN_NOT_SET:
          'No PIN has been set for this code yet. Use the Email tab above to sign '
          + 'in, then set a PIN under Security.'
      };
      setError(map[code] || getApiErrorMessage(err, 'Login failed'));

      // Switch to the method that will actually work.
      if (code === 'PIN_NOT_SET') {
        setMode('EMAIL');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleKey = (digit: string) => {
    if (activeField === 'pin') {
      if (pin.length < 6) setPin((p) => p + digit);
    } else if (usercode.length < 6) {
      setUsercode((c) => c + digit);
    }
  };

  const handleBackspace = () => {
    if (activeField === 'pin') setPin((p) => p.slice(0, -1));
    else setUsercode((c) => c.slice(0, -1));
  };

  /** The design's input: label above, 50px field, 11px corners. */
  const fieldLabel = (text: string) => (
    <Typography sx={{ fontFamily: SANS, fontSize: 14, fontWeight: 500, lineHeight: '20px', mb: 0.75, color: isDark ? 'text.secondary' : '#344054' }}>{text}</Typography>
  );
  const fieldSx = {
    '& .MuiOutlinedInput-root': {
      minHeight: 50,
      borderRadius: '11px',
      fontFamily: SANS,
      fontSize: 16,
      bgcolor: isDark ? alpha('#FFFFFF', 0.04) : '#FFFFFF',
      '& fieldset': { borderColor: isDark ? alpha('#FFFFFF', 0.16) : '#D0D5DD' },
      '&.Mui-focused fieldset': { borderColor: SIGN_IN_BLUE, boxShadow: `0 0 0 3px ${alpha(SIGN_IN_BLUE, 0.14)}` }
    },
    '& input::placeholder': { color: '#667085', opacity: 1 }
  } as const;
  const primaryButtonSx = {
    minHeight: 46,
    borderRadius: '8px',
    fontFamily: SANS,
    fontSize: 16,
    fontWeight: 600,
    bgcolor: SIGN_IN_BLUE,
    color: '#FFFFFF',
    boxShadow: '0px 1px 2px rgba(16,24,40,0.05)',
    '&:hover': { bgcolor: '#0157D2' },
    '&.Mui-disabled': { bgcolor: SIGN_IN_BLUE, color: '#FFFFFF', opacity: 0.5 }
  } as const;

  return (
    <Box
      sx={{
        // One screen on laptops and up; narrow screens scroll (phone keyboards need the room).
        minHeight: '100vh',
        height: { md: '100vh' },
        overflow: { md: 'hidden' },
        display: 'flex',
        position: 'relative',
        bgcolor: isDark ? theme.palette.background.default : '#F8F8F8'
      }}
    >
      {/* Decorative orbs from the design. */}
      <Box component="img" src={assetUrl('login/orb-top.svg')} alt="" aria-hidden sx={{ position: 'absolute', left: -913, top: -1271, width: 1481, height: 1481, transform: 'scaleY(-1)', pointerEvents: 'none', opacity: isDark ? 0.08 : 1 }} />
      <Box component="img" src={assetUrl('login/orb-bottom.svg')} alt="" aria-hidden sx={{ position: 'absolute', left: { md: 278 }, top: 535, width: 1275, height: 1275, transform: 'scaleY(-1)', pointerEvents: 'none', opacity: isDark ? 0.08 : 1, display: { xs: 'none', md: 'block' } }} />

      {/* LEFT — sign-in form */}
      <Box sx={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', zIndex: 1, px: { xs: 3, sm: 4 }, py: { xs: 6, md: 4 }, overflowY: { md: 'auto' } }}>
        <Tooltip title={isDark ? 'Switch to light' : 'Switch to dark'}>
          <IconButton onClick={toggleColorMode} sx={{ position: 'absolute', top: 16, left: 16 }}>
            {isDark ? <LightModeRounded /> : <DarkModeRounded />}
          </IconButton>
        </Tooltip>
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} style={{ width: '100%', maxWidth: 360 }}>
          <Box>
                {/* Brand mark on small screens, where the photo panel is hidden */}
                <Box component="img" src={assetUrl(isDark ? 'logo1.png' : 'logo.png')} alt="HotelOpX" sx={{ display: { xs: 'block', md: 'none' }, width: 160, mb: 4 }} />

                <Typography sx={{ fontFamily: SERIF, fontSize: 41.44, lineHeight: '49px', letterSpacing: '-0.02em', color: isDark ? 'text.primary' : '#151515' }}>
                  Sign In
                </Typography>
                <Typography sx={{ fontFamily: SANS, fontSize: 16, lineHeight: '24px', color: isDark ? 'text.secondary' : '#667085', mt: 1.5, mb: 1.5 }}>
                  Choose how you&apos;d like to sign in.
                </Typography>

                <ToggleButtonGroup
                  exclusive
                  value={mode}
                  onChange={(_e, v) => {
                    if (!v) return;
                    setError('');
                    setMode(v);
                  }}
                  sx={{
                    mb: 2,
                    p: 0.5,
                    gap: 0.5,
                    borderRadius: '999px',
                    bgcolor: isDark ? alpha('#FFFFFF', 0.08) : '#EBEBEC',
                    '& .MuiToggleButton-root': {
                      height: 32,
                      px: 1.75,
                      border: 'none !important',
                      borderRadius: '999px !important',
                      fontSize: 14,
                      fontWeight: 500,
                      color: isDark ? 'text.secondary' : '#71717A',
                      '&.Mui-selected, &.Mui-selected:hover': {
                        bgcolor: isDark ? alpha('#FFFFFF', 0.14) : '#FFFFFF',
                        color: isDark ? 'text.primary' : '#18181B',
                        boxShadow: '0 0 0.5px rgba(0,0,0,0.06), 0 1px 1px rgba(0,0,0,0.06), 0 2px 2px rgba(0,0,0,0.04)'
                      }
                    }
                  }}
                >
                  <ToggleButton value="EMAIL">Email address</ToggleButton>
                  <ToggleButton value="USERCODE">Sign In code</ToggleButton>
                </ToggleButtonGroup>

                {signedOutForIdle && !error && (
                  <Alert severity="info" sx={{ mb: 2 }}>
                    You were signed out after a period of inactivity.
                  </Alert>
                )}

                {error && (
                  <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>
                    {error}
                  </Alert>
                )}

                {signOutReason === 'reconnected' && online && !error && (
                  <Alert severity="info" sx={{ mb: 2 }}>
                    You are back online. Sign in to sync the work you recorded offline.
                  </Alert>
                )}

                {!online && !challenge ? (
                  <OfflineUnlockPanel onUnlocked={(user) => completeLogin(user.role, false)} />
                ) : challenge ? (
                  <SignInCodeStep
                    challenge={challenge}
                    onCancel={() => {
                      setChallenge(null);
                      setPin('');
                    }}
                    onSignedIn={(auth) => {
                      useAuthStore.getState().setAuth(auth.user, auth.token, auth.refreshToken);
                      if (pendingSecret.current) rememberSignIn(pendingSecret.current.identifier, pendingSecret.current.secret, auth.user);
                      pendingSecret.current = null;
                      setChallenge(null);
                      completeLogin(auth.user.role, auth.user.mustResetPassword);
                    }}
                  />
                ) : mode === 'USERCODE' ? (
                  <Stack component="form" onSubmit={handleUsercodeSubmit} spacing={1.75}>
                    {/*
                      Code and PIN are asked for together.

                      They used to be two submissions: the code went to the
                      server, which replied that a PIN was needed, and the same
                      keypad switched over to collect it. For the roles that
                      always need both — every admin and manager — that made a
                      one-step sign-in into a round trip and a second screen.
                    */}
                    <Box
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: pinNeeded ? '1.35fr 1fr' : '1fr',
                        gap: 1.5
                      }}
                    >
                      <Box>
                      {fieldLabel('Sign-in code')}
                      <TextField
                        fullWidth
                        autoFocus
                        sx={fieldSx}
                        type="password"
                        value={usercode}
                        onFocus={() => setActiveField('code')}
                        onChange={(e) =>
                          setUsercode(e.target.value.replace(/\D/g, '').slice(0, 6))
                        }
                        placeholder="•••••"
                        inputProps={{ inputMode: 'numeric', pattern: '[0-9]*', maxLength: 6, 'aria-label': 'Sign-in code' }}
                        InputProps={{ sx: codeFieldSx(activeField === 'code') }}
                      />
                      </Box>

                      {pinNeeded && (
                        <Box>
                        {fieldLabel('PIN')}
                        <TextField
                          fullWidth
                          sx={fieldSx}
                          type="password"
                          value={pin}
                          onFocus={() => setActiveField('pin')}
                          onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="••••"
                          inputProps={{ inputMode: 'numeric', pattern: '[0-9]*', maxLength: 6, 'aria-label': 'PIN' }}
                          InputProps={{ sx: codeFieldSx(activeField === 'pin') }}
                        />
                        </Box>
                      )}
                    </Box>

                    <Button
                      type="button"
                      size="small"
                      variant="text"
                      onClick={() => {
                        setPinNeeded((v) => !v);
                        setActiveField('code');
                        setPin('');
                      }}
                      sx={{ alignSelf: 'flex-start', px: 0.5, minHeight: 0, py: 0, color: SIGN_IN_BLUE, fontFamily: SANS }}
                    >
                      {pinNeeded ? 'My code works on its own' : 'My account also uses a PIN'}
                    </Button>

                    {/* Compact keypad for touch terminals; types into the
                        field currently in focus. */}
                    <Box
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(3, 1fr)',
                        gap: 0.75
                      }}
                    >
                      {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                        <Button
                          key={d}
                          variant="outlined"
                          onClick={() => handleKey(d)}
                          sx={keypadSx}
                        >
                          {d}
                        </Button>
                      ))}
                      <Box />
                      <Button variant="outlined" onClick={() => handleKey('0')} sx={keypadSx}>
                        0
                      </Button>
                      <Button
                        variant="outlined"
                        onClick={handleBackspace}
                        sx={keypadSx}
                        color="inherit"
                      >
                        <BackspaceRounded fontSize="small" />
                      </Button>
                    </Box>

                    <Button
                      variant="contained"
                      startIcon={loading ? <CircularProgress size={18} color="inherit" /> : undefined}
                      type="submit"
                      disabled={loading || usercode.length < 5}
                      sx={primaryButtonSx}
                    >
                      Sign In
                    </Button>
                  </Stack>
                ) : (
                  <Box component="form" onSubmit={handleSubmit(handleEmailLogin)}>
                    <Stack spacing={1.5}>
                      {businessChoices && (
                        <Alert severity="info">
                          <Typography variant="body2" fontWeight={700} sx={{ mb: 1 }}>
                            This email signs in to more than one business. Which one?
                          </Typography>
                          <Stack spacing={1}>
                            {businessChoices.map((b) => (
                              <Button
                                key={b.hotelId}
                                variant="outlined"
                                onClick={() => {
                                  chosenHotel.current = b.hotelId;
                                  setBusinessChoices(null);
                                  if (lastCredentials.current) void handleEmailLogin(lastCredentials.current);
                                }}
                              >
                                {b.name}
                              </Button>
                            ))}
                          </Stack>
                        </Alert>
                      )}
                      <Box>
                        {fieldLabel('Your Email Address')}
                        <TextField
                          fullWidth
                          autoFocus
                          placeholder="Enter your email"
                          type="email"
                          inputProps={{ 'aria-label': 'Email address' }}
                          error={!!errors.email}
                          helperText={errors.email?.message}
                          sx={fieldSx}
                          {...register('email')}
                        />
                      </Box>
                      <Box>
                        {fieldLabel('Password')}
                      <TextField
                        fullWidth
                        placeholder="••••••••"
                        type={showPassword ? 'text' : 'password'}
                        inputProps={{ 'aria-label': 'Password' }}
                        error={!!errors.password}
                        helperText={errors.password?.message}
                        sx={fieldSx}
                        InputProps={{
                          endAdornment: (
                            <InputAdornment position="end">
                              <IconButton onClick={() => setShowPassword((s) => !s)} size="small" aria-label={showPassword ? 'Hide password' : 'Show password'}>
                                {showPassword ? <VisibilityOff sx={{ fontSize: 18 }} /> : <Box component="img" src={assetUrl('login/view.svg')} alt="" sx={{ width: 16, height: 16 }} />}
                              </IconButton>
                            </InputAdornment>
                          )
                        }}
                        {...register('password')}
                      />
                      </Box>

                      {/* Appears only once the server has asked for a second
                          factor, so an ordinary sign-in is unchanged. */}
                      {mfaRequired && (
                        <TextField
                          label="Authentication code"
                          value={mfaCode}
                          onChange={(e) => setMfaCode(e.target.value.trim())}
                          fullWidth
                          autoFocus
                          inputProps={{ inputMode: 'text', autoComplete: 'one-time-code' }}
                          helperText="Six digits from your authenticator app, or one of your recovery codes."
                        />
                      )}

                      <Button
                        type="submit"
                        variant="contained"
                        startIcon={loading ? <CircularProgress size={18} color="inherit" /> : undefined}
                        disabled={loading || (mfaRequired && !mfaCode)}
                        sx={{ ...primaryButtonSx, mt: 1 }}
                      >
                        {mfaRequired ? 'Verify and sign in' : 'Sign In'}
                      </Button>
                      <Button
                        type="button"
                        variant="text"
                        size="small"
                        onClick={() => navigate('/forgot-password')}
                        sx={{ alignSelf: 'center', fontFamily: SANS, fontSize: 14, fontWeight: 400, color: isDark ? 'text.secondary' : '#475467', '&:hover': { bgcolor: 'transparent', textDecoration: 'underline' } }}
                      >
                        Forgot your Password?
                      </Button>
                    </Stack>
                  </Box>
                )}

          </Box>
        </motion.div>
      </Box>

      {/* RIGHT — photo panel from the design */}
      <Box sx={{ display: { xs: 'none', md: 'flex' }, width: { md: '50%', lg: 720 }, maxWidth: 720, flexShrink: 0, p: 1.5, pl: 0, position: 'relative', zIndex: 1 }}>
        <Box sx={{ flex: 1, position: 'relative', overflow: 'hidden', borderRadius: '30px', bgcolor: '#FFFFFF', border: '1px solid #F1F1F1', p: '9px' }}>
          <Box sx={{ position: 'relative', height: '100%', borderRadius: '17px', overflow: 'hidden' }}>
            <Box component="img" src={assetUrl('login/portrait.jpg')} alt="A HotelOpX front-desk team member at work" sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
            <Box component="img" src={assetUrl('login/logo-light.png')} alt="HotelOpX" sx={{ position: 'absolute', left: 40, top: 58, width: 144, height: 'auto' }} />

            <Box sx={{ position: 'absolute', left: 40, right: 40, bottom: 40 }}>
              <Box sx={{ position: 'relative' }}>
                {/* Stacked screenshots, as in the design's "drag ghost". */}
                <Box aria-hidden sx={{ position: 'absolute', right: { md: -8, lg: 20 }, top: -20, width: 155, height: 142, display: { md: 'none', lg: 'block' }, zIndex: 2 }}>
                  <Box component="img" src={assetUrl('login/card-life.png')} alt="" sx={{ ...ghostSx, left: 7, top: 18, transform: 'rotate(7deg)' }} />
                  <Box component="img" src={assetUrl('login/card-back.png')} alt="" sx={{ ...ghostSx, left: 23, top: 8 }} />
                  <Box sx={{ ...ghostSx, left: 39, top: -3, transform: 'rotate(-7deg)', bgcolor: '#B23A00', overflow: 'hidden' }}>
                    <Box component="img" src={assetUrl('login/card-life.png')} alt="" sx={{ position: 'absolute', height: '100%', width: '157%', left: '1.9%', top: '1.8%', maxWidth: 'none' }} />
                  </Box>
                  <Box component="img" src={assetUrl('login/cursor.svg')} alt="" sx={{ position: 'absolute', left: 94, top: 65, width: 36, height: 36 }} />
                </Box>

                <Box sx={{ p: '21.5px', borderRadius: '23px', bgcolor: 'rgba(0,0,0,0.8)', border: '1.5px solid rgba(255,255,255,0.6)', boxShadow: '0 8px 12px rgba(0,0,0,0.1)', color: '#FFFFFF', maxWidth: 532 }}>
                  <Typography sx={{ fontFamily: SERIF, fontSize: { md: 34, lg: 41.44 }, lineHeight: { md: '40px', lg: '49px' }, letterSpacing: '-0.02em', maxWidth: 489, mb: 2.5 }}>
                    A modern command layer for African hospitality.
                  </Typography>
                  <Typography sx={{ fontSize: 13.8, lineHeight: '21.3px', maxWidth: 485 }}>
                    Front desk, restaurant POS, housekeeping and night audit in one workspace that keeps working when the connection does not.
                  </Typography>
                </Box>
              </Box>

              <Stack direction="row" spacing={1} sx={{ mt: 3.5 }} flexWrap="wrap" useFlexGap>
                {[
                  { icon: 'login/check.svg', label: 'Audited & NDPR-ready' },
                  { icon: 'login/passcode.svg', label: 'One-tap code sign-in' },
                  { icon: 'login/cloud-offline.svg', label: 'Offline-first sync' }
                ].map((chip) => (
                  <Stack
                    key={chip.label}
                    direction="row"
                    alignItems="center"
                    spacing={1.2}
                    sx={{ px: 1.4, py: 1, borderRadius: '8px', bgcolor: '#111111', boxShadow: '0 16px 44px rgba(0,0,0,0.14), 0 5px 16px rgba(0,0,0,0.1)' }}
                  >
                    <Box component="img" src={assetUrl(chip.icon)} alt="" sx={{ width: 12, height: 12 }} />
                    <Typography sx={{ fontSize: 11, color: '#FFFFFF', whiteSpace: 'nowrap' }}>{chip.label}</Typography>
                  </Stack>
                ))}
              </Stack>
            </Box>
          </Box>
        </Box>
      </Box>
    </Box>
  );
};

export default LoginPage;
