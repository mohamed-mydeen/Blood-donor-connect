import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { api, ApiError } from '../api';
import { useAuth } from '../auth';
import { bloodGroups } from '../types';
import type { BloodGroup } from '../types';

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const isRegister = mode === 'register';
  const { session, signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const reduceMotion = useReducedMotion();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [registrationReceived, setRegistrationReceived] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState('');
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    bloodGroup: '' as BloodGroup | '',
    city: '',
    area: '',
  });
  const prefilledEmail = (location.state as { registeredEmail?: string } | null)?.registeredEmail || '';

  useEffect(() => {
    if (!isRegister && prefilledEmail) {
      setForm((current) => ({ ...current, email: prefilledEmail }));
    }
  }, [isRegister, prefilledEmail]);

  useEffect(() => {
    if (!registrationReceived || !isRegister) return undefined;
    const timeout = window.setTimeout(() => {
      navigate('/login', {
        replace: true,
        state: { registeredEmail },
      });
    }, 1500);
    return () => window.clearTimeout(timeout);
  }, [isRegister, navigate, registeredEmail, registrationReceived]);

  if (session) return <Navigate to="/dashboard" replace />;

  function update(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (isRegister) {
        await api.register({
          name: form.name,
          email: form.email,
          password: form.password,
          phone: form.phone,
          bloodGroup: form.bloodGroup as BloodGroup,
          city: form.city,
          area: form.area || undefined,
        });
        setForm((current) => ({ ...current, password: '' }));
        setRegisteredEmail(form.email);
        setRegistrationReceived(true);
      } else {
        await signIn(form.email, form.password);
        navigate('/dashboard');
      }
    } catch (reason) {
      setError(reason instanceof ApiError || reason instanceof Error ? reason.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="auth-page">
      <div className="auth-aside">
        <span className="eyebrow">A COMMUNITY THAT CARES</span>
        <h1>{isRegister ? 'Be someone’s' : 'Welcome'}<br /><span>{isRegister ? 'reason to hope.' : 'back.'}</span></h1>
        <p>{isRegister ? 'A few details can help connect a neighbor to the gift of life.' : 'Your donor community is here whenever you need it.'}</p>
        <div className="auth-aside-note"><span>♥</span><p>One donation can save up to three lives.</p></div>
      </div>
      <AnimatePresence mode="wait" initial={false}>
      {registrationReceived && isRegister ? (
        <motion.div
          key="registration-success"
          className="auth-card registration-success"
          role="status"
          aria-live="polite"
          initial={reduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
          transition={{ duration: reduceMotion ? 0 : 0.28, ease: 'easeOut' }}
        >
          <motion.div
            className="registration-check"
            aria-hidden="true"
            initial={reduceMotion ? false : { opacity: 0, scale: 0.75 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: reduceMotion ? 0 : 0.4, delay: reduceMotion ? 0 : 0.08, ease: 'easeOut' }}
          >
            <svg viewBox="0 0 48 48" focusable="false">
              <path
                d="M13 24.5 20.5 32 36 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </motion.div>
          <span className="eyebrow">THANK YOU</span>
          <h2>Registration request received</h2>
          <p className="form-intro">Please sign in to continue.</p>
        </motion.div>
      ) : (
      <motion.div
        key={isRegister ? 'register' : 'login'}
        className="auth-card"
        initial={reduceMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
        transition={{ duration: reduceMotion ? 0 : 0.24, ease: 'easeOut' }}
      >
        <span className="eyebrow">{isRegister ? 'JOIN OUR COMMUNITY' : 'YOUR ACCOUNT'}</span>
        <h2>{isRegister ? 'Create your account' : 'Sign in'}</h2>
        <p className="form-intro">{isRegister ? 'Register as a donor and make a difference.' : 'Enter your details to access your donor profile.'}</p>
        {error && <div className="notice notice-error" role="alert">{error}</div>}
        <form className="auth-form" onSubmit={submit}>
          {isRegister && <>
            <label>Full name<input autoComplete="name" required value={form.name} onChange={(event) => update('name', event.target.value)} placeholder="Your name" /></label>
          </>}
          <label>Email address<input type="email" autoComplete="email" required value={form.email} onChange={(event) => update('email', event.target.value)} placeholder="you@example.com" /></label>
          <label>Password<input autoFocus={!isRegister && !!prefilledEmail} type="password" autoComplete={isRegister ? 'new-password' : 'current-password'} minLength={8} required value={form.password} onChange={(event) => update('password', event.target.value)} placeholder="At least 8 characters" /></label>
          {isRegister && <>
            <label>Phone number<input type="tel" autoComplete="tel" required value={form.phone} onChange={(event) => update('phone', event.target.value)} placeholder="Your phone number" /></label>
            <label>Blood group<select required value={form.bloodGroup} onChange={(event) => update('bloodGroup', event.target.value)}><option value="">Select blood group</option>{bloodGroups.map((group) => <option key={group} value={group}>{group}</option>)}</select></label>
            <label>City<input autoComplete="address-level2" required value={form.city} onChange={(event) => update('city', event.target.value)} placeholder="Your city" /></label>
            <label>Area <span className="optional">(optional)</span><input value={form.area} onChange={(event) => update('area', event.target.value)} placeholder="Neighborhood or area" /></label>
          </>}
          <button className="button button-primary full-button" type="submit" disabled={busy}>
            {busy ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'} <span aria-hidden="true">→</span>
          </button>
        </form>
        <p className="auth-switch">{isRegister ? 'Already have an account?' : 'New to the community?'} <Link to={isRegister ? '/login' : '/register'}>{isRegister ? 'Sign in' : 'Register as a donor'}</Link></p>
      </motion.div>
      )}
      </AnimatePresence>
    </section>
  );
}
