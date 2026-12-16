import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import api from '../../api/client.js';

const PERIODES = [['7', '7 jours'], ['30', '30 jours'], ['90', '90 jours'], ['tout', 'Tout']];
const VERT = '#0f6e5a';
const OCRE = '#b8741a';

// 5,3 heures, ou 2,4 jours quand c'est long
function duree(heures) {
  if (heures === null || heures === undefined) return '-';
  return heures >= 48 ? `${(heures / 24).toFixed(1)} j` : `${heures} h`;
}

// Un cadre avec un titre, pour chaque graphique
function Graphique({ titre, children }) {
  return (
    <div className="carte">
      <h2>{titre}</h2>
      <div style={{ width: '100%', height: 260 }}>
        <ResponsiveContainer>{children}</ResponsiveContainer>
      </div>
    </div>
  );
}

export default function TableauDeBord() {
  const [periode, setPeriode] = useState('tout');
  const [d, setD] = useState(null);
  const [erreur, setErreur] = useState('');

  // Recharge les chiffres à l'ouverture et à chaque changement de période
  useEffect(() => {
    api.get('/dashboard', { params: { periode } })
      .then((r) => { setD(r.data); setErreur(''); })
      .catch(() => setErreur('Impossible de charger le tableau de bord'));
  }, [periode]);

  if (!d) return <div><h1>Tableau de bord</h1>{erreur ? <div className="erreur">{erreur}</div> : <p className="discret">Chargement...</p>}</div>;

  const c = d.compteurs;
  const cartes = [
    { titre: 'Tickets ouverts', valeur: c.ouverts, lien: '/responsable/tickets?statut=actifs' },
    { titre: 'En retard', valeur: c.en_retard, lien: '/responsable/tickets?retard=1', alerte: c.en_retard > 0 },
    { titre: 'Résolus (période)', valeur: c.resolus_periode, lien: '/responsable/tickets?statut=résolu' },
    { titre: 'Produits sous le seuil', valeur: c.produits_sous_seuil, lien: '/responsable/stock', alerte: c.produits_sous_seuil > 0 },
    { titre: 'Alertes non traitées', valeur: c.alertes_non_traitees, lien: '/responsable/alertes', alerte: c.alertes_non_traitees > 0 },
  ];

  return (
    <div>
      <div className="entete-page">
        <h1>Tableau de bord</h1>
        <select value={periode} onChange={(e) => setPeriode(e.target.value)} aria-label="Période">
          {PERIODES.map(([valeur, titre]) => <option key={valeur} value={valeur}>{titre}</option>)}
        </select>
      </div>
      {erreur && <div className="erreur">{erreur}</div>}

      <div className="compteurs">
        {cartes.map((x) => (
          <Link key={x.titre} to={x.lien} className={x.alerte ? 'compteur alerte lien-carte' : 'compteur lien-carte'}>
            <span>{x.titre}</span>
            <strong>{x.valeur}</strong>
          </Link>
        ))}
      </div>

      <div className="compteurs">
        <div className="compteur"><span>Temps moyen de résolution</span><strong>{duree(d.indicateurs.heures_moyennes)}</strong></div>
        <div className="compteur"><span>Délai (SLA) respecté</span><strong>{d.indicateurs.taux_sla === null ? '-' : `${d.indicateurs.taux_sla} %`}</strong></div>
        <div className="compteur"><span>Tickets résolus (période)</span><strong>{d.indicateurs.tickets_resolus}</strong></div>
      </div>

      <div className="grille-graphiques">
        <Graphique titre="Tickets par statut">
          <BarChart data={d.par_statut}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="statut" />
            <YAxis allowDecimals={false} />
            <Tooltip />
            <Bar dataKey="nombre" name="Tickets" fill={VERT} />
          </BarChart>
        </Graphique>
        <Graphique titre="Évolution par semaine">
          <LineChart data={d.par_semaine}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="semaine" tickFormatter={(s) => `${s.slice(8)}/${s.slice(5, 7)}`} />
            <YAxis allowDecimals={false} />
            <Tooltip labelFormatter={(s) => `Semaine du ${s.slice(8)}/${s.slice(5, 7)}`} />
            <Legend />
            <Line type="monotone" dataKey="crees" name="Créés" stroke={VERT} strokeWidth={2} dot={false} />
            <Line type="monotone" dataKey="resolus" name="Résolus" stroke={OCRE} strokeWidth={2} dot={false} />
          </LineChart>
        </Graphique>
        <Graphique titre="Tickets par catégorie">
          <BarChart data={d.par_categorie} layout="vertical">
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis type="number" allowDecimals={false} />
            <YAxis type="category" dataKey="categorie" width={140} />
            <Tooltip />
            <Bar dataKey="nombre" name="Tickets" fill={VERT} />
          </BarChart>
        </Graphique>
        <Graphique titre="Tickets par service">
          <BarChart data={d.par_service} layout="vertical">
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis type="number" allowDecimals={false} />
            <YAxis type="category" dataKey="service" width={140} />
            <Tooltip />
            <Bar dataKey="nombre" name="Tickets" fill={OCRE} />
          </BarChart>
        </Graphique>
      </div>

      <h2>Performance des techniciens</h2>
      <div className="defilement">
        <table className="tableau">
          <thead>
            <tr><th>Technicien</th><th>En cours</th><th>Résolus (période)</th><th>Temps moyen</th><th>Délai respecté</th></tr>
          </thead>
          <tbody>
            {d.techniciens.map((t) => (
              <tr key={t.id}>
                <td>{t.nom}</td>
                <td>{t.en_cours}</td>
                <td>{t.resolus}</td>
                <td>{duree(t.heures_moyennes)}</td>
                <td>{t.taux_sla === null ? '-' : `${t.taux_sla} %`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="discret">« Problèmes évités par l'assistant » : disponible quand l'assistant sera construit. Les périodes de 7 et 30 jours se comptent depuis aujourd'hui.</p>
    </div>
  );
}