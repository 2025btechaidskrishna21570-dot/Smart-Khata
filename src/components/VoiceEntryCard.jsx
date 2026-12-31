import { useEffect, useState } from "react";
import { LANGUAGES } from "../utils/notesHelpers.js";
import { parseVoiceLedgerEntry } from "../utils/voiceLedgerParser.js";
import { todayIsoDate } from "../utils/ledgerHelpers.js";

const SHOP_EXAMPLES = [
  "Ramesh ke 10 kilo aate ke 100 rupaye hue",
  "रमेश के 10 किलो आटे के ₹100 हुए हैं",
  "Suresh ne 500 rupaye jama kiye",
  "Mohan 2 litre milk 120",
];

const CUSTOMER_EXAMPLES = [
  "Sharma Store 10 kg atta 100",
  "शर्मा स्टोर से 2 किलो चीनी ₹90",
  "Paid 500 to Sharma Store",
];

export default function VoiceEntryCard({
  role,
  accounts,
  lockedAccountId = "",
  lang,
  onLangChange,
  speech,
  transcript,
  onTranscriptChange,
  onCommitEntry,
  compact = false,
}) {
  const isCustomer = role === "customer";
  const accountLabel = isCustomer ? "Shop Account" : "Customer Account";
  const examples = isCustomer ? CUSTOMER_EXAMPLES : SHOP_EXAMPLES;

  const [selectedAccountId, setSelectedAccountId] = useState(lockedAccountId || "");
  const [newAccountName, setNewAccountName] = useState("");
  const [item, setItem] = useState("");
  const [qty, setQty] = useState("");
  const [amount, setAmount] = useState("");
  const [type, setType] = useState("debit");
  const [date, setDate] = useState(todayIsoDate());
  const [parsedFlag, setParsedFlag] = useState(false);

  useEffect(() => {
    if (lockedAccountId) setSelectedAccountId(lockedAccountId);
  }, [lockedAccountId]);

  // Automatically parse whenever the transcript changes
  useEffect(() => {
    const clean = String(transcript || "").trim();
    if (!clean) {
      setParsedFlag(false);
      return;
    }
    const parsed = parseVoiceLedgerEntry(clean, accounts, { lockedAccountId, role });
    if (parsed.matchedAccountId) {
      setSelectedAccountId(parsed.matchedAccountId);
      setNewAccountName("");
    } else if (!lockedAccountId && parsed.accountName) {
      setSelectedAccountId("__new__");
      setNewAccountName(parsed.accountName);
    }
    setItem(parsed.item);
    setQty(parsed.qty);
    setAmount(parsed.amount);
    setType(parsed.type);
    setDate(parsed.date || todayIsoDate());
    setParsedFlag(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transcript, lockedAccountId, role]);

  const clearAll = () => {
    onTranscriptChange("");
    setNewAccountName("");
    setItem("");
    setQty("");
    setAmount("");
    setType("debit");
    setDate(todayIsoDate());
    setParsedFlag(false);
    if (!lockedAccountId) setSelectedAccountId("");
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      return;
    }
    const targetAccId = lockedAccountId || selectedAccountId;
    const isCreating = targetAccId === "__new__" || (!targetAccId && newAccountName.trim().length >= 2);
    if (!lockedAccountId && !targetAccId && !isCreating) {
      return;
    }

    const ok = onCommitEntry({
      accountId: isCreating ? "" : targetAccId,
      newAccountName: isCreating ? newAccountName.trim() : "",
      item: item.trim() || (type === "payment" ? (isCustomer ? "Payment Paid" : "Payment Received") : "Purchase Item"),
      qty: qty.trim() || (type === "payment" ? "-" : "1 pcs"),
      amount: numericAmount,
      type,
      date: date || todayIsoDate(),
      rawText: transcript.trim(),
    });
    if (ok) {
      if (speech.isListening) speech.stop();
      clearAll();
    }
  };

  const canSubmit =
    Number(amount) > 0 &&
    (Boolean(lockedAccountId) ||
      (selectedAccountId && selectedAccountId !== "__new__") ||
      newAccountName.trim().length >= 2);

  return (
    <section className={`card voice-ledger-card${compact ? " compact" : ""}`}>
      {speech.error && <div className="notice" role="alert">{speech.error}</div>}

      <div className="recorder-top">
        <div className="controls">
          <label className="select-group">
            <span>Voice Language</span>
            <select value={lang} onChange={(e) => onLangChange(e.target.value)}>
              {LANGUAGES.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
            </select>
          </label>
        </div>
        <span className={`status-pill${speech.isListening ? " listening" : ""}`}>
          <span className="dot" /> {speech.isListening ? "Listening..." : "Ready"}
        </span>
      </div>

      <div className="voice-input-bar">
        <button
          type="button"
          className={`mic-btn${speech.isListening ? " recording" : ""}`}
          disabled={!speech.supported}
          onClick={speech.toggle}
        >
          {!speech.supported ? "Mic Unsupported" : speech.isListening ? "Stop Mic" : "Speak Entry"}
        </button>

        <input
          className="input voice-text-box"
          placeholder={
            lockedAccountId
              ? "Say or type: e.g., 10 kg flour 100 or paid 500"
              : isCustomer
              ? "Say or type: e.g., Sharma Store 10 kg atta 100"
              : "Say or type: e.g., Ramesh ke 10 kilo aate ke 100 rupaye hue"
          }
          value={transcript}
          onChange={(e) => onTranscriptChange(e.target.value)}
        />
      </div>

      {speech.interimText && (
        <div className="interim" aria-live="polite">Hearing: {speech.interimText}...</div>
      )}

      {!compact && (
        <div className="example-row">
          <span className="muted">Try sample:</span>
          {examples.map((ex) => (
            <button
              key={ex}
              type="button"
              className="chip"
              onClick={() => onTranscriptChange(ex)}
            >
              {ex}
            </button>
          ))}
        </div>
      )}

      <form className="parsed-grid" onSubmit={handleSubmit}>
        <div className="parsed-header">
          <strong>{parsedFlag ? "Detected Table Row (Verify & Save)" : "Quick Add Row"}</strong>
          <span className={`badge ${type === "payment" ? "badge-paid" : "badge-debit"}`}>
            {type === "payment"
              ? (isCustomer ? "Payment Paid" : "Payment Received")
              : (isCustomer ? "Purchase (Due)" : "Credit / Udhaar")}
          </span>
        </div>

        <div className="parsed-fields">
          {!lockedAccountId && (
            <label className="field">
              <span>{accountLabel}</span>
              <select
                className="input"
                value={selectedAccountId}
                onChange={(e) => setSelectedAccountId(e.target.value)}
                required
              >
                <option value="">-- Select {isCustomer ? "Shop" : "Customer"} --</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
                <option value="__new__">+ Create New Account...</option>
              </select>
            </label>
          )}

          {!lockedAccountId && selectedAccountId === "__new__" && (
            <label className="field">
              <span>New {isCustomer ? "Shop" : "Customer"} Name</span>
              <input
                className="input"
                placeholder="e.g., Ramesh"
                value={newAccountName}
                onChange={(e) => setNewAccountName(e.target.value)}
                required
              />
            </label>
          )}

          <label className="field">
            <span>Entry Type</span>
            <select className="input" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="debit">{isCustomer ? "Purchase / Credit (Due)" : "Credit / Udhaar (Give)"}</option>
              <option value="payment">{isCustomer ? "Payment Paid" : "Payment Received"}</option>
            </select>
          </label>

          <label className="field">
            <span>Item / Description</span>
            <input
              className="input"
              placeholder="e.g., Flour (Atta)"
              value={item}
              onChange={(e) => setItem(e.target.value)}
              required
            />
          </label>

          <label className="field">
            <span>Quantity</span>
            <input
              className="input"
              placeholder="e.g., 10 kg"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
            />
          </label>

          <label className="field">
            <span>Amount (₹)</span>
            <input
              className="input"
              type="number"
              min="0.01"
              step="0.01"
              placeholder="100"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </label>

          <label className="field">
            <span>Date</span>
            <input
              className="input"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </label>
        </div>

        {!lockedAccountId && selectedAccountId === "__new__" && newAccountName.trim() && (
          <div className="info-banner">
            A new {isCustomer ? "shop" : "customer"} account named <strong>{newAccountName.trim()}</strong> will be created automatically when you save this row.
          </div>
        )}

        <div className="btn-row" style={{ justifyContent: "flex-end" }}>
          <button type="button" className="btn" onClick={clearAll}>Clear</button>
          <button type="submit" className="btn btn-primary" disabled={!canSubmit}>
            Save to Table
          </button>
        </div>
      </form>
    </section>
  );
}
