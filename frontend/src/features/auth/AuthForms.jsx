import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { toast } from 'sonner';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { api } from '@/services/api';
import { setCredentials } from '@/app/store';
import { getDashboardPath } from '@/lib/utils';

function AuthFrame({ title, children }) {
  return (
    <main className="min-h-screen bg-[#F8FAF6] flex items-center justify-center p-4">
      <section className="card w-full max-w-md bg-white p-7 sm:p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <Link to="/"><BrandLogo /></Link>
          <h1 className="mt-4 text-xl font-bold text-[#17221A]">{title}</h1>
        </div>
        {children}
      </section>
    </main>
  );
}

function FormError({ message, errors }) {
  const fieldErrors = (errors || []).map(({ field, message: errorMessage }) => `${field}: ${errorMessage}`);
  const messages = [...new Set([message, ...fieldErrors].filter(Boolean))];
  if (!messages.length) return null;
  return (
    <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
      {messages.map((item) => <p key={item}>{item}</p>)}
    </div>
  );
}

function errorDetails(error, fallback) {
  return {
    message: error.response?.data?.message || fallback,
    errors: error.response?.data?.errors || [],
  };
}

export function RegisterPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState(searchParams.get('role') === 'OWNER' ? 'OWNER' : 'FARMER');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const submit = async (event) => {
    event.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const response = await api.post('/auth/register', { name, email, password, role });
      const { user, accessToken } = response.data.data;
      dispatch(setCredentials({ user, accessToken }));
      toast.success(`Welcome, ${user.name}!`);
      if (!user.profileCompleted && user.role === 'FARMER') navigate('/farmer/profile', { replace: true });
      else if (!user.profileCompleted && user.role === 'OWNER') navigate('/owner/business-profile', { replace: true });
      else navigate(getDashboardPath(user.role), { replace: true });
    } catch (requestError) {
      setError(errorDetails(requestError, 'Unable to create your account.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthFrame title="Create your account">
      <form onSubmit={submit} className="space-y-4">
        {error && <FormError {...error} />}
        <div>
          <label htmlFor="register-name" className="mb-1.5 block text-xs font-semibold text-[#17221A]">Full name</label>
          <input id="register-name" className="input-field" autoComplete="name" required minLength={2} maxLength={120} value={name} onChange={(event) => setName(event.target.value)} />
        </div>
        <div>
          <label htmlFor="register-email" className="mb-1.5 block text-xs font-semibold text-[#17221A]">Email address</label>
          <input id="register-email" className="input-field" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
        </div>
        <div>
          <label htmlFor="register-role" className="mb-1.5 block text-xs font-semibold text-[#17221A]">I am a</label>
          <select id="register-role" className="input-field" value={role} onChange={(event) => setRole(event.target.value)}>
            <option value="FARMER">Farmer</option>
            <option value="OWNER">Rental owner</option>
          </select>
        </div>
        <div>
          <label htmlFor="register-password" className="mb-1.5 block text-xs font-semibold text-[#17221A]">Password</label>
          <input id="register-password" className="input-field" type="password" autoComplete="new-password" required minLength={8} maxLength={72} value={password} onChange={(event) => setPassword(event.target.value)} />
          <p className="mt-1 text-xs text-[#647067]">Use at least 8 characters.</p>
        </div>
        <button type="submit" disabled={loading} className="btn-primary w-full">{loading ? 'Creating account…' : 'Create account'}</button>
      </form>
      <p className="mt-5 text-center text-sm text-[#647067]">
        Already registered? <Link to="/login" className="font-semibold text-[#287A3D] hover:underline">Sign in</Link>
      </p>
    </AuthFrame>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState(null);

  const submit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const response = await api.post('/auth/forgot-password', { email });
      setSent(true);
      toast.success(response.data.message);
    } catch (requestError) {
      setError(errorDetails(requestError, 'Unable to process the request. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthFrame title="Reset your password">
      {sent ? (
        <div role="status" className="space-y-4 text-center text-sm text-[#647067]">
          <p>If an account exists for that email, password reset instructions have been sent.</p>
          <Link to="/login" className="inline-block font-semibold text-[#287A3D] hover:underline">Return to sign in</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {error && <FormError {...error} />}
          <p className="text-sm text-[#647067]">Enter your email and we’ll send password reset instructions if an account exists.</p>
          <div>
            <label htmlFor="forgot-email" className="mb-1.5 block text-xs font-semibold text-[#17221A]">Email address</label>
            <input id="forgot-email" className="input-field" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
          </div>
          <button type="submit" disabled={loading} className="btn-primary w-full">{loading ? 'Sending…' : 'Send reset link'}</button>
          <p className="text-center text-sm"><Link to="/login" className="font-semibold text-[#287A3D] hover:underline">Back to sign in</Link></p>
        </form>
      )}
    </AuthFrame>
  );
}

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') || '';
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const submit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const response = await api.post('/auth/reset-password', { token, password });
      toast.success(response.data.message);
      navigate('/login', { replace: true });
    } catch (requestError) {
      setError(errorDetails(requestError, 'Unable to reset your password. Request a new link and try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthFrame title="Choose a new password">
      {!token ? (
        <div className="space-y-4 text-sm text-[#647067]">
          <p role="alert">This reset link is incomplete. Request a new one to continue.</p>
          <Link to="/forgot-password" className="font-semibold text-[#287A3D] hover:underline">Request a reset link</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {error && <FormError {...error} />}
          <div>
            <label htmlFor="reset-password" className="mb-1.5 block text-xs font-semibold text-[#17221A]">New password</label>
            <input id="reset-password" className="input-field" type="password" autoComplete="new-password" required minLength={8} maxLength={72} value={password} onChange={(event) => setPassword(event.target.value)} />
            <p className="mt-1 text-xs text-[#647067]">Use at least 8 characters.</p>
          </div>
          <button type="submit" disabled={loading} className="btn-primary w-full">{loading ? 'Updating…' : 'Reset password'}</button>
        </form>
      )}
    </AuthFrame>
  );
}
