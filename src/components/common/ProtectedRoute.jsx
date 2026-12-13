import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function ProtectedRoute({ allowedRoles, children }) {
  const { currentUser } = useAuth();
  const location = useLocation();

  if (!currentUser?.type) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(currentUser.type)) {
    const target = currentUser.type === 'shopkeeper' ? '/shopkeeper' : '/farmer';
    return <Navigate to={target} replace />;
  }

  return children;
}

