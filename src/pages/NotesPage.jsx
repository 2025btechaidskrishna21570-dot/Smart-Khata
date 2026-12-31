import RecorderCard from "../components/RecorderCard.jsx";
import NoteList from "../components/NoteList.jsx";

export default function NotesPage({ recorderProps, noteListProps }) {
  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <h1>Quick Voice Notes</h1>
          <p className="muted">Store general reminders, stock lists, or misc notes separately from customer ledgers</p>
        </div>
      </div>

      <RecorderCard {...recorderProps} />
      <NoteList {...noteListProps} />
    </div>
  );
}
