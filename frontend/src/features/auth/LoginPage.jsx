import { useEffect, useRef, useState } from 'react';
import { useNavigate, useLocation, useSearchParams, Link } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { toast } from 'sonner';
import { ArrowLeft, ShieldCheck, Tractor, User } from 'lucide-react';
import { BrandLogo } from '@/components/shared/BrandLogo';
import { api } from '@/services/api';
import { setCredentials } from '@/app/store';
import { getDashboardPath, GOOGLE_CLIENT_ID } from '@/lib/utils';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const dispatch = useDispatch();
  const googleBtnRef = useRef(null);

  const initialRole = searchParams.get('role') === 'OWNER' ? 'OWNER' : 'FARMER';
  const [selectedRole, setSelectedRole] = useState(initialRole);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const redirectTo = location.state?.from;

  const handleAuthSuccess = ({ user, accessToken }) => {
    dispatch(setCredentials({ user, accessToken }));
    toast.success(`Welcome, ${user.name}!`);
    if (redirectTo) {
      navigate(redirectTo, { replace: true });
    } else if (!user.profileCompleted && user.role === 'FARMER') {
      navigate('/farmer/profile', { replace: true });
    } else if (!user.profileCompleted && user.role === 'OWNER') {
      navigate('/owner/business-profile', { replace: true });
    } else {
      navigate(getDashboardPath(user.role), { replace: true });
    }
  };

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || !window.google?.accounts?.id || !googleBtnRef.current) return;
    window.google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: async (response) => {
        try {
          setLoading(true);
          const res = await api.post('/auth/google', {
            idToken: response.credential,
            selectedRole,
          });
          handleAuthSuccess(res.data.data);
        } catch (err) {
          toast.error(err.response?.data?.message || 'Google sign-in failed');
        } finally {
          setLoading(false);
        }
      },
    });
    window.google.accounts.id.renderButton(googleBtnRef.current, {
      theme: 'outline',
      size: 'large',
      width: 340,
      text: 'continue_with',
    });
  }, [selectedRole]);

  const handleLocalLogin = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      const res = await api.post('/auth/login', { email, password });
      handleAuthSuccess(res.data.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Invalid credentials');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-[#F8FAF6] flex items-center justify-center p-4">
      <Link to="/" className="absolute left-4 top-4 inline-flex items-center gap-2 rounded-lg border border-[#D8E2D5] bg-white/80 px-3 py-2 text-sm font-semibold text-[#287A3D] transition hover:bg-[#EAF5E8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#287A3D] sm:left-6 sm:top-6">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to Home
      </Link>
      <div className="w-full max-w-md card p-7 sm:p-8 bg-white">
        <div className="flex flex-col items-center text-center mb-6">
          <Link to="/">
            <BrandLogo />
          </Link>
          <h1 className="mt-4 text-xl font-bold text-[#17221A]">Sign in to Dharti Agri Rental</h1>
          <p className="mt-1 text-sm text-[#647067]">Farm Smarter, Rent Better.</p>
        </div>

        <div className="mb-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#647067] mb-2">
            I am continuing as
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setSelectedRole('FARMER')}
              className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-semibold transition ${
                selectedRole === 'FARMER'
                  ? 'border-[#287A3D] bg-[#EAF5E8] text-[#287A3D]'
                  : 'border-[#E3E9E1] bg-white text-[#647067] hover:bg-[#F8FAF6]'
              }`}
            >
              <User className="h-4 w-4" /> Farmer
            </button>
            <button
              type="button"
              onClick={() => setSelectedRole('OWNER')}
              className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-semibold transition ${
                selectedRole === 'OWNER'
                  ? 'border-[#287A3D] bg-[#EAF5E8] text-[#287A3D]'
                  : 'border-[#E3E9E1] bg-white text-[#647067] hover:bg-[#F8FAF6]'
              }`}
            >
              <Tractor className="h-4 w-4" /> Rental Owner
            </button>
          </div>
        </div>

        {GOOGLE_CLIENT_ID ? (
          <div className="mb-5 flex justify-center">
            <div ref={googleBtnRef} />
          </div>
        ) : (
          <div className="mb-5 rounded-lg border border-[#E3E9E1] bg-[#F8FAF6] p-3 text-xs text-[#647067] text-center">
            Set <code className="font-mono text-[#17221A]">VITE_GOOGLE_CLIENT_ID</code> to enable live Google Sign-In button. Use your provisioned credentials below.
          </div>
        )}

        <div className="relative my-5">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-[#E3E9E1]" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-white px-2 text-[#647067]">Or sign in with email</span>
          </div>
        </div>

        <form onSubmit={handleLocalLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#17221A] mb-1.5">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#17221A] mb-1.5">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="input-field"
            />
          </div>
          <div className="flex justify-end">
            <Link to="/forgot-password" className="text-xs font-semibold text-[#287A3D] hover:underline">
              Forgot password?
            </Link>
          </div>
          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-[#647067]">
          New to Dharti?{' '}
          <Link to={`/register?role=${selectedRole}`} className="font-semibold text-[#287A3D] hover:underline">
            Create an account
          </Link>
        </p>

        <div className="mt-5 flex items-center justify-center gap-1.5 text-xs text-[#647067]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#287A3D]" />
          Protected by JWT & role-based access control
        </div>
      </div>
    </div>
  );
}
