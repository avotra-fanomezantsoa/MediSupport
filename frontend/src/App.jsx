import { Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login.jsx';
import Layout from './components/Layout.jsx';
import RouteProtegee from './components/RouteProtegee.jsx';
import PageAVenir from './pages/PageAVenir.jsx';
import { MENUS, accueilDuRole } from './menus.js';
import { useAuth } from './context/AuthContext.jsx';

function Racine() {
  const { utilisateur } = useAuth();
  return <Navigate to={utilisateur ? accueilDuRole(utilisateur.role) : '/login'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<Racine />} />
      {Object.entries(MENUS).map(([role, items]) => (
        <Route key={role} element={<RouteProtegee roles={[role]} />}>
          <Route element={<Layout />}>
            {items.map((item) => (
              <Route key={item.chemin} path={item.chemin} element={<PageAVenir titre={item.titre} />} />
            ))}
          </Route>
        </Route>
      ))}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}