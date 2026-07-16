import { FormEvent, useState, type HTMLAttributes, type ReactNode } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { signupSchema } from '@ramakoti/shared';
import { useAuth } from '../hooks/useAuth';
import { api } from '../api/client';

export function LandingPage() {
  const { user, loading } = useAuth();
  if (!loading && user) {
    return <Navigate to="/app/home" replace />;
  }

  return (
    <div className="page">
      <section className="hero" aria-label="Ramakoti welcome">
        <div className="hero-inner">
          <h1 className="brand">Ramakoti</h1>
          <p className="headline">Count every chant with calm attention.</p>
          <p className="lede">
            Your spiritual companion for accurate counting — sync progress across phone and web after
            you sign in.
          </p>
          <div className="cta-row">
            <Link className="btn btn-primary" to="/sign-up">
              Sign up
            </Link>
            <Link className="btn btn-ghost" to="/sign-in">
              Sign in
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

export function SignUpPage() {
  const { user, signUp, loading } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!loading && user) {
    return <Navigate to="/app/home" replace />;
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setFieldErrors({});

    const parsed = signupSchema.safeParse({ username, email, password, confirmPassword });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!next[key]) next[key] = issue.message;
      }
      setFieldErrors(next);
      return;
    }

    setSubmitting(true);
    try {
      await signUp({
        username: parsed.data.username,
        email: parsed.data.email,
        password: parsed.data.password,
      });
      navigate('/app/home', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create account.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout title="Create your account" sub="Username, email, and a strong password.">
      <form className="form" onSubmit={onSubmit} noValidate>
        {error ? <p className="form-error">{error}</p> : null}
        <Field
          label="Username"
          name="username"
          autoComplete="username"
          value={username}
          onChange={setUsername}
          error={fieldErrors.username}
        />
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={setEmail}
          error={fieldErrors.email}
        />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={setPassword}
          error={fieldErrors.password}
        />
        <Field
          label="Confirm password"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={setConfirmPassword}
          error={fieldErrors.confirmPassword}
        />
        <button className="btn btn-primary" type="submit" disabled={submitting}>
          {submitting ? 'Creating…' : 'Sign up'}
        </button>
      </form>
      <p className="form-footer">
        Already have an account? <Link to="/sign-in">Sign in</Link>
      </p>
    </AuthLayout>
  );
}

export function SignInPage() {
  const { user, signIn, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const notice = (location.state as { notice?: string } | null)?.notice;
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!loading && user) {
    return <Navigate to="/app/home" replace />;
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password) {
      setError('Enter your username and password.');
      return;
    }
    setSubmitting(true);
    try {
      await signIn(username.trim(), password);
      navigate('/app/home', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout title="Sign in" sub="Use your username and password.">
      {notice ? <p className="form-success">{notice}</p> : null}
      <form className="form" onSubmit={onSubmit} noValidate>
        {error ? <p className="form-error">{error}</p> : null}
        <Field
          label="Username"
          name="username"
          autoComplete="username"
          value={username}
          onChange={setUsername}
        />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={setPassword}
        />
        <button className="btn btn-primary" type="submit" disabled={submitting}>
          {submitting ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
      <Link className="muted-link" to="/forgot-password">
        Forgot password?
      </Link>
      <p className="form-footer">
        New here? <Link to="/sign-up">Create an account</Link>
      </p>
    </AuthLayout>
  );
}

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);
    try {
      const result = await api.forgotPassword(email.trim().toLowerCase());
      setMessage(result.message);
      sessionStorage.setItem('ramakoti_reset_email', email.trim().toLowerCase());
      navigate('/forgot-password/otp', { replace: false });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send code.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Forgot password"
      sub="Enter the email on your account. We’ll send a 6-digit code."
    >
      {message ? <p className="form-success">{message}</p> : null}
      <form className="form" onSubmit={onSubmit} noValidate>
        {error ? <p className="form-error">{error}</p> : null}
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={setEmail}
        />
        <button className="btn btn-primary" type="submit" disabled={submitting}>
          {submitting ? 'Sending…' : 'Send code'}
        </button>
      </form>
      <p className="form-footer">
        <Link to="/sign-in">Back to sign in</Link>
      </p>
    </AuthLayout>
  );
}

export function ForgotOtpPage() {
  const navigate = useNavigate();
  const email = sessionStorage.getItem('ramakoti_reset_email') ?? '';
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);

  if (!email) {
    return <Navigate to="/forgot-password" replace />;
  }

  const masked = maskEmail(email);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await api.verifyOtp(email, otp.trim());
      sessionStorage.setItem('ramakoti_reset_otp', otp.trim());
      navigate('/forgot-password/reset');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not verify code.');
    } finally {
      setSubmitting(false);
    }
  }

  async function onResend() {
    setError('');
    setInfo('');
    setResending(true);
    try {
      const result = await api.forgotPassword(email);
      setInfo(result.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not resend code.');
    } finally {
      setResending(false);
    }
  }

  return (
    <AuthLayout title="Enter code" sub={`Enter the 6-digit code sent to ${masked}.`}>
      {info ? <p className="form-success">{info}</p> : null}
      <form className="form" onSubmit={onSubmit} noValidate>
        {error ? <p className="form-error">{error}</p> : null}
        <Field
          label="6-digit code"
          name="otp"
          inputMode="numeric"
          autoComplete="one-time-code"
          value={otp}
          onChange={setOtp}
        />
        <button className="btn btn-primary" type="submit" disabled={submitting}>
          {submitting ? 'Verifying…' : 'Verify code'}
        </button>
        <button className="btn btn-ghost" type="button" onClick={onResend} disabled={resending}>
          {resending ? 'Resending…' : 'Resend code'}
        </button>
      </form>
      <p className="form-footer">
        <Link to="/forgot-password">Use a different email</Link>
      </p>
    </AuthLayout>
  );
}

export function ForgotResetPage() {
  const navigate = useNavigate();
  const email = sessionStorage.getItem('ramakoti_reset_email') ?? '';
  const otp = sessionStorage.getItem('ramakoti_reset_otp') ?? '';
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!email || !otp) {
    return <Navigate to="/forgot-password" replace />;
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const { resetPasswordSchema } = await import('@ramakoti/shared');
      const parsed = resetPasswordSchema.safeParse({
        email,
        otp,
        newPassword,
        confirmPassword,
      });
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message ?? 'Invalid password.');
        return;
      }
      const result = await api.resetPassword({
        email,
        otp,
        newPassword: parsed.data.newPassword,
      });
      sessionStorage.removeItem('ramakoti_reset_email');
      sessionStorage.removeItem('ramakoti_reset_otp');
      navigate('/sign-in', { state: { notice: result.message } });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update password.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout title="Set new password" sub="Choose a new password for your account.">
      <form className="form" onSubmit={onSubmit} noValidate>
        {error ? <p className="form-error">{error}</p> : null}
        <Field
          label="New password"
          name="newPassword"
          type="password"
          autoComplete="new-password"
          value={newPassword}
          onChange={setNewPassword}
        />
        <Field
          label="Confirm new password"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={setConfirmPassword}
        />
        <button className="btn btn-primary" type="submit" disabled={submitting}>
          {submitting ? 'Saving…' : 'Update password'}
        </button>
      </form>
    </AuthLayout>
  );
}

function AuthLayout({
  title,
  sub,
  children,
}: {
  title: string;
  sub: string;
  children: ReactNode;
}) {
  return (
    <div className="auth-shell">
      <div className="auth-card">
        <Link to="/" className="auth-brand">
          Ramakoti
        </Link>
        <h1 className="auth-title">{title}</h1>
        <p className="auth-sub">{sub}</p>
        {children}
      </div>
    </div>
  );
}

function Field({
  label,
  name,
  value,
  onChange,
  type = 'text',
  autoComplete,
  inputMode,
  error,
}: {
  label: string;
  name: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  autoComplete?: string;
  inputMode?: HTMLAttributes<HTMLInputElement>['inputMode'];
  error?: string;
}) {
  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <input
        id={name}
        name={name}
        type={type}
        autoComplete={autoComplete}
        inputMode={inputMode}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={Boolean(error)}
      />
      {error ? <p className="field-error">{error}</p> : null}
    </div>
  );
}

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return email;
  if (local.length <= 2) return `${local[0] ?? ''}***@${domain}`;
  return `${local.slice(0, 2)}***@${domain}`;
}
