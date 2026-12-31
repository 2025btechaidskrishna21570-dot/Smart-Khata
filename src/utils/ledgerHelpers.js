import { downloadTextFile, formatCurrency, formatDateShort, generateId, readStorage, writeStorage } from "./notesHelpers.js";

const LEDGER_PREFIX = "dukandhar_ledger_v1_";
const SHARED_DIR_KEY = "dukandhar_shared_links_v1";

function readJson(key, fallback) {
  try {
    const raw = readStorage(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function generateShareCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "DUK-";
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export function getCurrentMonthKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function getMonthLabel(monthKey) {
  if (!monthKey || monthKey === "all") return "All Time";
  const [y, m] = String(monthKey).split("-").map(Number);
  if (!y || !m) return String(monthKey);
  return new Date(y, m - 1, 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}

export function todayIsoDate() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function emptyLedger() {
  return { accounts: [], entries: [] };
}

export function loadUserLedger(userId, role = "shopkeeper") {
  if (!userId) return emptyLedger();
  const key = `${LEDGER_PREFIX}${userId}_${role}`;
  const data = readJson(key, null);
  if (!data || typeof data !== "object") return emptyLedger();
  return {
    accounts: Array.isArray(data.accounts) ? data.accounts : [],
    entries: Array.isArray(data.entries) ? data.entries : [],
  };
}

export function saveUserLedger(userId, role = "shopkeeper", ledger) {
  if (!userId) return false;
  const key = `${LEDGER_PREFIX}${userId}_${role}`;
  return writeStorage(key, JSON.stringify(ledger || emptyLedger()));
}

// Shared directory allows same-browser live linking between Shopkeeper and Customer
export function publishSharedAccount(shopUser, account, allEntries) {
  if (!account?.shareCode) return;
  const dir = readJson(SHARED_DIR_KEY, {});
  const safeDir = dir && typeof dir === "object" && !Array.isArray(dir) ? dir : {};
  const accEntries = allEntries.filter((e) => e.accountId === account.id);
  safeDir[account.shareCode.toUpperCase()] = {
    shareCode: account.shareCode.toUpperCase(),
    shopName: shopUser?.shopName || "Dukandhar Shop",
    ownerName: shopUser?.ownerName || "",
    shopPhone: shopUser?.phone || "",
    customerName: account.name,
    customerPhone: account.phone || "",
    updatedAt: new Date().toISOString(),
    entries: accEntries,
  };
  writeStorage(SHARED_DIR_KEY, JSON.stringify(safeDir));
}

export function fetchSharedAccountByCode(code) {
  const clean = String(code || "").trim().toUpperCase();
  if (!clean) return null;
  const dir = readJson(SHARED_DIR_KEY, {});
  if (!dir || typeof dir !== "object") return null;
  return dir[clean] || null;
}

export function syncLinkedCustomerLedger(ledger) {
  if (!ledger?.accounts?.length) return { ledger, changed: false };
  const dir = readJson(SHARED_DIR_KEY, {});
  if (!dir || typeof dir !== "object") return { ledger, changed: false };

  let changed = false;
  let nextAccounts = [...ledger.accounts];
  let nextEntries = [...ledger.entries];

  for (let i = 0; i < nextAccounts.length; i++) {
    const acc = nextAccounts[i];
    if (!acc.linkedShareCode) continue;
    const snap = dir[acc.linkedShareCode.toUpperCase()];
    if (!snap) continue;
    if (snap.updatedAt && snap.updatedAt !== acc.lastSyncedAt) {
      changed = true;
      nextAccounts[i] = {
        ...acc,
        name: snap.shopName || acc.name,
        phone: snap.shopPhone || acc.phone,
        lastSyncedAt: snap.updatedAt,
      };
      // Replace synced entries for this account while preserving local-only entries
      const localOnly = nextEntries.filter((e) => e.accountId === acc.id && !e.fromShopSync);
      const synced = (Array.isArray(snap.entries) ? snap.entries : []).map((e) => ({
        ...e,
        id: e.id || generateId(),
        accountId: acc.id,
        fromShopSync: true,
      }));
      nextEntries = [
        ...nextEntries.filter((e) => e.accountId !== acc.id),
        ...synced,
        ...localOnly,
      ];
    }
  }

  return {
    ledger: changed ? { accounts: nextAccounts, entries: nextEntries } : ledger,
    changed,
  };
}

export function getEntryMonthKey(entry) {
  if (entry?.date && /^\d{4}-\d{2}/.test(entry.date)) return entry.date.slice(0, 7);
  if (entry?.createdAt) return new Date(entry.createdAt).toISOString().slice(0, 7);
  return getCurrentMonthKey();
}

export function computeAccountSummary(entries, monthKey = "all") {
  const sorted = [...entries].sort((a, b) => {
    const da = a.date || a.createdAt || "";
    const db = b.date || b.createdAt || "";
    if (da !== db) return db.localeCompare(da);
    return (b.createdAt || "").localeCompare(a.createdAt || "");
  });

  let allCredit = 0;
  let allPaid = 0;
  let openingCredit = 0;
  let openingPaid = 0;
  let monthCredit = 0;
  let monthPaid = 0;
  const filteredEntries = [];

  for (const e of sorted) {
    const amt = Number(e.amount || 0);
    const isPay = e.type === "payment";
    const mk = getEntryMonthKey(e);

    if (isPay) allPaid += amt;
    else allCredit += amt;

    if (monthKey === "all") {
      if (isPay) monthPaid += amt;
      else monthCredit += amt;
      filteredEntries.push(e);
    } else if (mk < monthKey) {
      if (isPay) openingPaid += amt;
      else openingCredit += amt;
    } else if (mk === monthKey) {
      if (isPay) monthPaid += amt;
      else monthCredit += amt;
      filteredEntries.push(e);
    }
  }

  const openingBalance = openingCredit - openingPaid;
  const monthNet = monthCredit - monthPaid;
  const closingBalance = monthKey === "all" ? allCredit - allPaid : openingBalance + monthNet;

  return {
    allCredit,
    allPaid,
    allBalance: allCredit - allPaid,
    openingBalance,
    monthCredit,
    monthPaid,
    monthNet,
    closingBalance,
    entries: filteredEntries,
  };
}

export function collectAvailableMonths(entries) {
  const set = new Set([getCurrentMonthKey()]);
  for (const e of entries) {
    set.add(getEntryMonthKey(e));
  }
  return [...set].sort((a, b) => b.localeCompare(a));
}

export function formatBillText({ user, account, monthKey, summary }) {
  const period = getMonthLabel(monthKey);
  const isCustomer = user.role === "customer";
  const headerTitle = isCustomer ? `MONTHLY EXPENSE BILL — ${account.name}` : `MONTHLY ACCOUNT BILL — ${user.shopName}`;
  const lines = [
    headerTitle,
    `Period: ${period}`,
    `${isCustomer ? "Shop" : "Customer"}: ${account.name}${account.phone ? ` (${account.phone})` : ""}`,
    `Generated: ${formatDateShort(todayIsoDate())}`,
    "-".repeat(44),
  ];

  const ascEntries = [...summary.entries].sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  if (ascEntries.length === 0) {
    lines.push("No transactions recorded for this period.");
  } else {
    ascEntries.forEach((e, idx) => {
      const tag = e.type === "payment" ? "PAID" : "CREDIT";
      lines.push(
        `${idx + 1}. ${formatDateShort(e.date)} | ${e.item} (${e.qty || "-"}) | ${tag} | ${formatCurrency(e.amount)}`
      );
    });
  }

  lines.push("-".repeat(44));
  if (monthKey !== "all") {
    lines.push(`Opening Balance: ${formatCurrency(summary.openingBalance)}`);
  }
  lines.push(`Purchases / Credit: ${formatCurrency(summary.monthCredit)}`);
  lines.push(`Payments Received/Paid: ${formatCurrency(summary.monthPaid)}`);
  lines.push(`Total Payable (Closing Balance): ${formatCurrency(summary.closingBalance)}`);
  return lines.join("\n");
}

function csvCell(val) {
  const s = String(val ?? "");
  return `"${s.replace(/"/g, '""')}"`;
}

export function exportBillAsCsv({ account, monthKey, summary }) {
  const header = ["Date", "Item", "Quantity", "Type", "Credit (INR)", "Paid (INR)", "Raw Voice Note"];
  const ascEntries = [...summary.entries].sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  const rows = ascEntries.map((e) => [
    e.date,
    e.item,
    e.qty || "-",
    e.type === "payment" ? "Payment" : "Credit",
    e.type === "payment" ? "" : Number(e.amount || 0),
    e.type === "payment" ? Number(e.amount || 0) : "",
    e.rawText || "",
  ]);
  rows.push(["", "TOTAL", "", "", summary.monthCredit, summary.monthPaid, `Closing Balance: ${summary.closingBalance}`]);
  const csv = [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\n");
  const slug = account.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "account";
  downloadTextFile(csv, `${slug}-bill-${monthKey}.csv`, "text/csv;charset=utf-8");
}

export function exportBillAsTxt(payload) {
  const text = formatBillText(payload);
  const slug = payload.account.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "account";
  downloadTextFile(text, `${slug}-bill-${payload.monthKey}.txt`, "text/plain;charset=utf-8");
}

export function exportStatementJson({ user, account, entries }) {
  const payload = {
    type: "dukandhar_account_statement",
    version: 1,
    exportedAt: new Date().toISOString(),
    shopName: user.role === "shopkeeper" ? user.shopName : account.name,
    ownerName: user.ownerName,
    accountName: account.name,
    accountPhone: account.phone || "",
    shareCode: account.shareCode || "",
    entries: entries.filter((e) => e.accountId === account.id),
  };
  const slug = account.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "account";
  downloadTextFile(
    JSON.stringify(payload, null, 2),
    `${slug}-statement-${todayIsoDate()}.json`,
    "application/json;charset=utf-8"
  );
}

export function exportFullLedgerBackup(user, ledger) {
  const payload = {
    type: "dukandhar_full_backup",
    version: 1,
    exportedAt: new Date().toISOString(),
    role: user.role,
    ownerName: user.ownerName,
    shopName: user.shopName,
    ledger,
  };
  downloadTextFile(
    JSON.stringify(payload, null, 2),
    `dukandhar-backup-${user.role}-${todayIsoDate()}.json`,
    "application/json;charset=utf-8"
  );
}
