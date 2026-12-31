import { FILTER_OPTIONS, formatTime, normalizeCategory } from "../utils/notesHelpers.js";

export default function NoteList({
  totalCount, notes, searchQuery, onSearchChange,
  activeFilter, onFilterChange, onExportTxt, onExportJson,
  onClearAll, onTogglePin, onCopy, onEdit, onDelete,
}) {
  const q = searchQuery.trim();
  const emptyText = q
    ? `No notes found matching "${q}".`
    : activeFilter !== "All"
    ? `No notes in "${activeFilter}" yet.`
    : "No notes saved yet. Record your first voice note above!";

  return (
    <section className="card">
      <div className="notes-header">
        <div className="notes-title">
          <h2>Saved Notes</h2>
          <span className="badge">{totalCount}</span>
        </div>
        <div className="btn-row">
          <button type="button" className="btn btn-sm" onClick={onExportTxt}>Export .txt</button>
          <button type="button" className="btn btn-sm" onClick={onExportJson}>Export .json</button>
          <button type="button" className="btn btn-sm btn-danger-ghost" onClick={onClearAll}>Clear All</button>
        </div>
      </div>

      <input className="input" placeholder="Search by title, note, or tag..." value={searchQuery} onChange={(e) => onSearchChange(e.target.value)} />

      <div className="chips">
        {FILTER_OPTIONS.map((f) => (
          <button key={f} type="button" className={`chip${activeFilter === f ? " active" : ""}`} onClick={() => onFilterChange(f)}>
            {f}
          </button>
        ))}
      </div>

      {notes.length === 0 ? (
        <div className="empty">{emptyText}</div>
      ) : (
        <div className="notes-list">
          {notes.map((n) => (
            <article key={n.id} className={`note-item${n.pinned ? " pinned" : ""}`}>
              <div className="chips-inline">
                {n.pinned && <span className="badge badge-pin">Pinned</span>}
                <span className="badge">{normalizeCategory(n.category)}</span>
              </div>
              {n.title && <h3 className="note-title">{n.title}</h3>}
              <p className="note-text">{n.text}</p>
              {n.tags?.length > 0 && (
                <div className="chips-inline">
                  {n.tags.map((t, i) => <span key={`${t}-${i}`} className="tag">#{t}</span>)}
                </div>
              )}
              <div className="note-footer">
                <span className="muted">{formatTime(n.createdAt)}{n.lang ? ` • ${n.lang}` : ""}{n.updatedAt ? " • Edited" : ""}</span>
                <div className="btn-row">
                  <button type="button" className={`btn btn-xs${n.pinned ? " pin-active" : ""}`} onClick={() => onTogglePin(n.id)}>{n.pinned ? "Unpin" : "Pin"}</button>
                  <button type="button" className="btn btn-xs" onClick={() => onCopy(n)}>Copy</button>
                  <button type="button" className="btn btn-xs" onClick={() => onEdit(n)}>Edit</button>
                  <button type="button" className="btn btn-xs btn-danger-ghost" onClick={() => onDelete(n.id)}>Delete</button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
