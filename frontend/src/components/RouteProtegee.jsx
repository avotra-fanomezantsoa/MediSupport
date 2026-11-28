import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { accueilDuRole } from '../menus.js';

export default function RouteProtegee({ roles }) {
  const { utilisateur } = useAuth();
  if (!utilisateur) return <Navigate to="/login" replace />;
  if (!roles.includes(utilisateur.role)) {
    return <Navigate to={accueilDuRole(utilisateur.role)} replace />;
  }
  return <Outlet />;
}