import { useEffect, useState } from "react";
import { formatCurrency, formatDateShort } from "../utils/notesHelpers.js";
import { computeAccountSummary, getCurrentMonthKey, getMonthLabel } from "../utils/ledgerHelpers.js";

export default function DashboardPage({
  user,
  ledger,
  onNavigate,
  onOpenAccount,
  onOpenBill,
  onCreateAccount,
}) {
  const isCustomer = user.role === "customer";
  const currentMonth = getCurrentMonthKey();

  const [showNewAccount, setShowNewAccount] = useState(false);
  const [accName, setAccName] = useState("");
  const [accPhone, setAccPhone] = useState("");
  const [accNote, setAccNote] = useState("");
  const [formError, setFormError] = useState("");

  useEffect(() => {
    if (!showNewAccount) return;
    const onKey = (e) => {
      if (e.key === "Escape") {
        setShowNewAccount(false);
        setFormError("");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showNewAccount]);

  const openNewAccountModal = () => {
    setFormError("");
    setAccName("");
    setAccPhone("");
    setAccNote("");
    setShowNewAccount(true);
  };

  const closeNewAccountModal = () => {
    setShowNewAccount(false);
    setFormError("");
  };

  const handleSubmitNewAccount = (e) => {
    e.preventDefault();
    setFormError("");
    const trimmed = accName.trim();
    if (trimmed.length < 2) {
      setFormError("Account name kam se kam 2 letters ka hona chahiye (jaise Ashok).");
      return;
    }
    const exists = ledger.accounts.some(
      (a) => a.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) {
      setFormError("Is naam ka account pehle se bana hua hai.");
      return;
    }
    if (typeof onCreateAccount !== "function") {
      setFormError("App.jsx mein onCreateAccount prop add karna baaki hai.");
      return;
    }
    const ok = onCreateAccount({
      name: trimmed,
      phone: accPhone.trim(),
      note: accNote.trim(),
    });
    if (ok !== false) {
      setAccName("");
      setAccPhone("");
      setAccNote("");
      setShowNewAccount(false);
    }
  };

  const summaryAll = computeAccountSummary(ledger.entries, currentMonth);
  const accountRows = ledger.accounts
    .map((acc) => {
      const accEntries = ledger.entries.filter((e) => e.accountId === acc.id);
      const s = computeAccountSummary(accEntries, currentMonth);
      return { acc, s, count: accEntries.length };
    })
    .sort(
      (a, b) =>
        b.s.allBalance - a.s.allBalance ||
        (b.acc.createdAt || "").localeCompare(a.acc.createdAt || "")
    );

  const recentEntries = [...ledger.entries]
    .sort(
      (a, b) =>
        (b.date || "").localeCompare(a.date || "") ||
        (b.createdAt || "").localeCompare(a.createdAt || "")
    )
    .slice(0, 5);

  const getAccountName = (id) =>
    ledger.accounts.find((a) => a.id === id)?.name || "Unknown";

  return (
    <div className="page-stack">
      <section className="card hero-card">
        <div>
          <span className="badge">
            {isCustomer ? "Customer Dashboard" : "Shopkeeper Dashboard"}
          </span>
          <h1 className="hero-title">Welcome, {user.ownerName}</h1>
          <p className="muted">
            {isCustomer
              ? "Naya shop account banayein aur uske andar jaakar voice se entries aur monthly bills banayein."
              : `${user.shopName} • Naya customer account banayein aur uske andar jaakar voice se bill aur hisaab likhein.`}
          </p>
        </div>
        <div className="btn-row">
          <button
            type="button"
            className="btn btn-primary"
            onClick={openNewAccountModal}
          >
            {isCustomer ? "+ New Shop" : "+ New Account"}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => onNavigate("/accounts")}
          >
            {isCustomer ? "My Shops" : "Customers"}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => onNavigate("/bills")}
          >
            Monthly Bill
          </button>
        </div>
      </section>

      <section className="stats-grid stats-grid-4">
        <div className="stat-card">
          <span className="muted">
            {isCustomer ? "Total Shops" : "Total Customers"}
          </span>
          <strong>{ledger.accounts.length}</strong>
        </div>
        <div className="stat-card">
          <span className="muted">
            {isCustomer ? "Total Pending to Pay" : "Pending to Collect"}
          </span>
          <strong className={summaryAll.allBalance > 0 ? "text-danger" : ""}>
            {formatCurrency(summaryAll.allBalance)}
          </strong>
        </div>
        <div className="stat-card">
          <span className="muted">
            {getMonthLabel(currentMonth)} {isCustomer ? "Purchases" : "Credit"}
          </span>
          <strong>{formatCurrency(summaryAll.monthCredit)}</strong>
        </div>
        <div className="stat-card">
          <span className="muted">
            {getMonthLabel(currentMonth)} {isCustomer ? "Paid" : "Collected"}
          </span>
          <strong className="text-paid">
            {formatCurrency(summaryAll.monthPaid)}
          </strong>
        </div>
      </section>

      <section className="card">
        <div className="notes-header">
          <div className="notes-title">
            <h2>{isCustomer ? "Shop Balances" : "Customer Balances"}</h2>
            <span className="badge">{accountRows.length}</span>
          </div>
          <div className="btn-row">
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={openNewAccountModal}
            >
              {isCustomer ? "+ New Shop" : "+ New Account"}
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onNavigate("/accounts")}
            >
              Manage All
            </button>
          </div>
        </div>

        {accountRows.length === 0 ? (
          <div className="empty">
            Abhi koi {isCustomer ? "shop" : "customer"} account nahi hai. Upar{" "}
            <strong>{isCustomer ? "+ New Shop" : "+ New Account"}</strong> par
            click karke naya account banayein (jaise <em>Ashok</em>), phir uske
            andar jaakar voice se bill aur hisaab banayein.
          </div>
        ) : (
          <div className="ledger-table-wrap">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>{isCustomer ? "Shop" : "Customer"}</th>
                  <th className="num">Entries</th>
                  <th className="num">This Month</th>
                  <th className="num">Net Balance</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {accountRows.map(({ acc, s, count }) => (
                  <tr key={acc.id}>
                    <td>
                      <button
                        type="button"
                        className="link-btn"
                        style={{ fontWeight: 700, textAlign: "left" }}
                        onClick={() => onOpenAccount(acc.id)}
                      >
                        {acc.name}
                      </button>
                      {acc.phone && (
                        <div className="muted small-text">{acc.phone}</div>
                      )}
                    </td>
                    <td className="num">{count}</td>
                    <td className="num">{formatCurrency(s.monthCredit)}</td>
                    <td
                      className={`num strong-cell ${
                        s.allBalance > 0 ? "text-danger" : "text-paid"
                      }`}
                    >
                      {formatCurrency(s.allBalance)}
                    </td>
                    <td>
                      <div className="btn-row">
                        <button
                          type="button"
                          className="btn btn-xs"
                          onClick={() => onOpenAccount(acc.id)}
                        >
                          Open (Voice)
                        </button>
                        <button
                          type="button"
                          className="btn btn-xs btn-primary"
                          onClick={() => onOpenBill(acc.id, currentMonth)}
                        >
                          Bill
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card">
        <div className="notes-header">
          <div className="notes-title">
            <h2>Recent Ledger Entries</h2>
            <span className="badge">{recentEntries.length}</span>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() =>
              ledger.accounts.length === 0
                ? openNewAccountModal()
                : onNavigate("/voice")
            }
          >
            + Add Entry
          </button>
        </div>

        {recentEntries.length === 0 ? (
          <div className="empty">No entries recorded yet.</div>
        ) : (
          <div className="ledger-table-wrap">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>{isCustomer ? "Shop" : "Customer"}</th>
                  <th>Item</th>
                  <th>Qty</th>
                  <th>Type</th>
                  <th className="num">Amount</th>
                </tr>
              </thead>
              <tbody>
                {recentEntries.map((e) => (
                  <tr key={e.id}>
                    <td>{formatDateShort(e.date)}</td>
                    <td>
                      <button
                        type="button"
                        className="link-btn"
                        onClick={() => onOpenAccount(e.accountId)}
                      >
                        {getAccountName(e.accountId)}
                      </button>
                    </td>
                    <td>{e.item}</td>
                    <td>{e.qty || "-"}</td>
                    <td>
                      <span
                        className={`badge ${
                          e.type === "payment" ? "badge-paid" : "badge-debit"
                        }`}
                      >
                        {e.type === "payment" ? "Paid" : "Credit"}
                      </span>
                    </td>
                    <td
                      className={`num strong-cell ${
                        e.type === "payment" ? "text-paid" : "text-danger"
                      }`}
                    >
                      {formatCurrency(e.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {showNewAccount && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeNewAccountModal();
          }}
        >
          <div className="modal-card">
            <h3>{isCustomer ? "Create New Shop" : "Create New Account"}</h3>
            <p className="muted small-text">
              
            </p>

            {formError && (
              <div className="notice" role="alert" style={{ marginTop: 12 }}>
                {formError}
              </div>
            )}

            <form
              onSubmit={handleSubmitNewAccount}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 12,
                marginTop: 14,
              }}
            >
              <label className="field">
                <span>{isCustomer ? "Shop Name *" : "Customer Name *"}</span>
                <input
                  className="input"
                  placeholder={isCustomer ? "e.g., Sharma Store" : "e.g., Ashok"}
                  value={accName}
                  onChange={(e) => setAccName(e.target.value)}
                  maxLength={60}
                  autoFocus
                  required
                />
              </label>

              <label className="field">
                <span>Mobile Number (Optional)</span>
                <input
                  className="input"
                  type="tel"
                  inputMode="tel"
                  placeholder="e.g., 9876543210"
                  value={accPhone}
                  onChange={(e) => setAccPhone(e.target.value)}
                  maxLength={20}
                />
              </label>

              <label className="field">
                <span>Note / Address (Optional)</span>
                <input
                  className="input"
                  placeholder="e.g., Village / Colony"
                  value={accNote}
                  onChange={(e) => setAccNote(e.target.value)}
                  maxLength={80}
                />
              </label>

              <div
                className="btn-row"
                style={{ justifyContent: "flex-end", marginTop: 4 }}
              >
                <button
                  type="button"
                  className="btn"
                  onClick={closeNewAccountModal}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Create Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}