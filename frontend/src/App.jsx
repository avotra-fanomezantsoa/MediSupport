import { Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login.jsx';
import Layout from './components/Layout.jsx';
import RouteProtegee from './components/RouteProtegee.jsx';
import PageAVenir from './pages/PageAVenir.jsx';
import { MENUS, accueilDuRole } from './menus.js';
import { useAuth } from './context/AuthContext.jsx';
import Utilisateurs from './pages/responsable/Utilisateurs.jsx';
import Accueil from './pages/employe/Accueil.jsx';
import MesTickets from './pages/employe/MesTickets.jsx';
import NouveauTicket from './pages/employe/NouveauTicket.jsx';
import DetailTicket from './pages/employe/DetailTicket.jsx';
import AccueilTech from './pages/technicien/Accueil.jsx';
import MesTicketsTech from './pages/technicien/MesTickets.jsx';
import TraiterTicket from './pages/technicien/TraiterTicket.jsx';
import TicketsResp from './pages/responsable/Tickets.jsx';
import GererTicket from './pages/responsable/GererTicket.jsx';
import Stock from './pages/responsable/Stock.jsx';
import StockTech from './pages/technicien/Stock.jsx';
import TableauDeBord from './pages/responsable/TableauDeBord.jsx'; 

function Racine() {
  const { utilisateur } = useAuth();
  return <Navigate to={utilisateur ? accueilDuRole(utilisateur.role) : '/login'} replace />;
}

// Les pages déjà construites. Toutes les autres affichent « à venir ».
const PAGES = {
  '/responsable/utilisateurs': <Utilisateurs />,
  '/employe': <Accueil />,
  '/employe/mes-tickets': <MesTickets />,
  '/employe/nouveau-ticket': <NouveauTicket />,
  '/employe/tickets/:id': <DetailTicket />,
  '/technicien': <AccueilTech />,
  '/technicien/tickets': <MesTicketsTech />,
  '/technicien/tickets/:id': <TraiterTicket />,
  '/responsable/tickets': <TicketsResp />,
  '/responsable/tickets/:id': <GererTicket />,
  '/responsable/stock': <Stock />,
  '/technicien/stock': <StockTech />,
  '/responsable': <TableauDeBord />,
};

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<Racine />} />
      {Object.entries(MENUS).map(([role, items]) => (
        <Route key={role} element={<RouteProtegee roles={[role]} />}>
          <Route element={<Layout />}>
            {items.map((item) => (
              <Route key={item.chemin} path={item.chemin} element={PAGES[item.chemin] ?? <PageAVenir titre={item.titre} />} />
            ))}
          </Route>
        </Route>
      ))}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}