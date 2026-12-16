export default function Pagination({ page, total, limite, onChange, nom = 'tickets' }) {
  const pages = Math.max(1, Math.ceil(total / limite));
  return (
    <div className="pagination">
      <button className="bouton-petit" disabled={page <= 1} onClick={() => onChange(page - 1)}>Précédent</button>
      <span>Page {page} sur {pages} ({total} {nom})</span>
      <button className="bouton-petit" disabled={page >= pages} onClick={() => onChange(page + 1)}>Suivant</button>
    </div>
  );
}