import { CATEGORIES, LANGUAGES, countWords } from "../utils/notesHelpers.js";

export default function RecorderCard({
  lang, onLangChange, category, onCategoryChange,
  title, onTitleChange, tags, onTagsChange,
  text, onTextChange, textareaRef,
  isEditing, onCancelEdit, onClear, onSave, onKeyDown,
  micSupported, isListening, interimText, notice, onToggleMic,
}) {
  const words = countWords(text);

  return (
    <section className="card">
      {notice && <div className="notice" role="alert">{notice}</div>}

      <div className="recorder-top">
        <div className="controls">
          <label className="select-group">
            <span>Language</span>
            <select value={lang} onChange={(e) => onLangChange(e.target.value)}>
              {LANGUAGES.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
            </select>
          </label>
          <label className="select-group">
            <span>Category</span>
            <select value={category} onChange={(e) => onCategoryChange(e.target.value)}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
        </div>
        <span className={`status-pill${isListening ? " listening" : ""}`}>
          <span className="dot" /> {isListening ? "Listening..." : "Ready"}
        </span>
      </div>

      <div className="mic-row">
        <button type="button" className={`mic-btn${isListening ? " recording" : ""}`} disabled={!micSupported} onClick={onToggleMic}>
          {!micSupported ? "Mic Not Supported" : isListening ? "Stop Recording" : "Start Recording"}
        </button>
      </div>

      {isEditing && (
        <div className="edit-banner">
          <span>Editing an existing note</span>
          <button type="button" onClick={onCancelEdit}>Cancel</button>
        </div>
      )}

      <div className="meta-inputs">
        <input className="input" placeholder="Title (optional) — e.g., Shop supplies" maxLength={120} value={title} onChange={(e) => onTitleChange(e.target.value)} onKeyDown={onKeyDown} />
        <input className="input" placeholder="Tags (comma-separated) — e.g., urgent, order" maxLength={120} value={tags} onChange={(e) => onTagsChange(e.target.value)} onKeyDown={onKeyDown} />
      </div>

      <textarea ref={textareaRef} className="textarea" placeholder="Click the mic to speak or type directly..." value={text} onChange={(e) => onTextChange(e.target.value)} onKeyDown={onKeyDown} />
      <div className="interim" aria-live="polite">{interimText ? `Listening: ${interimText}...` : ""}</div>

      <div className="editor-footer">
        <span className="muted">{words} {words === 1 ? "word" : "words"} • {text.length} chars</span>
        <div className="btn-row">
          <button type="button" className="btn" onClick={onClear}>Clear</button>
          <button type="button" className="btn btn-primary" onClick={onSave}>{isEditing ? "Update Note" : "Save Note"}</button>
        </div>
      </div>
    </section>
  );
}
