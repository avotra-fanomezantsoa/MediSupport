import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { MENUS } from '../menus.js';

const LIBELLES = { 'employé': 'Employé', technicien: 'Technicien', responsable: 'Responsable' };

export default function Layout() {
  const { utilisateur, deconnecter } = useAuth();
  const navigate = useNavigate();
  const menu = MENUS[utilisateur.role].filter((item) => !item.masque);

  function sortir() {
    deconnecter();
    navigate('/login', { replace: true });
  }

  return (
    <div className="app">
      <header className="entete">
        <strong className="logo">MediSupport</strong>
        <span className="utilisateur">
          {utilisateur.nom} · {LIBELLES[utilisateur.role]}
        </span>
        <button className="bouton-secondaire" onClick={sortir}>
          Se déconnecter
        </button>
      </header>
      <div className="corps">
        <nav className="menu">
          {menu.map((item) => (
            <NavLink
              key={item.chemin}
              to={item.chemin}
              end
              className={({ isActive }) => (isActive ? 'actif' : '')}
            >
              {item.titre}
            </NavLink>
          ))}
        </nav>
        <main className="contenu">
          <Outlet />
        </main>
      </div>
    </div>
  );
}