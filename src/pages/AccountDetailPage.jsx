import { useEffect, useMemo, useState } from "react";
import { LANGUAGES, formatCurrency, formatDateShort } from "../utils/notesHelpers.js";
import { computeAccountSummary, getCurrentMonthKey, getMonthLabel } from "../utils/ledgerHelpers.js";

function todayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

function normalizeDigits(str) {
  const map = { "०": "0", "१": "1", "२": "2", "३": "3", "४": "4", "५": "5", "६": "6", "७": "7", "८": "8", "९": "9" };
  return String(str || "").replace(/[०-९]/g, (ch) => map[ch] || ch);
}

function normalizeUnit(u) {
  const raw = String(u || "").trim().toLowerCase();
  if (/^(kilos?|kilograms?|kg|किलो)$/.test(raw)) return "kg";
  if (/^(gm|gms|gram|grams|g|ग्राम)$/.test(raw)) return "g";
  if (/^(ltr|litre|liter|l|लीटर)$/.test(raw)) return "L";
  if (/^(ml|मिली)$/.test(raw)) return "ml";
  if (/^(pc|pcs|piece|pieces|पीस)$/.test(raw)) return "pcs";
  if (/^(pkt|pack|packet|packets|पैकेट)$/.test(raw)) return "packet";
  if (/^(darjan|dozen|दर्जन)$/.test(raw)) return "dozen";
  if (/^(bottle|बोतल)$/.test(raw)) return "bottle";
  if (/^(bag|bags|bori|बोरी)$/.test(raw)) return "bag";
  if (/^(box|डब्बा)$/.test(raw)) return "box";
  return raw;
}

function extractQtyFactor(qtyStr) {
  const clean = normalizeDigits(String(qtyStr || "").trim().toLowerCase());
  if (!clean) return { factor: 0, isSubUnit: false, rawNum: 0, unit: "" };
  const m = clean.match(/^(\d+(?:\.\d+)?)\s*([a-z\u0900-\u097f]*)/i);
  if (!m) return { factor: 0, isSubUnit: false, rawNum: 0, unit: "" };
  const rawNum = parseFloat(m[1]);
  if (!Number.isFinite(rawNum) || rawNum <= 0) {
    return { factor: 0, isSubUnit: false, rawNum: 0, unit: "" };
  }
  const unit = m[2] || "";
  const isSubUnit = /^(g|gm|gms|gram|grams|ml|ग्राम|मिली)$/i.test(unit);
  const factor = isSubUnit ? rawNum / 1000 : rawNum;
  return { factor, isSubUnit, rawNum, unit };
}

function replaceNumberWords(input) {
  let text = normalizeDigits(input);

  // Hindi/Hinglish/English words -> digits (longest first)
  const words = [
    ["pachaas", "50"], ["pachas", "50"], ["fifty", "50"], ["पचास", "50"],
    ["pacchees", "25"], ["pachis", "25"], ["पच्चीस", "25"],
    ["paitalis", "45"], ["paintalis", "45"], ["पैंतालीस", "45"],
    ["paitis", "35"], ["paintis", "35"], ["पैंतीस", "35"],
    ["chaalis", "40"], ["chalis", "40"], ["forty", "40"], ["चालीस", "40"],
    ["sattar", "70"], ["seventy", "70"], ["सत्तर", "70"],
    ["nabbe", "90"], ["ninety", "90"], ["नब्बे", "90"],
    ["assi", "80"], ["eighty", "80"], ["अस्सी", "80"],
    ["atharah", "18"], ["eighteen", "18"], ["अठारह", "18"],
    ["satrah", "17"], ["seventeen", "17"], ["सत्रह", "17"],
    ["pandrah", "15"], ["fifteen", "15"], ["पंद्रह", "15"], ["पन्द्रह", "15"],
    ["chaudah", "14"], ["fourteen", "14"], ["चौदह", "14"],
    ["gyarah", "11"], ["eleven", "11"], ["ग्यारह", "11"],
    ["barah", "12"], ["twelve", "12"], ["बारह", "12"],
    ["terah", "13"], ["thirteen", "13"], ["तेरह", "13"],
    ["solah", "16"], ["sixteen", "16"], ["सोलह", "16"],
    ["unnis", "19"], ["nineteen", "19"], ["उन्नीस", "19"],
    ["twenty", "20"], ["bees", "20"], ["bis", "20"], ["बीस", "20"],
    ["thirty", "30"], ["tees", "30"], ["tis", "30"], ["तीस", "30"],
    ["paanch", "5"], ["panch", "5"], ["five", "5"], ["पांच", "5"], ["पाँच", "5"],
    ["chaar", "4"], ["char", "4"], ["four", "4"], ["चार", "4"],
    ["teen", "3"], ["three", "3"], ["तीन", "3"],
    ["chhe", "6"], ["chah", "6"], ["che", "6"], ["six", "6"], ["छह", "6"], ["छः", "6"],
    ["saat", "7"], ["seven", "7"], ["सात", "7"],
    ["aath", "8"], ["eight", "8"], ["आठ", "8"],
    ["nau", "9"], ["nine", "9"], ["नौ", "9"],
    ["das", "10"], ["ten", "10"], ["दस", "10"],
    ["ek", "1"], ["one", "1"], ["एक", "1"],
    ["two", "2"],
    ["dhai", "2.5"], ["ढाई", "2.5"],
    ["dedh", "1.5"], ["डेढ़", "1.5"], ["डेढ", "1.5"],
    ["aadha", "0.5"], ["adha", "0.5"], ["half", "0.5"], ["आधा", "0.5"],
  ];

  // "do" = 2 only when followed by a unit, currency, or multiplier
  text = text.replace(
    /(?<![a-zA-Z\u0900-\u097f])(?:do|दो)(?=\s+(?:kg|kilos?|ki|g|gm|gram|l|ltr|litre|liter|ml|pc|pcs|piece|pkt|packet|pack|bag|bori|box|bottle|dozen|darjan|rs\.?|rupay|rupaye|rupees?|sau|sow|hazaar|hazar|किलो|ग्राम|लीटर|पीस|पैकेट|बोतल|दर्जन|रुपये|रुपए|रुपया|सौ|हजार|हज़ार))/giu,
    "2"
  );

  for (const [word, digit] of words) {
    const isAscii = /^[a-z]+$/i.test(word);
    const pattern = isAscii
      ? new RegExp(`(?<![a-zA-Z])${word}(?![a-zA-Z])`, "gi")
      : new RegExp(`(?<![\\u0900-\\u097f])${word}(?![\\u0900-\\u097f])`, "gu");
    text = text.replace(pattern, digit);
  }

  text = text.replace(
    /(?<!ke\s)(?<![a-zA-Z\u0900-\u097f])(?:saath|sixty|साठ)(?![a-zA-Z\u0900-\u097f])/giu,
    "60"
  );

  text = text.replace(
    /(\d+(?:\.\d+)?)\s*(?:sau|sow|hundred|सौ)(?![a-zA-Z\u0900-\u097f])/giu,
    (_, n) => String(round2(parseFloat(n) * 100))
  );
  text = text.replace(
    /(\d+(?:\.\d+)?)\s*(?:hazaar|hazar|thousand|हजार|हज़ार)(?![a-zA-Z\u0900-\u097f])/giu,
    (_, n) => String(round2(parseFloat(n) * 1000))
  );

  text = text.replace(/(?<![a-zA-Z\u0900-\u097f])(?:sau|sow|hundred|सौ)(?![a-zA-Z\u0900-\u097f])/giu, "100");
  text = text.replace(/(?<![a-zA-Z\u0900-\u097f])(?:hazaar|hazar|thousand|हजार|हज़ार)(?![a-zA-Z\u0900-\u097f])/giu, "1000");

  return text;
}

function parseVoiceText(rawText) {
  const original = String(rawText || "").trim();
  if (!original) return null;

  let text = replaceNumberWords(original);

  // 1. Detect type (udhaar/credit check first)
  const isCreditWord = /\b(udhaar|udhar|credit|baki|baaki)\b|उधार|बाकी/iu.test(text);
  const isPaymentWord = /\b(paid|pay|jama|diya|diye|mila|mile|received|payment|vasool|chukaya|bhugtan)\b|जमा|दिया|दिये|मिला|मिले|चुकता|भुगतान|पेमेंट/iu.test(text);
  const type = isPaymentWord && !isCreditWord ? "payment" : "debit";

  let work = text;

  // 2. Extract quantity + unit (e.g. "5 kg", "2 packet", "500 g")
  let qty = "";
  const qtyRegex = /(\d+(?:\.\d+)?)\s*(kg|kilos?|kilograms?|g|gm|gms|gram|grams|l|ltr|litre|liter|ml|pcs|pc|piece|pieces|packet|packets|pkt|pack|bag|bags|bori|box|bottle|dozen|darjan|किलो|ग्राम|लीटर|पीस|पैकेट|बोतल|दर्जन|डब्बा|बोरी)(?![a-zA-Z\u0900-\u097f])/iu;
  const qtyMatch = work.match(qtyRegex);
  if (qtyMatch) {
    qty = `${qtyMatch[1]} ${normalizeUnit(qtyMatch[2])}`;
    work = work.replace(qtyMatch[0], " ");
  }

  // 3. Extract explicit per-item rate (e.g. "rate 40", "40 rupaye kilo", "40/kg")
  let rate = 0;
  const ratePatterns = [
    /(?:@|rate|bhav|dar|भाव|रेट|दर)\s*(?:₹|rs\.?)?\s*(\d+(?:\.\d+)?)/iu,
    /(\d+(?:\.\d+)?)\s*(?:rs\.?|rupaye?|rupay|rupees?|₹|रुपये|रुपए|रुपया)\s*(?:rate|bhav|रेट|भाव|per|prati|\/|each|kilos?|kg|litre|liter|ltr|pc|pcs|piece|packet|pkt|dozen|darjan|किलो|लीटर|पीस|पैकेट|दर्जन|प्रति)/iu,
    /(\d+(?:\.\d+)?)\s*(?:per|prati|\/)\s*(?:kg|kilos?|litre|liter|ltr|pc|pcs|piece|packet|pkt|dozen|darjan|unit|each|item|किलो|लीटर|पीस|पैकेट|दर्जन)/iu,
  ];
  for (const rx of ratePatterns) {
    const rm = work.match(rx);
    if (rm) {
      rate = parseFloat(rm[1]);
      work = work.replace(rm[0], " ");
      break;
    }
  }

  // 4. Extract explicit total amount (e.g. "5 rupay", "100 rupee", "₹200")
  let amount = 0;
  const amtPatterns = [
    /(?:₹|rs\.?)\s*(\d+(?:\.\d+)?)/iu,
    /(\d+(?:\.\d+)?)\s*(?:rs\.?|rupaye?|rupay|rupees?|₹|रुपये|रुपए|रुपया|taka|bucks)/iu,
  ];
  for (const ax of amtPatterns) {
    const am = work.match(ax);
    if (am) {
      amount = parseFloat(am[1]);
      work = work.replace(am[0], " ");
      break;
    }
  }

  // Speech recognition fallback: "Paanch Ki chaval sau rupee" -> treat "5 Ki" as "5 kg" when a separate amount exists
  if (type === "debit" && !qty && amount > 0) {
    const cutKiloMatch = work.match(
      /(\d+(?:\.\d+)?)\s*(?:ki|ke|k|की|के)(?=\s+(?!(?:liye|liya|hue|huye|hua|hai|hain|baki|baaki|udhaar|udhar|jama|diya|diye|rs|rupay|rupee)\b)[a-z\u0900-\u097f])/iu
    );
    if (cutKiloMatch) {
      qty = `${cutKiloMatch[1]} kg`;
      work = work.replace(cutKiloMatch[0], " ");
    }
  }

  // Fallback: last remaining number
  if (!amount && !rate) {
    const nums = [...work.matchAll(/(\d+(?:\.\d+)?)/g)];
    if (nums.length > 0) {
      const last = nums[nums.length - 1];
      amount = parseFloat(last[1]);
      work = work.replace(last[0], " ");
    }
  }

  // 5. Reconcile qty × rate = total
  const { factor } = extractQtyFactor(qty);
  if (type === "debit") {
    if (rate > 0 && factor > 0 && !amount) {
      amount = round2(factor * rate);
    } else if (amount > 0 && factor > 0 && !rate) {
      rate = round2(amount / factor);
    } else if (rate > 0 && !amount) {
      amount = rate;
    }
  } else {
    if (!amount && rate > 0) amount = rate;
    rate = 0;
    qty = "";
  }

  // 6. Clean item description
  let item = work
    .replace(/\b(rs\.?|rupaye?|rupay|rupees?|paid|pay|jama|diya|diye|kiya|kiye|liya|liye|mila|mile|received|payment|udhaar|udhar|credit|baki|baaki|ka|ke|ki|ko|ne|se|hue|huye|hua|hai|hain|for|of|rate|bhav|per)\b/gi, " ")
    .replace(/(रुपये|रुपए|रुपया|जमा|दिया|दिये|किया|किये|लिया|लिए|मिला|मिले|उधार|बाकी|का|के|की|को|ने|से|हुए|हुआ|है|हैं|रेट|भाव|पेमेंट)/gu, " ")
    .replace(/[.,!?;:"'₹\-_/\\]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (item) {
    item = item.charAt(0).toUpperCase() + item.slice(1);
  } else {
    item = type === "payment" ? "Payment Received" : "";
  }

  return {
    type,
    item,
    qty,
    unitPrice: rate > 0 ? String(round2(rate)) : "",
    amount: amount > 0 ? String(round2(amount)) : "",
  };
}

export default function AccountDetailPage({
  user,
  account,
  allEntries,
  lang,
  onLangChange,
  speech,
  transcript,
  onTranscriptChange,
  onCommitEntry,
  onUpdateEntry,
  onDeleteEntry,
  onBack,
  onOpenBill,
  onCopyCode,
}) {
  const isCustomer = user.role === "customer";
  const currentMonth = getCurrentMonthKey();

  const [entryType, setEntryType] = useState("debit");
  const [item, setItem] = useState("");
  const [qty, setQty] = useState("");
  const [unitPrice, setUnitPrice] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayISO);

  const [monthFilter, setMonthFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  const [editingId, setEditingId] = useState(null);
  const [editRow, setEditRow] = useState(null);

  useEffect(() => {
    return () => {
      if (typeof onTranscriptChange === "function") onTranscriptChange("");
    };
  }, [account.id, onTranscriptChange]);

  useEffect(() => {
    if (!transcript || !transcript.trim()) return;
    const parsed = parseVoiceText(transcript);
    if (!parsed) return;
    setEntryType(parsed.type);
    if (parsed.item) setItem(parsed.item);
    setQty(parsed.qty);
    setUnitPrice(parsed.unitPrice);
    setAmount(parsed.amount);
  }, [transcript]);

  const accountEntries = useMemo(() => {
    return allEntries
      .filter((e) => e.accountId === account.id)
      .sort(
        (a, b) =>
          (b.date || "").localeCompare(a.date || "") ||
          (b.createdAt || "").localeCompare(a.createdAt || "")
      );
  }, [allEntries, account.id]);

  const summary = useMemo(
    () => computeAccountSummary(accountEntries, currentMonth),
    [accountEntries, currentMonth]
  );

  const totals = useMemo(() => {
    let totalCredit = 0;
    let totalPaid = 0;
    for (const e of accountEntries) {
      if (e.type === "payment") totalPaid += Number(e.amount) || 0;
      else totalCredit += Number(e.amount) || 0;
    }
    return { totalCredit: round2(totalCredit), totalPaid: round2(totalPaid) };
  }, [accountEntries]);

  const availableMonths = useMemo(() => {
    const set = new Set();
    for (const e of accountEntries) {
      if (e.date && e.date.length >= 7) set.add(e.date.slice(0, 7));
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [accountEntries]);

  const visibleEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return accountEntries.filter((e) => {
      if (monthFilter !== "all" && !(e.date || "").startsWith(monthFilter)) return false;
      if (!q) return true;
      return `${e.item || ""} ${e.qty || ""} ${e.date || ""} ${e.amount || ""}`.toLowerCase().includes(q);
    });
  }, [accountEntries, monthFilter, searchQuery]);

  const handleQtyChange = (val) => {
    setQty(val);
    if (entryType === "payment") return;
    const { factor } = extractQtyFactor(val);
    const rateNum = parseFloat(unitPrice);
    if (factor > 0 && Number.isFinite(rateNum) && rateNum > 0) {
      setAmount(String(round2(factor * rateNum)));
    }
  };

  const handleUnitPriceChange = (val) => {
    setUnitPrice(val);
    if (entryType === "payment") return;
    const { factor } = extractQtyFactor(qty);
    const rateNum = parseFloat(val);
    if (factor > 0 && Number.isFinite(rateNum) && rateNum > 0) {
      setAmount(String(round2(factor * rateNum)));
    }
  };

  const handleAmountChange = (val) => {
    setAmount(val);
    if (entryType === "payment") return;
    const { factor } = extractQtyFactor(qty);
    const totalNum = parseFloat(val);
    if (factor > 0 && Number.isFinite(totalNum) && totalNum > 0) {
      setUnitPrice(String(round2(totalNum / factor)));
    }
  };

  const handleClearForm = () => {
    if (speech?.isListening) speech.stop();
    setItem("");
    setQty("");
    setUnitPrice("");
    setAmount("");
    setEntryType("debit");
    setDate(todayISO());
    onTranscriptChange("");
  };

  const handleSaveEntry = (e) => {
    e.preventDefault();
    if (speech?.isListening) speech.stop();
    const totalNum = parseFloat(amount);
    if (!Number.isFinite(totalNum) || totalNum <= 0) return;

    const cleanItem =
      item.trim() || (entryType === "payment" ? "Payment Received" : "Item");

    const ok = onCommitEntry({
      accountId: account.id,
      date: date || todayISO(),
      item: cleanItem,
      qty: entryType === "payment" ? "" : qty.trim(),
      unitPrice: entryType === "payment" ? 0 : (parseFloat(unitPrice) || 0),
      amount: round2(totalNum),
      type: entryType,
      rawText: (transcript || "").trim(),
    });

    if (ok !== false) {
      setItem("");
      setQty("");
      setUnitPrice("");
      setAmount("");
      onTranscriptChange("");
    }
  };

  const startEdit = (row) => {
    setEditingId(row.id);
    setEditRow({
      id: row.id,
      date: row.date || todayISO(),
      item: row.item || "",
      qty: row.qty || "",
      unitPrice: row.unitPrice > 0 ? String(row.unitPrice) : "",
      amount: row.amount ? String(row.amount) : "",
      type: row.type === "payment" ? "payment" : "debit",
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditRow(null);
  };

  const updateEditField = (field, val) => {
    setEditRow((prev) => {
      if (!prev) return prev;
      const next = { ...prev, [field]: val };
      if (next.type === "payment") {
        if (field === "type") {
          next.qty = "";
          next.unitPrice = "";
        }
        return next;
      }
      const { factor } = extractQtyFactor(next.qty);
      if (field === "qty" || field === "unitPrice") {
        const rateNum = parseFloat(next.unitPrice);
        if (factor > 0 && Number.isFinite(rateNum) && rateNum > 0) {
          next.amount = String(round2(factor * rateNum));
        }
      } else if (field === "amount") {
        const totalNum = parseFloat(next.amount);
        if (factor > 0 && Number.isFinite(totalNum) && totalNum > 0) {
          next.unitPrice = String(round2(totalNum / factor));
        }
      }
      return next;
    });
  };

  const saveEdit = () => {
    if (!editRow) return;
    const totalNum = parseFloat(editRow.amount);
    if (!Number.isFinite(totalNum) || totalNum <= 0) return;
    onUpdateEntry({
      id: editRow.id,
      date: editRow.date || todayISO(),
      item: editRow.item.trim() || (editRow.type === "payment" ? "Payment Received" : "Item"),
      qty: editRow.type === "payment" ? "" : editRow.qty.trim(),
      unitPrice: editRow.type === "payment" ? 0 : (parseFloat(editRow.unitPrice) || 0),
      amount: round2(totalNum),
      type: editRow.type,
    });
    cancelEdit();
  };

  const qtyInfo = extractQtyFactor(qty);
  const canSave = Number.isFinite(parseFloat(amount)) && parseFloat(amount) > 0;
  const showCalcHint =
    entryType === "debit" &&
    qtyInfo.factor > 0 &&
    parseFloat(unitPrice) > 0 &&
    parseFloat(amount) > 0;

  return (
    <div className="page-stack">
      <section className="card hero-card">
        <div>
          <div className="btn-row" style={{ marginBottom: 8 }}>
            <button type="button" className="btn btn-sm" onClick={onBack}>
              ← Back
            </button>
            <span className="badge">{isCustomer ? "Shop Ledger" : "Customer Ledger"}</span>
            {account.shareCode && !isCustomer && (
              <button
                type="button"
                className="btn btn-xs"
                onClick={() => onCopyCode(account.shareCode)}
                title="Copy Share Code"
              >
                Share Code: <strong>{account.shareCode}</strong>
              </button>
            )}
          </div>
          <h1 className="hero-title">{account.name}</h1>
          <p className="muted">
            {[account.phone, account.note].filter(Boolean).join(" • ") ||
              "Voice se entry bolein ya neeche Qty, Rate aur Total bhar kar save karein."}
          </p>
        </div>

        <div className="btn-row">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onOpenBill(account.id, currentMonth)}
          >
            Monthly Bill
          </button>
        </div>
      </section>

      <section className="stats-grid stats-grid-4">
        <div className="stat-card">
          <span className="muted">Total Entries</span>
          <strong>{accountEntries.length}</strong>
        </div>
        <div className="stat-card">
          <span className="muted">{isCustomer ? "Total Purchases" : "Total Credit"}</span>
          <strong>{formatCurrency(totals.totalCredit)}</strong>
        </div>
        <div className="stat-card">
          <span className="muted">{isCustomer ? "Total Paid" : "Total Collected"}</span>
          <strong className="text-paid">{formatCurrency(totals.totalPaid)}</strong>
        </div>
        <div className="stat-card">
          <span className="muted">Net Balance</span>
          <strong className={summary.allBalance > 0 ? "text-danger" : "text-paid"}>
            {formatCurrency(summary.allBalance)}
          </strong>
        </div>
      </section>

      <section className="card">
        <div className="notes-header" style={{ flexWrap: "wrap", gap: 12 }}>
          <div>
            <label className="field" style={{ minWidth: 190 }}>
              <span>Voice Language</span>
              <select
                className="input"
                value={lang}
                onChange={(e) => onLangChange(e.target.value)}
              >
                {LANGUAGES.map((l) => (
                  <option key={l.value} value={l.value}>
                    {l.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <span className={`badge ${speech?.isListening ? "badge-debit" : ""}`}>
            {speech?.isListening ? "● Listening..." : "● Ready"}
          </span>
        </div>

        <div
          style={{
            display: "flex",
            gap: 10,
            flexWrap: "wrap",
            alignItems: "center",
            marginTop: 12,
          }}
        >
          <button
            type="button"
            className={`btn ${speech?.isListening ? "btn-danger" : "btn-primary"}`}
            onClick={speech?.toggle}
            disabled={!speech?.supported}
          >
            {speech?.isListening ? "Stop Mic" : "Speak Entry"}
          </button>

          <input
            className="input"
            style={{ flex: 1, minWidth: 220 }}
            placeholder='Bolein ya likhein: "5 kg atta 40 rupaye kilo" ya "5 kg chaval 100 rupay" ya "paid 500"'
            value={transcript}
            onChange={(e) => onTranscriptChange(e.target.value)}
          />
        </div>

        {speech?.interimText && (
          <div className="muted small-text" style={{ marginTop: 6 }}>
            Sun raha hai: <em>{speech.interimText}</em>
          </div>
        )}
        {speech?.error && (
          <div className="notice" role="alert" style={{ marginTop: 8 }}>
            {speech.error}
          </div>
        )}

        <form
          onSubmit={handleSaveEntry}
          style={{
            marginTop: 16,
            padding: 16,
            borderRadius: 12,
            border: "1px solid rgba(148, 163, 184, 0.25)",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 12,
              flexWrap: "wrap",
              gap: 8,
            }}
          >
            <strong>
              {transcript.trim() ? "Detected Table Row (Verify & Save)" : "Quick Add Row"}
            </strong>
            <span className={`badge ${entryType === "payment" ? "badge-paid" : "badge-debit"}`}>
              {entryType === "payment" ? "Paid / Jama" : "Credit / Udhaar"}
            </span>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))",
              gap: 12,
            }}
          >
            <label className="field">
              <span>Entry Type</span>
              <select
                className="input"
                value={entryType}
                onChange={(e) => {
                  const next = e.target.value;
                  setEntryType(next);
                  if (next === "payment") {
                    setQty("");
                    setUnitPrice("");
                  }
                }}
              >
                <option value="debit">Credit / Udhaar</option>
                <option value="payment">Payment / Jama</option>
              </select>
            </label>

            <label className="field">
              <span>Item / Kya Samaan</span>
              <input
                className="input"
                placeholder={entryType === "payment" ? "e.g., Cash Payment" : "e.g., Atta / Chaval"}
                value={item}
                onChange={(e) => setItem(e.target.value)}
                maxLength={80}
              />
            </label>

            <label className="field">
              <span>Quantity</span>
              <input
                className="input"
                placeholder={entryType === "payment" ? "—" : "e.g., 5 kg / 2 pcs"}
                value={qty}
                onChange={(e) => handleQtyChange(e.target.value)}
                disabled={entryType === "payment"}
                maxLength={30}
              />
            </label>

            <label className="field">
              <span>Rate / Per Item (₹)</span>
              <input
                className="input"
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                placeholder={entryType === "payment" ? "—" : "e.g., 40"}
                value={unitPrice}
                onChange={(e) => handleUnitPriceChange(e.target.value)}
                disabled={entryType === "payment"}
              />
            </label>

            <label className="field">
              <span>Total Price (₹) *</span>
              <input
                className="input"
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                placeholder="Enter total"
                value={amount}
                onChange={(e) => handleAmountChange(e.target.value)}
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

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 10,
              marginTop: 12,
            }}
          >
            <span className="muted small-text">
              {showCalcHint
                ? qtyInfo.isSubUnit
                  ? `Auto: ${qty} (${qtyInfo.factor} kg/L) × ₹${round2(parseFloat(unitPrice))} = ₹${round2(parseFloat(amount))}`
                  : `Auto: ${qtyInfo.rawNum}${qtyInfo.unit ? ` ${qtyInfo.unit}` : ""} × ₹${round2(parseFloat(unitPrice))} = ₹${round2(parseFloat(amount))}`
                : "Qty aur Rate dalne par Total apne aap banega (ya Total seedha likh dein)."}
            </span>

            <div className="btn-row">
              <button type="button" className="btn" onClick={handleClearForm}>
                Clear
              </button>
              <button type="submit" className="btn btn-primary" disabled={!canSave}>
                Save to Table
              </button>
            </div>
          </div>
        </form>
      </section>

      <section className="card">
        <div className="notes-header" style={{ flexWrap: "wrap", gap: 10 }}>
          <div className="notes-title">
            <h2>Ledger Table</h2>
            <span className="badge">{visibleEntries.length}</span>
          </div>

          <div className="btn-row" style={{ flexWrap: "wrap" }}>
            <input
              className="input"
              style={{ maxWidth: 200 }}
              placeholder="Search item..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <select
              className="input"
              style={{ maxWidth: 180 }}
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
            >
              <option value="all">All Months</option>
              {availableMonths.map((mk) => (
                <option key={mk} value={mk}>
                  {getMonthLabel(mk)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {visibleEntries.length === 0 ? (
          <div className="empty">
            Abhi is account mein koi entry nahi hai. Upar voice se bolein ya manually bhar kar{" "}
            <strong>Save to Table</strong> dabayein.
          </div>
        ) : (
          <div className="ledger-table-wrap">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Item</th>
                  <th>Qty</th>
                  <th className="num">Rate (₹)</th>
                  <th>Type</th>
                  <th className="num">Total (₹)</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleEntries.map((row) =>
                  editingId === row.id && editRow ? (
                    <tr key={row.id}>
                      <td>
                        <input
                          className="input"
                          type="date"
                          value={editRow.date}
                          onChange={(e) => updateEditField("date", e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          className="input"
                          value={editRow.item}
                          onChange={(e) => updateEditField("item", e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          className="input"
                          style={{ maxWidth: 90 }}
                          value={editRow.qty}
                          onChange={(e) => updateEditField("qty", e.target.value)}
                          disabled={editRow.type === "payment"}
                        />
                      </td>
                      <td>
                        <input
                          className="input"
                          style={{ maxWidth: 90 }}
                          type="number"
                          min="0"
                          step="any"
                          value={editRow.unitPrice}
                          onChange={(e) => updateEditField("unitPrice", e.target.value)}
                          disabled={editRow.type === "payment"}
                        />
                      </td>
                      <td>
                        <select
                          className="input"
                          value={editRow.type}
                          onChange={(e) => updateEditField("type", e.target.value)}
                        >
                          <option value="debit">Credit</option>
                          <option value="payment">Paid</option>
                        </select>
                      </td>
                      <td>
                        <input
                          className="input"
                          style={{ maxWidth: 100 }}
                          type="number"
                          min="0"
                          step="any"
                          value={editRow.amount}
                          onChange={(e) => updateEditField("amount", e.target.value)}
                        />
                      </td>
                      <td>
                        <div className="btn-row">
                          <button type="button" className="btn btn-xs btn-primary" onClick={saveEdit}>
                            Save
                          </button>
                          <button type="button" className="btn btn-xs" onClick={cancelEdit}>
                            Cancel
                          </button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    <tr key={row.id}>
                      <td>{formatDateShort(row.date)}</td>
                      <td>{row.item}</td>
                      <td>{row.qty || "-"}</td>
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
                      <td>
                        <div className="btn-row">
                          <button type="button" className="btn btn-xs" onClick={() => startEdit(row)}>
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-xs btn-danger-ghost"
                            onClick={() => onDeleteEntry(row.id)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}