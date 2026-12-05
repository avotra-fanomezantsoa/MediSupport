import { useEffect, useState } from 'react';
import api from '../api/client.js';
import { formaterDate } from '../lib/format.js';

export default function HistoriqueTicket({ ticket }) {
  const [lignes, setLignes] = useState([]);

  // Se recharge dès que quelque chose change dans le ticket (statut, technicien, urgence...)
  useEffect(() => {
    api.get(`/tickets/${ticket.id}/historique`).then((r) => setLignes(r.data)).catch(() => {});
  }, [ticket.id, ticket.statut, ticket.technicien_id, ticket.urgence, ticket.categorie_id]);

  return (
    <div className="carte">
      <h2>Historique</h2>
      <ul className="chronologie">
        {lignes.map((l) => (
          <li key={l.id}>
            <span className="discret">{formaterDate(l.date)}</span>
            <span>
              <strong>{l.action}</strong>
              {l.nouvelle_valeur && ` : ${l.ancienne_valeur ? `${l.ancienne_valeur} → ` : ''}${l.nouvelle_valeur}`}
              {l.auteur && <span className="discret"> · {l.auteur}</span>}
            </span>
          </li>
        ))}
        {lignes.length === 0 && <li className="discret">Aucun historique</li>}
      </ul>
    </div>
  );
}