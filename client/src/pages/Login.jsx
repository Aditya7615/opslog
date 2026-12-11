import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Activity, ArrowRight, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { getErrorMessage } from '../api/client.js';
import Button from '../components/Button.jsx';
import { Input } from '../components/Field.jsx';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const Login = () => {
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const isRegister = mode === 'register';

  const update = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setFieldErrors({});
    setFormError('');
  };

  const useDemo = () => {
    setMode('login');
    setForm({ name: '', email: 'admin@opslog.dev', password: 'opslog-demo-123' });
    setFieldErrors({});
    setFormError('');
  };

  const validate = () => {
    const errors = {};
    if (isRegister && form.name.trim().length < 2) errors.name = 'Enter your full name.';
    if (!EMAIL_PATTERN.test(form.email.trim())) errors.email = 'Enter a valid email address.';
    if (!form.password) errors.password = 'Password is required.';
    else if (isRegister && form.password.length < 8) errors.password = 'Use at least 8 characters.';
    return errors;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');

    const errors = validate();
    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      return;
    }

    setSubmitting(true);
    try {
      if (isRegister) {
        await register(form.name.trim(), form.email.trim(), form.password);
      } else {
        await login(form.email.trim(), form.password);
      }
      const from = location.state?.from?.pathname || '/';
      navigate(from, { replace: true });
    } catch (error) {
      const details = error.response?.data?.details;
      if (details?.length) {
        const mapped = {};
        details.forEach((item) => {
          if (item.field) mapped[item.field] = item.message;
        });
        setFieldErrors(mapped);
      }
      setFormError(getErrorMessage(error, 'Could not sign you in.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto grid min-h-screen w-full max-w-5xl items-center gap-12 px-6 py-12 lg:grid-cols-2">
      <div className="hidden lg:block">
        <div className="mb-8 flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-md bg-ink text-white">
            <Activity className="h-5 w-5" strokeWidth={2} />
          </span>
          <span className="text-base font-semibold tracking-tight text-ink">OpsLog</span>
        </div>
        <h1 className="text-3xl font-semibold leading-tight tracking-tight text-ink">
          Incident response without the noise.
        </h1>
        <p className="mt-3 max-w-md text-sm leading-6 text-zinc-500">
          Log outages, drive the timeline, and keep the service status honest. Built for teams that want a clear
          record of what happened and why.
        </p>
        <ul className="mt-8 space-y-3 text-sm text-zinc-600">
          {[
            'P1–P4 severity with forward-only status transitions',
            'Timestamped timeline updates from every responder',
            'Live MTTR and active severity metrics',
          ].map((item) => (
            <li key={item} className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" strokeWidth={1.75} />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="w-full justify-self-center lg:max-w-md">
        <div className="mb-6 flex items-center gap-2 lg:hidden">
          <span className="flex h-9 w-9 items-center justify-center rounded-md bg-ink text-white">
            <Activity className="h-5 w-5" strokeWidth={2} />
          </span>
          <span className="text-base font-semibold tracking-tight text-ink">OpsLog</span>
        </div>

        <div className="card p-6 sm:p-8">
          <h2 className="text-lg font-semibold tracking-tight text-ink">
            {isRegister ? 'Create your account' : 'Sign in to OpsLog'}
          </h2>
          <p className="mt-1 text-sm text-zinc-500">
            {isRegister ? 'Start tracking incidents with your team.' : 'Use your team credentials to continue.'}
          </p>

          <form className="mt-6 space-y-4" onSubmit={handleSubmit} noValidate>
            {isRegister && (
              <Input
                label="Full name"
                name="name"
                type="text"
                autoComplete="name"
                placeholder="Riley Ops"
                value={form.name}
                onChange={update}
                error={fieldErrors.name}
                disabled={submitting}
              />
            )}

            <Input
              label="Email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@company.com"
              value={form.email}
              onChange={update}
              error={fieldErrors.email}
              disabled={submitting}
            />

            <Input
              label="Password"
              name="password"
              type="password"
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              placeholder={isRegister ? 'At least 8 characters' : '••••••••'}
              value={form.password}
              onChange={update}
              error={fieldErrors.password}
              disabled={submitting}
            />

            {formError && (
              <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
                {formError}
              </div>
            )}

            <Button type="submit" className="w-full" loading={submitting}>
              {isRegister ? 'Create account' : 'Sign in'}
              {!submitting && <ArrowRight className="h-4 w-4" strokeWidth={1.75} />}
            </Button>
          </form>

          <div className="mt-5 flex items-center justify-between text-sm">
            <button
              type="button"
              className="font-medium text-zinc-600 underline-offset-4 hover:text-ink hover:underline"
              onClick={() => switchMode(isRegister ? 'login' : 'register')}
            >
              {isRegister ? 'I already have an account' : 'Create an account'}
            </button>
            {!isRegister && (
              <button
                type="button"
                className="text-zinc-500 underline-offset-4 hover:text-ink hover:underline"
                onClick={useDemo}
              >
                Use demo account
              </button>
            )}
          </div>
        </div>

        <p className="mt-4 text-center text-xs text-zinc-400">
          Demo: admin@opslog.dev · opslog-demo-123
        </p>
      </div>
    </div>
  );
};

export default Login;
