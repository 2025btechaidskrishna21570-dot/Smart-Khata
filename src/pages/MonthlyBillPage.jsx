import { useEffect, useMemo, useState } from "react";
import { copyToClipboard, formatCurrency, formatDateShort } from "../utils/notesHelpers.js";
import { getCurrentMonthKey, getMonthLabel } from "../utils/ledgerHelpers.js";

function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

function csvCell(val) {
  const s = String(val ?? "");
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function safeFileName(str) {
  return String(str || "account").replace(/[^a-zA-Z0-9_-]+/g, "_").slice(0, 40) || "account";
}

function triggerDownload(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function MonthlyBillPage({
  user,
  ledger,
  initialAccountId = "",
  initialMonthKey = "",
  onToast,
}) {
  const isCustomer = user.role === "customer";
  const currentMonth = getCurrentMonthKey();

  const [selectedAccountId, setSelectedAccountId] = useState(
    () => initialAccountId || ledger.accounts[0]?.id || ""
  );
  const [selectedMonth, setSelectedMonth] = useState(
    () => initialMonthKey || currentMonth
  );

  const notify = (msg) => {
    if (typeof onToast === "function") onToast(msg);
  };

  useEffect(() => {
    if (initialAccountId && ledger.accounts.some((a) => a.id === initialAccountId)) {
      setSelectedAccountId(initialAccountId);
    }
  }, [initialAccountId, ledger.accounts]);

  useEffect(() => {
    if (initialMonthKey) setSelectedMonth(initialMonthKey);
  }, [initialMonthKey]);

  useEffect(() => {
    if (ledger.accounts.length === 0) {
      if (selectedAccountId) setSelectedAccountId("");
      return;
    }
    if (!ledger.accounts.some((a) => a.id === selectedAccountId)) {
      setSelectedAccountId(ledger.accounts[0].id);
    }
  }, [ledger.accounts, selectedAccountId]);

  const selectedAccount = useMemo(
    () => ledger.accounts.find((a) => a.id === selectedAccountId) || null,
    [ledger.accounts, selectedAccountId]
  );

  const accountEntries = useMemo(() => {
    if (!selectedAccountId) return [];
    return ledger.entries.filter((e) => e.accountId === selectedAccountId);
  }, [ledger.entries, selectedAccountId]);

  const availableMonths = useMemo(() => {
    const set = new Set([currentMonth]);
    if (selectedMonth) set.add(selectedMonth);
    for (const e of accountEntries) {
      if (e.date && e.date.length >= 7) set.add(e.date.slice(0, 7));
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [accountEntries, currentMonth, selectedMonth]);

  const bill = useMemo(() => {
    let previousBalance = 0;
    let monthCredit = 0;
    let monthPaid = 0;
    const monthEntries = [];

    for (const e of accountEntries) {
      const mk = (e.date || "").slice(0, 7);
      const amt = Number(e.amount) || 0;
      const isPay = e.type === "payment";

      if (mk && mk < selectedMonth) {
        previousBalance += isPay ? -amt : amt;
      } else if (mk === selectedMonth) {
        monthEntries.push(e);
        if (isPay) monthPaid += amt;
        else monthCredit += amt;
      }
    }

    monthEntries.sort(
      (a, b) =>
        (a.date || "").localeCompare(b.date || "") ||
        (a.createdAt || "").localeCompare(b.createdAt || "")
    );

    const prev = round2(previousBalance);
    const credit = round2(monthCredit);
    const paid = round2(monthPaid);
    const closingBalance = round2(prev + credit - paid);

    return {
      monthEntries,
      previousBalance: prev,
      monthCredit: credit,
      monthPaid: paid,
      closingBalance,
    };
  }, [accountEntries, selectedMonth]);

  const handlePrint = () => {
    window.print();
  };

  const handleCopySummary = async () => {
    if (!selectedAccount) return;
    const monthLabel = getMonthLabel(selectedMonth);
    const header = isCustomer
      ? `Monthly Bill — ${selectedAccount.name} (${monthLabel})`
      : `${user.shopName} — Bill for ${selectedAccount.name} (${monthLabel})`;

    const lines = [header, "------------------------"];
    if (bill.previousBalance !== 0) {
      lines.push(`Opening Balance: ${formatCurrency(bill.previousBalance)}`);
    }

    if (bill.monthEntries.length === 0) {
      lines.push("Is mahine koi entry nahi hai.");
    } else {
      for (const e of bill.monthEntries) {
        const typeLabel = e.type === "payment" ? "PAID" : "UDHAAR";
        const qtyPart = e.qty ? ` (${e.qty}` + (e.unitPrice > 0 ? ` @ ${formatCurrency(e.unitPrice)}` : "") + ")" : "";
        lines.push(`${formatDateShort(e.date)} | ${e.item}${qtyPart} | ${typeLabel} | ${formatCurrency(e.amount)}`);
      }
    }

    lines.push("------------------------");
    lines.push(`${isCustomer ? "Total Purchases" : "Total Credit"}: ${formatCurrency(bill.monthCredit)}`);
    lines.push(`${isCustomer ? "Total Paid" : "Total Collected"}: ${formatCurrency(bill.monthPaid)}`);
    lines.push(`Closing Balance Due: ${formatCurrency(bill.closingBalance)}`);

    const ok = await copyToClipboard(lines.join("\n"));
    notify(ok ? "Bill summary copied! WhatsApp par paste kar dein." : "Copy nahi ho saka.");
  };

  const handleExportCsv = () => {
    if (!selectedAccount) return;
    const headers = ["Date", "Item", "Quantity", "Rate (INR)", "Type", "Total (INR)"];
    const rows = bill.monthEntries.map((e) => [
      e.date || "",
      e.item || "",
      e.type === "payment" ? "" : (e.qty || ""),
      e.type === "payment" || !e.unitPrice ? "" : round2(e.unitPrice),
      e.type === "payment" ? "Paid" : "Credit",
      round2(e.amount),
    ]);
    rows.push([]);
    rows.push(["Opening Balance", "", "", "", "", bill.previousBalance]);
    rows.push([isCustomer ? "Month Purchases" : "Month Credit", "", "", "", "", bill.monthCredit]);
    rows.push([isCustomer ? "Month Paid" : "Month Collected", "", "", "", "", bill.monthPaid]);
    rows.push(["Closing Balance Due", "", "", "", "", bill.closingBalance]);

    const csv = "\uFEFF" + [headers, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");
    triggerDownload(
      csv,
      `${safeFileName(selectedAccount.name)}_${selectedMonth}_bill.csv`,
      "text/csv;charset=utf-8;"
    );
    notify("CSV bill downloaded!");
  };

  const handleExportJson = () => {
    if (!selectedAccount) return;
    const payload = {
      type: "dukandhar_account_statement",
      exportedAt: new Date().toISOString(),
      monthKey: selectedMonth,
      shopName: isCustomer ? selectedAccount.name : user.shopName,
      shopPhone: isCustomer ? (selectedAccount.phone || "") : (user.phone || ""),
      accountName: selectedAccount.name,
      accountPhone: selectedAccount.phone || "",
      summary: {
        openingBalance: bill.previousBalance,
        monthCredit: bill.monthCredit,
        monthPaid: bill.monthPaid,
        closingBalance: bill.closingBalance,
      },
      entries: bill.monthEntries.map((e) => ({
        date: e.date,
        item: e.item,
        qty: e.qty || "",
        unitPrice: Number(e.unitPrice) || 0,
        amount: Number(e.amount) || 0,
        type: e.type === "payment" ? "payment" : "debit",
        rawText: e.rawText || "",
      })),
    };
    triggerDownload(
      JSON.stringify(payload, null, 2),
      `${safeFileName(selectedAccount.name)}_${selectedMonth}_statement.json`,
      "application/json"
    );
    notify("Statement JSON downloaded! Customer ise import kar sakta hai.");
  };

  if (ledger.accounts.length === 0) {
    return (
      <div className="page-stack">
        <section className="card">
          <h1>Monthly Bill</h1>
          <div className="empty" style={{ marginTop: 12 }}>
            Abhi koi {isCustomer ? "shop" : "customer"} account nahi hai. Pehle Dashboard par{" "}
            <strong>{isCustomer ? "+ New Shop" : "+ New Account"}</strong> se account banayein aur entries jodein.
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="page-stack">
      <section className="card no-print">
        <div className="notes-header" style={{ flexWrap: "wrap", gap: 12 }}>
          <div>
            <h1 style={{ margin: 0 }}>Monthly Bill</h1>
            <p className="muted small-text" style={{ marginTop: 4 }}>
              Account aur mahina chunein — bill print karein, copy karein, ya CSV/JSON export karein.
            </p>
          </div>
          <div className="btn-row" style={{ flexWrap: "wrap" }}>
            <button type="button" className="btn btn-primary" onClick={handlePrint}>
              Print / PDF
            </button>
            <button type="button" className="btn" onClick={handleCopySummary}>
              Copy Summary
            </button>
            <button type="button" className="btn" onClick={handleExportCsv}>
              Export CSV
            </button>
            <button type="button" className="btn" onClick={handleExportJson}>
              Export JSON
            </button>
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: 12,
            marginTop: 14,
          }}
        >
          <label className="field">
            <span>{isCustomer ? "Select Shop" : "Select Customer"}</span>
            <select
              className="input"
              value={selectedAccountId}
              onChange={(e) => setSelectedAccountId(e.target.value)}
            >
              {ledger.accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name}{acc.phone ? ` (${acc.phone})` : ""}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>Select Month</span>
            <select
              className="input"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
            >
              {availableMonths.map((mk) => (
                <option key={mk} value={mk}>
                  {getMonthLabel(mk)}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      {selectedAccount && (
        <section className="card">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              flexWrap: "wrap",
              gap: 12,
              paddingBottom: 14,
              borderBottom: "1px solid rgba(148, 163, 184, 0.25)",
            }}
          >
            <div>
              <span className="badge">{isCustomer ? "Shop Statement" : "Tax / Credit Statement"}</span>
              <h2 style={{ marginTop: 8, marginBottom: 4 }}>
                {isCustomer ? selectedAccount.name : user.shopName}
              </h2>
              <div className="muted small-text">
                {isCustomer
                  ? [selectedAccount.phone, selectedAccount.note].filter(Boolean).join(" • ") || "Personal Purchase Bill"
                  : [`Owner: ${user.ownerName}`, user.phone].filter(Boolean).join(" • ")}
              </div>
            </div>

            <div style={{ textAlign: "right" }}>
              <div className="muted small-text">Bill Month</div>
              <strong style={{ fontSize: "1.1rem" }}>{getMonthLabel(selectedMonth)}</strong>
              <div style={{ marginTop: 6 }}>
                <strong>{isCustomer ? `Customer: ${user.ownerName}` : `Customer: ${selectedAccount.name}`}</strong>
                {!isCustomer && selectedAccount.phone && (
                  <div className="muted small-text">{selectedAccount.phone}</div>
                )}
              </div>
              <div className="muted small-text" style={{ marginTop: 4 }}>
                Generated: {formatDateShort(new Date().toISOString().slice(0, 10))}
              </div>
            </div>
          </div>

          <section className="stats-grid stats-grid-4" style={{ marginTop: 16 }}>
            <div className="stat-card">
              <span className="muted">Opening Balance</span>
              <strong className={bill.previousBalance > 0 ? "text-danger" : ""}>
                {formatCurrency(bill.previousBalance)}
              </strong>
            </div>
            <div className="stat-card">
              <span className="muted">{isCustomer ? "Month Purchases" : "Month Credit"}</span>
              <strong>{formatCurrency(bill.monthCredit)}</strong>
            </div>
            <div className="stat-card">
              <span className="muted">{isCustomer ? "Month Paid" : "Month Collected"}</span>
              <strong className="text-paid">{formatCurrency(bill.monthPaid)}</strong>
            </div>
            <div className="stat-card">
              <span className="muted">Closing Balance Due</span>
              <strong className={bill.closingBalance > 0 ? "text-danger" : "text-paid"}>
                {formatCurrency(bill.closingBalance)}
              </strong>
            </div>
          </section>

          <div className="ledger-table-wrap" style={{ marginTop: 16 }}>
            {bill.monthEntries.length === 0 ? (
              <div className="empty">
                {getMonthLabel(selectedMonth)} mein <strong>{selectedAccount.name}</strong> ke liye koi entry record nahi hui hai.
              </div>
            ) : (
              <table className="ledger-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Item / Description</th>
                    <th>Qty</th>
                    <th className="num">Rate (₹)</th>
                    <th>Type</th>
                    <th className="num">Total (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  {bill.monthEntries.map((row) => (
                    <tr key={row.id}>
                      <td>{formatDateShort(row.date)}</td>
                      <td>{row.item}</td>
                      <td>{row.type === "payment" ? "-" : (row.qty || "-")}</td>
                      <td className="num">
                        {row.type === "payment" || !row.unitPrice
                          ? "-"
                          : formatCurrency(row.unitPrice)}
                      </td>
                      <td>
                        <span className={`badge ${row.type === "payment" ? "badge-paid" : "badge-debit"}`}>
                          {row.type === "payment" ? "Paid" : "Credit"}
                        </span>
                      </td>
                      <td className={`num strong-cell ${row.type === "payment" ? "text-paid" : "text-danger"}`}>
                        {formatCurrency(row.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              marginTop: 16,
              paddingTop: 12,
              borderTop: "1px solid rgba(148, 163, 184, 0.25)",
            }}
          >
            <div style={{ minWidth: 260, display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span className="muted">Opening Balance</span>
                <span>{formatCurrency(bill.previousBalance)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span className="muted">{isCustomer ? "This Month Purchases" : "This Month Credit"}</span>
                <span>{formatCurrency(bill.monthCredit)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span className="muted">{isCustomer ? "This Month Paid" : "This Month Collected"}</span>
                <span className="text-paid">- {formatCurrency(bill.monthPaid)}</span>
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  paddingTop: 8,
                  marginTop: 4,
                  borderTop: "1px solid rgba(148, 163, 184, 0.35)",
                  fontSize: "1.1rem",
                  fontWeight: 700,
                }}
              >
                <span>Closing Balance Due</span>
                <span className={bill.closingBalance > 0 ? "text-danger" : "text-paid"}>
                  {formatCurrency(bill.closingBalance)}
                </span>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}