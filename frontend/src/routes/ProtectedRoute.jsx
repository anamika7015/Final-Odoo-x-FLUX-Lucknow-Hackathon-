import { Navigate, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { LoadingSkeleton } from '@/components/shared/Feedback';

export function ProtectedRoute({ children, allowedRoles }) {
  const { user, initialized, bootstrapError } = useSelector((state) => state.auth);
  const location = useLocation();

  if (bootstrapError) {
    return (
      <div className="mx-auto max-w-lg p-8 text-center" role="alert">
        <p className="font-semibold text-[#17221A]">We couldn’t verify your session.</p>
        <p className="mt-2 text-sm text-[#647067]">Check your connection and retry. You will not be signed out because the server could not be reached.</p>
        <button type="button" className="btn-primary mt-4" onClick={() => window.location.reload()}>Retry</button>
      </div>
    );
  }

  if (!initialized) {
    return (
      <div className="mx-auto max-w-3xl p-8">
        <LoadingSkeleton rows={4} />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }

  return children;
}
