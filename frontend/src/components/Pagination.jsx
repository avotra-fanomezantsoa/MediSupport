export default function Pagination({ page, total, limite, onChange }) {
  const pages = Math.max(1, Math.ceil(total / limite));
  return (
    <div className="pagination">
      <button className="bouton-petit" disabled={page <= 1} onClick={() => onChange(page - 1)}>Précédent</button>
      <span>Page {page} sur {pages} ({total} tickets)</span>
      <button className="bouton-petit" disabled={page >= pages} onClick={() => onChange(page + 1)}>Suivant</button>
    </div>
  );
}