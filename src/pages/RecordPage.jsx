import RecorderCard from "../components/RecorderCard.jsx";

export default function RecordPage({ onGoNotes, ...recorderProps }) {
  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <h1>Record Voice Note</h1>
          <p className="muted">Click the mic to speak or type directly to save your note</p>
        </div>
        <button type="button" className="btn btn-sm" onClick={onGoNotes}>
          View Saved Notes
        </button>
      </div>

      <RecorderCard {...recorderProps} />

      <p className="tip">
        Save shortcut: <strong>Ctrl + Enter</strong> • Voice typing works best in Chrome and Edge.
      </p>
    </div>
  );
}