import React, { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Mail,
  Lock,
  User,
  Phone,
  ShieldCheck,
  Award,
  Truck,
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { BrandLogo } from '../../components/ui/BrandLogo';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { ASSETS } from '../../lib/assets';
import { DURATION, EASE_OUT, SHAKE_KEYFRAMES, SOFT_SPRING } from '../../lib/motion';

// [6] Explicit friendly messages for empty fields vs invalid format
const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Please enter your email address.')
    .email('Please enter a valid email address.'),
  password: z.string().min(1, 'Please enter your password.'),
});

const signUpSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters.'),
    email: z
      .string()
      .trim()
      .min(1, 'Please enter your email address.')
      .email('Please enter a valid email address.'),
    phone: z
      .string()
      .trim()
      .regex(/^03\d{9}$/, 'Enter valid Pakistani mobile number (03XXXXXXXXX).'),
    password: z.string().min(6, 'Password must be at least 6 characters.'),
    confirmPassword: z.string().min(1, 'Please confirm your password.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

const forgotSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Please enter your email address.')
    .email('Please enter a valid email address.'),
});

type LoginFormValues = z.infer<typeof loginSchema>;
type SignUpFormValues = z.infer<typeof signUpSchema>;
type ForgotFormValues = z.infer<typeof forgotSchema>;

export interface AuthScreenProps {
  onLogin: (payload: {
    email: string;
    password: string;
    portal: 'customer' | 'admin';
    rememberMe: boolean;
  }) => Promise<void>;
  onSignUp: (payload: {
    name: string;
    email: string;
    phone: string;
    password: string;
  }) => Promise<void>;
  onGoogleLogin: () => Promise<void>;
  onForgotPassword: (email: string, portal?: 'customer' | 'admin') => Promise<void>;
  onBrowseAsGuest?: () => void;
  initialError?: string | null;
  initialPortal?: 'customer' | 'admin';
}

const REMEMBER_EMAIL_KEY = 'askari_remember_email';
const REMEMBER_ME_KEY = 'askari_remember_me';

export const AuthScreen: React.FC<AuthScreenProps> = ({
  onLogin,
  onSignUp,
  onGoogleLogin,
  onForgotPassword,
  onBrowseAsGuest,
  initialError = null,
  initialPortal = 'customer',
}) => {
  const reduced = useReducedMotion();
  const [portal, setPortal] = useState<'customer' | 'admin'>(initialPortal);
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>('login');
  // [6] Persist Remember Me preference across app restarts (Customer only)
  const [rememberMe, setRememberMe] = useState<boolean>(
    () => localStorage.getItem(REMEMBER_ME_KEY) !== 'false'
  );
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(initialError);
  const [resetSent, setResetSent] = useState(false);
  // [6] Synchronous lock prevents double-taps before state re-renders
  const actionLockRef = useRef(false);

  const loginForm = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      // [2] Never prefill email when opening on Admin tab
      email:
        initialPortal === 'admin'
          ? ''
          : localStorage.getItem(REMEMBER_ME_KEY) !== 'false'
          ? localStorage.getItem(REMEMBER_EMAIL_KEY) || ''
          : '',
      password: '',
    },
  });

  const signUpForm = useForm<SignUpFormValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { name: '', email: '', phone: '', password: '', confirmPassword: '' },
  });

  const forgotForm = useForm<ForgotFormValues>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: '' },
  });

  const switchPortal = (next: 'customer' | 'admin') => {
    if (actionLockRef.current) return;
    setPortal(next);
    // [3] Switching to Admin always forces email + password login view
    setMode('login');
    setAuthError(null);
    setResetSent(false);
    // [2] Clear prefilled email & password on Admin tab; restore remembered customer email on Customer tab
    if (next === 'admin') {
      loginForm.reset({ email: '', password: '' });
      forgotForm.reset({ email: '' });
    } else {
      const remembered =
        localStorage.getItem(REMEMBER_ME_KEY) !== 'false'
          ? localStorage.getItem(REMEMBER_EMAIL_KEY) || ''
          : '';
      loginForm.reset({ email: remembered, password: '' });
      forgotForm.reset({ email: '' });
    }
  };

  const handleLoginSubmit = loginForm.handleSubmit(async (values) => {
    if (actionLockRef.current) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setAuthError('No internet connection. Please check your Wi-Fi or mobile data and try again.');
      return;
    }
    actionLockRef.current = true;
    setAuthError(null);
    setSubmitting(true);
    try {
      // [2] Admin uses session-only persistence and never stores email in localStorage
      const effectiveRememberMe = portal === 'admin' ? false : rememberMe;
      if (portal === 'customer') {
        localStorage.setItem(REMEMBER_ME_KEY, String(rememberMe));
        if (rememberMe) {
          localStorage.setItem(REMEMBER_EMAIL_KEY, values.email);
        } else {
          localStorage.removeItem(REMEMBER_EMAIL_KEY);
        }
      }
      await onLogin({
        email: values.email,
        password: values.password,
        portal,
        rememberMe: effectiveRememberMe,
      });
    } catch (err: any) {
      setAuthError(
        err?.message ||
          (portal === 'admin'
            ? 'Invalid email or password.'
            : 'Unable to sign in. Please check your credentials.')
      );
    } finally {
      actionLockRef.current = false;
      setSubmitting(false);
    }
  });

  const handleSignUpSubmit = signUpForm.handleSubmit(async (values) => {
    // [3] Block customer signup from Admin tab
    if (portal === 'admin' || actionLockRef.current) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setAuthError('No internet connection. Please check your Wi-Fi or mobile data and try again.');
      return;
    }
    actionLockRef.current = true;
    setAuthError(null);
    setSubmitting(true);
    try {
      await onSignUp({
        name: values.name,
        email: values.email,
        phone: values.phone,
        password: values.password,
      });
    } catch (err: any) {
      setAuthError(err?.message || 'Unable to create account.');
    } finally {
      actionLockRef.current = false;
      setSubmitting(false);
    }
  });

  const handleForgotSubmit = forgotForm.handleSubmit(async (values) => {
    if (actionLockRef.current) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setAuthError('No internet connection. Please check your Wi-Fi or mobile data and try again.');
      return;
    }
    actionLockRef.current = true;
    setAuthError(null);
    setSubmitting(true);
    try {
      await onForgotPassword(values.email, portal);
      setResetSent(true);
    } catch (err: any) {
      setAuthError(err?.message || 'Could not send reset email.');
    } finally {
      actionLockRef.current = false;
      setSubmitting(false);
    }
  });

  const handleGoogle = async () => {
    // [3] Google login is only permitted for Customer portal
    if (portal === 'admin' || actionLockRef.current) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setAuthError('No internet connection. Please check your Wi-Fi or mobile data and try again.');
      return;
    }
    actionLockRef.current = true;
    setAuthError(null);
    setGoogleLoading(true);
    try {
      await onGoogleLogin();
    } catch (err: any) {
      setAuthError(err?.message || 'Google sign-in failed.');
    } finally {
      actionLockRef.current = false;
      setGoogleLoading(false);
    }
  };

  const isBusy = submitting || googleLoading;

  return (
    // [5] Scrollable viewport container with keyboard scroll-padding and safe-area breathing room
    <div className="flex-1 min-h-dvh w-full overflow-y-auto scroll-pb-24 flex flex-col bg-[#0B3D2E] md:items-center md:justify-center md:p-6 lg:p-10">
      <div className="flex-1 md:flex-none w-full md:max-w-[440px] lg:max-w-[960px] flex flex-col lg:grid lg:grid-cols-12 lg:gap-8 lg:items-center">
        {/* Green Hero Panel (Top banner on phone/tablet, Left panel on desktop) */}
        <div className="relative h-40 sm:h-48 md:h-56 lg:h-[580px] lg:col-span-6 shrink-0 md:rounded-t-[24px] lg:rounded-[28px] overflow-hidden lg:border lg:border-white/15 lg:shadow-2xl">
          <img
            src={ASSETS.heroSolarHome}
            alt="Askari Solar House"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#0B3D2E]/80 via-[#0B3D2E]/55 to-[#0B3D2E] lg:bg-gradient-to-t lg:from-[#0B3D2E]/95 lg:via-[#0B3D2E]/55 lg:to-[#0B3D2E]/75" />

          <div className="absolute inset-x-4 top-4 pt-safe md:pt-0 lg:inset-x-7 lg:top-7 flex items-center justify-between">
            <BrandLogo variant="light" size="md" />
            {onBrowseAsGuest && portal === 'customer' && (
              <button
                type="button"
                onClick={onBrowseAsGuest}
                className="min-h-[44px] md:min-h-[36px] text-xs font-semibold text-[#FFC93C] md:hover:underline px-3 py-1.5 rounded-xl bg-white/10 lg:bg-white/15 cursor-pointer"
              >
                Browse Shop
              </button>
            )}
          </div>

          <div className="hidden lg:block absolute inset-x-7 bottom-24 space-y-2.5 text-white">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#FFC93C]">
              Askari Solar Energy · Pakistan
            </span>
            <h1 className="font-display text-3xl font-bold leading-tight">
              Power Your Home With Clean Solar Energy
            </h1>
            <p className="text-sm text-white/85 leading-relaxed max-w-md">
              Tier-1 solar panels, hybrid inverters, lithium batteries, and turnkey kits with transparent PKR pricing and Cash on Delivery nationwide.
            </p>
          </div>

          <div className="absolute inset-x-4 bottom-3 sm:bottom-4 lg:inset-x-7 lg:bottom-7 grid grid-cols-3 gap-2">
            <div className="bg-white/12 backdrop-blur-xs rounded-xl px-2.5 py-2 flex items-center gap-1.5 text-white">
              <ShieldCheck className="w-4 h-4 text-[#FFC93C] shrink-0" />
              <span className="text-[11px] font-medium truncate">Warranty</span>
            </div>
            <div className="bg-white/12 backdrop-blur-xs rounded-xl px-2.5 py-2 flex items-center gap-1.5 text-white">
              <Award className="w-4 h-4 text-[#FFC93C] shrink-0" />
              <span className="text-[11px] font-medium truncate">Genuine</span>
            </div>
            <div className="bg-white/12 backdrop-blur-xs rounded-xl px-2.5 py-2 flex items-center gap-1.5 text-white">
              <Truck className="w-4 h-4 text-[#FFC93C] shrink-0" />
              <span className="text-[11px] font-medium truncate">Fast Delivery</span>
            </div>
          </div>
        </div>

        {/* Auth Form Card (Full-screen sheet on phone, max-w-[440px] centered card on tablet/desktop) */}
        <div className="flex-1 lg:col-span-6 flex lg:justify-center">
          {/* [5] Explicit calc() bottom safe padding prevents CSS cascade override of bottom margin/cutoff */}
          <div className="w-full md:max-w-[440px] mx-auto bg-[#F4F8F5] md:bg-white rounded-t-[24px] md:rounded-t-none md:rounded-b-[24px] lg:rounded-[24px] px-5 pt-5 pb-[calc(2.75rem+env(safe-area-inset-bottom,0px))] md:p-7 flex flex-col gap-4 shadow-2xl">
            {/* [4] Askari Solar logo & tagline at top of the auth card */}
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#DCE7E0]/80">
              <div className="min-w-0">
                <BrandLogo variant="dark" size="sm" />
                <p className="text-[11px] font-medium text-[#3F534A] mt-1">
                  Clean solar energy &amp; honest PKR pricing across Pakistan
                </p>
              </div>
              {/* [2] Show STAFF badge only when Admin tab is selected */}
              {portal === 'admin' && (
                <span className="shrink-0 px-2.5 py-1 rounded-lg bg-[#0B3D2E] text-[#FFC93C] text-[10px] font-bold tracking-wide uppercase">
                  STAFF
                </span>
              )}
            </div>

            {/* Customer | Admin toggle with sliding dark green pill */}
            <div className="grid grid-cols-2 p-1 bg-[#EAF2ED] rounded-xl relative">
              {(['customer', 'admin'] as const).map((p) => {
                const isSelected = portal === p;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => switchPortal(p)}
                    className={`relative min-h-[44px] md:min-h-[40px] rounded-[10px] text-xs font-semibold transition-colors cursor-pointer ${
                      isSelected
                        ? 'text-white'
                        : // [2] Darker inactive tab text for WCAG AA contrast
                          'text-[#374B43] md:hover:text-[#12221B]'
                    }`}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId={reduced ? undefined : 'auth-portal-pill'}
                        transition={SOFT_SPRING}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-[10px] bg-[#0B3D2E] shadow-xs"
                      />
                    )}
                    <span className="relative z-10">
                      {p === 'customer' ? 'Customer' : 'Admin'}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* [3] Login / Sign Up sub-tabs hidden when Admin portal is selected */}
            {portal === 'customer' && mode !== 'forgot' && (
              <div className="flex border-b border-[#DCE7E0]">
                {(['login', 'signup'] as const).map((m) => {
                  const isActive = mode === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setMode(m);
                        setAuthError(null);
                      }}
                      className={`relative flex-1 min-h-[44px] md:min-h-0 pb-2.5 text-sm font-semibold transition-colors cursor-pointer ${
                        isActive
                          ? 'text-[#0B3D2E]'
                          : // [2] Darker inactive sub-tab text for WCAG AA contrast
                            'text-[#374B43]'
                      }`}
                    >
                      <span>{m === 'login' ? 'Login' : 'Sign Up'}</span>
                      {isActive && (
                        <motion.span
                          layoutId={reduced ? undefined : 'auth-mode-underline'}
                          transition={SOFT_SPRING}
                          aria-hidden="true"
                          className="absolute bottom-0 inset-x-0 h-[2px] bg-[#059669]"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {authError && (
              <motion.div
                key={authError}
                role="alert"
                initial={reduced ? { opacity: 0 } : { opacity: 0, x: 0 }}
                animate={reduced ? { opacity: 1 } : { opacity: 1, x: SHAKE_KEYFRAMES }}
                transition={{ duration: 0.28, ease: 'easeOut' }}
                className="flex items-start gap-2 bg-[#FEE2E2] border border-[#FECACA] text-[#B91C1C] rounded-xl p-3 text-xs font-medium"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </motion.div>
            )}

            <AnimatePresence mode="wait" initial={false}>
              {mode === 'forgot' ? (
                <motion.form
                  key="forgot-form"
                  initial={reduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
                  transition={{ duration: DURATION.fast, ease: EASE_OUT }}
                  onSubmit={handleForgotSubmit}
                  className="space-y-4"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setAuthError(null);
                      setResetSent(false);
                    }}
                    className="inline-flex items-center gap-1.5 min-h-[44px] md:min-h-0 text-xs font-semibold text-[#047857] md:hover:text-[#065F46] md:hover:underline cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Back to Login
                  </button>

                  <div>
                    <h2 className="text-lg font-bold text-[#12221B]">Reset Password</h2>
                    <p className="text-xs text-[#3F534A] mt-0.5">
                      Enter your registered email and we will send a password reset link.
                    </p>
                  </div>

                  {resetSent ? (
                    <div className="bg-[#DCFCE7] border border-[#BBF7D0] text-[#15803D] rounded-xl p-3.5 text-xs font-medium flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>
                        {/* [4] Admin forgot password never reveals whether an account exists */}
                        {portal === 'admin'
                          ? 'If this email is registered, a reset link has been sent.'
                          : 'Password reset link sent! Check your inbox and return to Login.'}
                      </span>
                    </div>
                  ) : (
                    <>
                      <Input
                        label="Email Address"
                        type="email"
                        inputMode="email"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        placeholder="name@example.com"
                        leftIcon={<Mail className="w-4 h-4" />}
                        error={forgotForm.formState.errors.email?.message}
                        {...forgotForm.register('email')}
                        autoComplete={portal === 'admin' ? 'off' : 'email'}
                      />
                      <Button
                        type="submit"
                        fullWidth
                        loading={submitting}
                        disabled={isBusy}
                        className="!bg-[#059669] md:hover:!bg-[#047857] !font-bold text-white shadow-md"
                      >
                        Send Reset Link
                      </Button>
                    </>
                  )}
                </motion.form>
              ) : mode === 'signup' && portal === 'customer' ? (
                <motion.form
                  key="signup-form"
                  initial={reduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
                  transition={{ duration: DURATION.fast, ease: EASE_OUT }}
                  onSubmit={handleSignUpSubmit}
                  className="space-y-3"
                >
                  <Input
                    label="Full Name"
                    autoComplete="name"
                    placeholder="e.g. Muhammad Anas"
                    leftIcon={<User className="w-4 h-4" />}
                    error={signUpForm.formState.errors.name?.message}
                    {...signUpForm.register('name')}
                  />
                  {/* [6] Email keyboard, lowercase & no autocorrect */}
                  <Input
                    label="Email Address"
                    type="email"
                    inputMode="email"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    autoComplete="email"
                    placeholder="name@example.com"
                    leftIcon={<Mail className="w-4 h-4" />}
                    error={signUpForm.formState.errors.email?.message}
                    {...signUpForm.register('email')}
                  />
                  <Input
                    label="Phone Number"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="03001234567"
                    leftIcon={<Phone className="w-4 h-4" />}
                    error={signUpForm.formState.errors.phone?.message}
                    {...signUpForm.register('phone')}
                  />
                  {/* [1] "Minimum 6 characters" shown only on Sign Up tab */}
                  <Input
                    label="Password"
                    isPassword
                    autoComplete="new-password"
                    placeholder="Minimum 6 characters"
                    leftIcon={<Lock className="w-4 h-4" />}
                    error={signUpForm.formState.errors.password?.message}
                    {...signUpForm.register('password')}
                  />
                  <Input
                    label="Confirm Password"
                    isPassword
                    autoComplete="new-password"
                    placeholder="Re-enter password"
                    leftIcon={<Lock className="w-4 h-4" />}
                    error={signUpForm.formState.errors.confirmPassword?.message}
                    {...signUpForm.register('confirmPassword')}
                  />

                  <div className="pt-1">
                    {/* [2] Darker emerald button with bold white text for sunlight contrast */}
                    <Button
                      type="submit"
                      fullWidth
                      loading={submitting}
                      disabled={isBusy}
                      className="!bg-[#059669] md:hover:!bg-[#047857] !font-bold text-white shadow-md"
                    >
                      Create Customer Account
                    </Button>
                  </div>
                </motion.form>
              ) : (
                <motion.form
                  key={`login-form-${portal}`}
                  initial={reduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
                  transition={{ duration: DURATION.fast, ease: EASE_OUT }}
                  onSubmit={handleLoginSubmit}
                  className="space-y-3.5"
                >
                  {portal === 'admin' && (
                    /* [1] Neutral staff access notice (no Firestore, roles, or internal details) */
                    <p className="bg-[#EAF2ED] border border-[#DCE7E0] rounded-xl px-3 py-2 text-xs font-medium text-[#374B43]">
                      Authorized staff access only.
                    </p>
                  )}

                  {/* [2] & [6] Email keyboard, lowercase, no autocorrect; autoComplete="off" on Admin */}
                  <Input
                    label="Email Address"
                    type="email"
                    inputMode="email"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    placeholder={portal === 'admin' ? 'Enter your email' : 'name@example.com'}
                    leftIcon={<Mail className="w-4 h-4" />}
                    error={loginForm.formState.errors.email?.message}
                    {...loginForm.register('email')}
                    autoComplete={portal === 'admin' ? 'off' : 'email'}
                  />

                  {/* [1] Login tab uses "Enter your password" instead of "Minimum 6 characters" */}
                  <Input
                    label="Password"
                    isPassword
                    placeholder="Enter your password"
                    leftIcon={<Lock className="w-4 h-4" />}
                    error={loginForm.formState.errors.password?.message}
                    {...loginForm.register('password')}
                    autoComplete={portal === 'admin' ? 'off' : 'current-password'}
                  />

                  {/* [2] Hide "Remember me" on Admin tab */}
                  <div
                    className={`flex items-center text-xs min-h-[44px] md:min-h-0 ${
                      portal === 'admin' ? 'justify-end' : 'justify-between'
                    }`}
                  >
                    {portal === 'customer' && (
                      <label className="inline-flex items-center gap-2 text-[#12221B] font-medium cursor-pointer select-none py-2 md:py-0">
                        <input
                          type="checkbox"
                          checked={rememberMe}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setRememberMe(checked);
                            localStorage.setItem(REMEMBER_ME_KEY, String(checked));
                            if (!checked) {
                              localStorage.removeItem(REMEMBER_EMAIL_KEY);
                            }
                          }}
                          className="w-4 h-4 rounded border-[#DCE7E0] accent-[#059669]"
                        />
                        <span>Remember me</span>
                      </label>
                    )}
                    {/* [2] Green link color for Forgot password? */}
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setAuthError(null);
                        setResetSent(false);
                      }}
                      className="font-semibold text-[#047857] md:hover:text-[#065F46] md:hover:underline cursor-pointer py-2 md:py-0"
                    >
                      Forgot password?
                    </button>
                  </div>

                  {/* [2] & [6] Darker emerald button + bold white text + spinner & disabled while loading */}
                  <Button
                    type="submit"
                    fullWidth
                    loading={submitting}
                    disabled={isBusy}
                    className="!bg-[#059669] md:hover:!bg-[#047857] !font-bold text-white shadow-md"
                  >
                    {portal === 'admin' ? 'Login to Admin Panel' : 'Login'}
                  </Button>

                  {/* [3] Google sign-in hidden when Admin tab is selected */}
                  {portal === 'customer' && (
                    <>
                      <div className="relative flex items-center py-1">
                        <div className="flex-grow border-t border-[#DCE7E0]" />
                        {/* [2] Darker "or" divider label for WCAG AA contrast */}
                        <span className="shrink mx-3 text-xs font-medium text-[#3F534A]">
                          or
                        </span>
                        <div className="flex-grow border-t border-[#DCE7E0]" />
                      </div>

                      <Button
                        type="button"
                        variant="outline"
                        fullWidth
                        loading={googleLoading}
                        disabled={isBusy}
                        onClick={handleGoogle}
                        className="border-[#B7CCC0] font-semibold"
                      >
                        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                          <path
                            fill="#4285F4"
                            d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.58-5.17 3.58-8.97z"
                          />
                          <path
                            fill="#34A853"
                            d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96h-3.98v3.14C3.515 21.3 7.565 24 12.255 24z"
                          />
                          <path
                            fill="#FBBC05"
                            d="M5.535 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.14z"
                          />
                          <path
                            fill="#EA4335"
                            d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0 7.565 0 3.515 2.7 1.555 6.62l3.98 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                          />
                        </svg>
                        <span>Continue with Google</span>
                      </Button>
                    </>
                  )}
                </motion.form>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
};
