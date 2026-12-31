import { useMemo, useRef, useState } from "react";
import { formatCurrency } from "../utils/notesHelpers.js";
import { getCurrentMonthKey } from "../utils/ledgerHelpers.js";

function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

export default function AccountsPage({
  role = "shopkeeper",
  ledger,
  onCreateAccount,
  onDeleteAccount,
  onOpenAccount,
  onOpenBill,
  onLinkShopCode,
  onImportStatement,
  onCopyCode,
}) {
  const isCustomer = role === "customer";
  const currentMonth = getCurrentMonthKey();

  const accounts = useMemo(
    () => (Array.isArray(ledger?.accounts) ? ledger.accounts : []),
    [ledger]
  );
  const entries = useMemo(
    () => (Array.isArray(ledger?.entries) ? ledger.entries : []),
    [ledger]
  );

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [shareCodeInput, setShareCodeInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const fileInputRef = useRef(null);

  const accountStatsMap = useMemo(() => {
    const map = {};
    for (const acc of accounts) {
      map[acc.id] = { count: 0, debit: 0, paid: 0, balance: 0 };
    }
    for (const e of entries) {
      const bucket = map[e.accountId];
      if (!bucket) continue;
      bucket.count += 1;
      const amt = Number(e.amount) || 0;
      if (e.type === "payment") bucket.paid += amt;
      else bucket.debit += amt;
    }
    for (const id of Object.keys(map)) {
      const b = map[id];
      b.debit = round2(b.debit);
      b.paid = round2(b.paid);
      b.balance = round2(b.debit - b.paid);
    }
    return map;
  }, [accounts, entries]);

  const totals = useMemo(() => {
    let debit = 0;
    let paid = 0;
    let pendingCount = 0;
    for (const acc of accounts) {
      const s = accountStatsMap[acc.id];
      if (!s) continue;
      debit += s.debit;
      paid += s.paid;
      if (s.balance > 0) pendingCount += 1;
    }
    return {
      debit: round2(debit),
      paid: round2(paid),
      balance: round2(debit - paid),
      pendingCount,
    };
  }, [accounts, accountStatsMap]);

  const visibleAccounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return accounts.filter((acc) => {
      const s = accountStatsMap[acc.id] || { balance: 0 };
      if (filter === "pending" && s.balance <= 0) return false;
      if (filter === "settled" && s.balance > 0) return false;
      if (!q) return true;
      return `${acc.name || ""} ${acc.phone || ""} ${acc.note || ""} ${acc.shareCode || ""} ${acc.linkedShareCode || ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [accounts, accountStatsMap, searchQuery, filter]);

  const handleCreateSubmit = (e) => {
    e.preventDefault();
    if (!onCreateAccount) return;
    const ok = onCreateAccount({
      name: name.trim(),
      phone: phone.trim(),
      note: note.trim(),
    });
    if (ok !== false) {
      setName("");
      setPhone("");
      setNote("");
    }
  };

  const handleLinkSubmit = (e) => {
    e.preventDefault();
    const clean = shareCodeInput.trim().toUpperCase();
    if (!clean || !onLinkShopCode) return;
    const ok = onLinkShopCode(clean);
    if (ok !== false) setShareCodeInput("");
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file || !onImportStatement) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onImportStatement(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  return (
    <div className="page-stack">
      <section className="card hero-card">
        <div>
          <h1 className="hero-title">{isCustomer ? "Shops" : "Accounts"}</h1>
          <span className="badge">
            {accounts.length} {isCustomer ? "Shops" : "Customers"}
          </span>
        </div>

        <div className="btn-row">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            style={{ display: "none" }}
            onChange={handleFileChange}
          />
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => fileInputRef.current?.click()}
          >
            Import JSON
          </button>
        </div>
      </section>

      <section className="stats-grid stats-grid-4">
        <div className="stat-card">
          <span className="muted">{isCustomer ? "Total Shops" : "Total Accounts"}</span>
          <strong>{accounts.length}</strong>
        </div>
        <div className="stat-card">
          <span className="muted">Pending</span>
          <strong>{totals.pendingCount}</strong>
        </div>
        <div className="stat-card">
          <span className="muted">{isCustomer ? "Total Paid" : "Collected"}</span>
          <strong className="text-paid">{formatCurrency(totals.paid)}</strong>
        </div>
        <div className="stat-card">
          <span className="muted">Net Balance</span>
          <strong className={totals.balance > 0 ? "text-danger" : "text-paid"}>
            {formatCurrency(totals.balance)}
          </strong>
        </div>
      </section>

      {isCustomer && (
        <section className="card">
          <h2 style={{ marginBottom: 12 }}>Link Shop Code</h2>
          <form
            onSubmit={handleLinkSubmit}
            style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}
          >
            <input
              className="input"
              style={{ flex: 1, minWidth: 200 }}
              placeholder="Enter Share Code"
              value={shareCodeInput}
              onChange={(e) => setShareCodeInput(e.target.value)}
            />
            <button
              type="submit"
              className="btn btn-primary"
              disabled={!shareCodeInput.trim()}
            >
              Link
            </button>
          </form>
        </section>
      )}

      <section className="card">
        <h2 style={{ marginBottom: 12 }}>
          {isCustomer ? "Add Shop" : "New Account"}
        </h2>
        <form onSubmit={handleCreateSubmit}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
              gap: 10,
            }}
          >
            <label className="field">
              <span>Name *</span>
              <input
                className="input"
                placeholder={isCustomer ? "Shop name" : "Customer name"}
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={60}
                required
              />
            </label>
            <label className="field">
              <span>Phone</span>
              <input
                className="input"
                type="tel"
                placeholder="Optional"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                maxLength={20}
              />
            </label>
            <label className="field">
              <span>Note</span>
              <input
                className="input"
                placeholder="Optional"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={80}
              />
            </label>
          </div>
          <div className="btn-row" style={{ justifyContent: "flex-end", marginTop: 12 }}>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={name.trim().length < 2}
            >
              Add Account
            </button>
          </div>
        </form>
      </section>

      <section className="card">
        <div className="notes-header">
          <div className="notes-title">
            <h2>{isCustomer ? "Shop List" : "Account List"}</h2>
            <span className="badge">{visibleAccounts.length}</span>
          </div>

          <div className="btn-row">
            <input
              className="input"
              style={{ maxWidth: 200 }}
              placeholder="Search..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="chip-row" style={{ marginBottom: 14 }}>
          <button
            type="button"
            className={`chip ${filter === "all" ? "active" : ""}`}
            onClick={() => setFilter("all")}
          >
            All ({accounts.length})
          </button>
          <button
            type="button"
            className={`chip ${filter === "pending" ? "active" : ""}`}
            onClick={() => setFilter("pending")}
          >
            Pending ({totals.pendingCount})
          </button>
          <button
            type="button"
            className={`chip ${filter === "settled" ? "active" : ""}`}
            onClick={() => setFilter("settled")}
          >
            Settled ({accounts.length - totals.pendingCount})
          </button>
        </div>

        {visibleAccounts.length === 0 ? (
          <div className="empty">No accounts found.</div>
        ) : (
          <div className="accounts-grid">
            {visibleAccounts.map((acc) => {
              const s = accountStatsMap[acc.id] || { count: 0, debit: 0, paid: 0, balance: 0 };
              const code = acc.shareCode || acc.linkedShareCode || "";
              return (
                <div key={acc.id} className="account-card">
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      gap: 8,
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <h3 style={{ overflowWrap: "anywhere" }}>{acc.name}</h3>
                      {(acc.phone || acc.note) && (
                        <p className="muted small-text">
                          {[acc.phone, acc.note].filter(Boolean).join(" • ")}
                        </p>
                      )}
                    </div>
                    <span className={`badge ${s.balance > 0 ? "badge-debit" : "badge-paid"}`}>
                      {s.balance > 0 ? "Due" : "Clear"}
                    </span>
                  </div>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                      gap: 6,
                      padding: "8px 0",
                      borderTop: "1px solid var(--border)",
                      borderBottom: "1px solid var(--border)",
                    }}
                  >
                    <div>
                      <div className="muted small-text">Entries</div>
                      <strong>{s.count}</strong>
                    </div>
                    <div>
                      <div className="muted small-text">Paid</div>
                      <strong className="text-paid">{formatCurrency(s.paid)}</strong>
                    </div>
                    <div>
                      <div className="muted small-text">Balance</div>
                      <strong className={s.balance > 0 ? "text-danger" : "text-paid"}>
                        {formatCurrency(s.balance)}
                      </strong>
                    </div>
                  </div>

                  {code && (
                    <div>
                      <button
                        type="button"
                        className="btn btn-xs"
                        onClick={() => onCopyCode?.(code)}
                      >
                        Code: <strong>{code}</strong>
                      </button>
                    </div>
                  )}

                  <div className="btn-row" style={{ marginTop: "auto" }}>
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      style={{ flex: 1 }}
                      onClick={() => onOpenAccount?.(acc.id)}
                    >
                      Open
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onOpenBill?.(acc.id, currentMonth)}
                    >
                      Bill
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger-ghost"
                      onClick={() => onDeleteAccount?.(acc)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}