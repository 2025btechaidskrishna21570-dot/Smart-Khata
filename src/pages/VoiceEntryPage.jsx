import { useEffect, useMemo, useRef, useState } from "react";
import { LANGUAGES, formatCurrency, formatDateShort } from "../utils/notesHelpers.js";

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

function escapeRegex(s) {
  return String(s || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeDigits(str) {
  const map = { "०": "0", "१": "1", "२": "2", "३": "3", "४": "4", "५": "5", "६": "6", "७": "7", "८": "8", "९": "9" };
  return String(str || "").replace(/[०-९]/g, (ch) => map[ch] || ch);
}

function normalizeUnit(u) {
  const raw = String(u || "").trim().toLowerCase();
  if (/^(kilo|kilogram|kg|किलो)$/.test(raw)) return "kg";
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

  text = text.replace(
    /(?<![a-zA-Z\u0900-\u097f])(?:do|दो)(?=\s+(?:kg|kilo|g|gm|gram|l|ltr|litre|liter|ml|pc|pcs|piece|pkt|packet|pack|bag|bori|box|bottle|dozen|darjan|rs\.?|rupay|rupaye|rupees|sau|sow|hazaar|hazar|किलो|ग्राम|लीटर|पीस|पैकेट|बोतल|दर्जन|रुपये|रुपए|रुपया|सौ|हजार|हज़ार))/giu,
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

function parseVoiceText(rawText, accounts) {
  const original = String(rawText || "").trim();
  if (!original) return null;

  let text = replaceNumberWords(original);
  let matchedAccountId = "";

  const sortedAccounts = [...(Array.isArray(accounts) ? accounts : [])]
    .filter((a) => a?.name && a.name.trim().length >= 2)
    .sort((a, b) => b.name.trim().length - a.name.trim().length);

  for (const acc of sortedAccounts) {
    const rx = new RegExp(
      `(?<![a-zA-Z\\u0900-\\u097f])${escapeRegex(acc.name.trim())}(?![a-zA-Z\\u0900-\\u097f])`,
      "iu"
    );
    if (rx.test(text)) {
      matchedAccountId = acc.id;
      text = text.replace(rx, " ");
      break;
    }
  }

  const isCreditWord = /\b(udhaar|udhar|credit|baki|baaki)\b|उधार|बाकी/iu.test(text);
  const isPaymentWord = /\b(paid|pay|jama|diya|diye|mila|mile|received|payment|vasool|chukaya|bhugtan)\b|जमा|दिया|दिये|मिला|मिले|चुकता|भुगतान|पेमेंट/iu.test(text);
  const type = isPaymentWord && !isCreditWord ? "payment" : "debit";

  let work = text;

  let qty = "";
  const qtyRegex = /(\d+(?:\.\d+)?)\s*(kg|kilo|kilogram|g|gm|gms|gram|grams|l|ltr|litre|liter|ml|pcs|pc|piece|pieces|packet|packets|pkt|pack|bag|bags|bori|box|bottle|dozen|darjan|किलो|ग्राम|लीटर|पीस|पैकेट|बोतल|दर्जन|डब्बा|बोरी)(?![a-zA-Z\u0900-\u097f])/iu;
  const qtyMatch = work.match(qtyRegex);
  if (qtyMatch) {
    qty = `${qtyMatch[1]} ${normalizeUnit(qtyMatch[2])}`;
    work = work.replace(qtyMatch[0], " ");
  }

  const unitWord = "(?:kilo|kilogram|kg|litre|liter|ltr|pc|pcs|piece|pieces|packet|packets|pkt|pack|dozen|darjan|bottle|bag|bori|box|each|unit|item|किलो|लीटर|पीस|पैकेट|दर्जन|बोतल|बोरी|डब्बा)";
  let rate = 0;
  const ratePatterns = [
    /(?:@|rate|bhav|dar|भाव|रेट|दर)\s*(?:₹|rs\.?)?\s*(\d+(?:\.\d+)?)(?:\s*(?:rs\.?|rupaye?|rupay|rupees?|₹|रुपये|रुपए|रुपया))?(?:\s*(?:per|prati|\/|प्रति)\s*[a-z\u0900-\u097f]+)?/iu,
    new RegExp(`(\\d+(?:\\.\\d+)?)\\s*(?:rs\\.?|rupaye?|rupay|rupees?|₹|रुपये|रुपए|रुपया)\\s*(?:(?:rate|bhav|रेट|भाव)|(?:per|prati|\\/|प्रति)\\s*${unitWord}?|${unitWord})`, "iu"),
    new RegExp(`(\\d+(?:\\.\\d+)?)\\s*(?:per|prati|\\/|प्रति)\\s*${unitWord}`, "iu"),
    /(\d+(?:\.\d+)?)\s*(?:rate|bhav|रेट|भाव)(?![a-zA-Z\u0900-\u097f])/iu,
  ];
  for (const rx of ratePatterns) {
    const rm = work.match(rx);
    if (rm) {
      rate = parseFloat(rm[1]);
      work = work.replace(rm[0], " ");
      break;
    }
  }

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

  if (!amount && !rate) {
    const nums = [...work.matchAll(/(\d+(?:\.\d+)?)/g)];
    if (nums.length > 0) {
      const last = nums[nums.length - 1];
      amount = parseFloat(last[1]);
      work = work.replace(last[0], " ");
    }
  }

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
    matchedAccountId,
    type,
    item,
    qty,
    unitPrice: rate > 0 ? String(round2(rate)) : "",
    amount: amount > 0 ? String(round2(amount)) : "",
  };
}

export default function VoiceEntryPage({
  user,
  ledger,
  lang,
  onLangChange,
  speech,
  transcript,
  onTranscriptChange,
  onCommitEntry,
  onOpenAccount,
}) {
  const isCustomer = user.role === "customer";

  const [selectedAccountId, setSelectedAccountId] = useState(
    () => ledger.accounts[0]?.id || "__new__"
  );
  const [newAccountName, setNewAccountName] = useState("");
  const [entryType, setEntryType] = useState("debit");
  const [item, setItem] = useState("");
  const [qty, setQty] = useState("");
  const [unitPrice, setUnitPrice] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayISO);

  const accountsRef = useRef(ledger.accounts);
  useEffect(() => {
    accountsRef.current = ledger.accounts;
  }, [ledger.accounts]);

  useEffect(() => {
    return () => {
      if (typeof onTranscriptChange === "function") onTranscriptChange("");
    };
  }, [onTranscriptChange]);

  useEffect(() => {
    if (!transcript || !transcript.trim()) return;
    const parsed = parseVoiceText(transcript, accountsRef.current);
    if (!parsed) return;
    if (parsed.matchedAccountId) {
      setSelectedAccountId(parsed.matchedAccountId);
    }
    setEntryType(parsed.type);
    if (parsed.item) setItem(parsed.item);
    setQty(parsed.qty);
    setUnitPrice(parsed.unitPrice);
    setAmount(parsed.amount);
  }, [transcript]);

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

  const handleClear = () => {
    if (speech?.isListening) speech.stop();
    setItem("");
    setQty("");
    setUnitPrice("");
    setAmount("");
    setEntryType("debit");
    setDate(todayISO());
    setNewAccountName("");
    onTranscriptChange("");
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (speech?.isListening) speech.stop();
    const totalNum = parseFloat(amount);
    if (!Number.isFinite(totalNum) || totalNum <= 0) return;

    const isNew = selectedAccountId === "__new__";
    if (isNew && newAccountName.trim().length < 2) return;

    const ok = onCommitEntry({
      accountId: isNew ? "" : selectedAccountId,
      newAccountName: isNew ? newAccountName.trim() : "",
      date: date || todayISO(),
      item: item.trim() || (entryType === "payment" ? "Payment Received" : "Item"),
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
      if (isNew) {
        setNewAccountName("");
        setSelectedAccountId("");
      }
      onTranscriptChange("");
    }
  };

  const recentEntries = useMemo(() => {
    return [...ledger.entries]
      .sort(
        (a, b) =>
          (b.date || "").localeCompare(a.date || "") ||
          (b.createdAt || "").localeCompare(a.createdAt || "")
      )
      .slice(0, 8);
  }, [ledger.entries]);

  const getAccountName = (id) =>
    ledger.accounts.find((a) => a.id === id)?.name || "Unknown";

  const isNewAccount = selectedAccountId === "__new__";
  const hasValidAccount = isNewAccount
    ? newAccountName.trim().length >= 2
    : Boolean(selectedAccountId);
  const canSave = hasValidAccount && Number.isFinite(parseFloat(amount)) && parseFloat(amount) > 0;

  const qtyInfo = extractQtyFactor(qty);
  const showCalcHint =
    entryType === "debit" &&
    qtyInfo.factor > 0 &&
    parseFloat(unitPrice) > 0 &&
    parseFloat(amount) > 0;

  return (
    <div className="page-stack">
      <section className="card">
        <div className="notes-header" style={{ flexWrap: "wrap", gap: 12 }}>
          <div>
            <h1 style={{ margin: 0 }}>Voice Entry</h1>
            <p className="muted small-text" style={{ marginTop: 4 }}>
              Account chunein (ya naya naam likhein), voice se bolein, aur Qty × Rate se automatic total banayein.
            </p>
          </div>
          <div className="btn-row" style={{ alignItems: "center" }}>
            <select
              className="input"
              style={{ minWidth: 170 }}
              value={lang}
              onChange={(e) => onLangChange(e.target.value)}
            >
              {LANGUAGES.map((l) => (
                <option key={l.value} value={l.value}>
                  {l.label}
                </option>
              ))}
            </select>
            <span className={`badge ${speech?.isListening ? "badge-debit" : ""}`}>
              {speech?.isListening ? "● Listening..." : "● Ready"}
            </span>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: 10,
            flexWrap: "wrap",
            alignItems: "center",
            marginTop: 14,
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
            placeholder='Bolein ya likhein: "Ashok 5 kg atta 40 rupaye kilo" ya "5 kg atta paanch rupay"'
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
          onSubmit={handleSave}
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
            <strong>{transcript.trim() ? "Detected Table Row (Verify & Save)" : "Add Ledger Entry"}</strong>
            <span className={`badge ${entryType === "payment" ? "badge-paid" : "badge-debit"}`}>
              {entryType === "payment" ? "Paid / Jama" : "Credit / Udhaar"}
            </span>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
              gap: 12,
              marginBottom: 12,
            }}
          >
            <label className="field">
              <span>{isCustomer ? "Select Shop *" : "Select Customer *"}</span>
              <select
                className="input"
                value={selectedAccountId}
                onChange={(e) => {
                  setSelectedAccountId(e.target.value);
                  if (e.target.value !== "__new__") setNewAccountName("");
                }}
              >
                <option value="">-- Choose account --</option>
                {ledger.accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name}
                  </option>
                ))}
                <option value="__new__">
                  {isCustomer ? "+ Create New Shop" : "+ Create New Account"}
                </option>
              </select>
            </label>

            {isNewAccount && (
              <label className="field">
                <span>{isCustomer ? "New Shop Name *" : "New Customer Name *"}</span>
                <input
                  className="input"
                  placeholder={isCustomer ? "e.g., Sharma Store" : "e.g., Ashok"}
                  value={newAccountName}
                  onChange={(e) => setNewAccountName(e.target.value)}
                  maxLength={60}
                  required
                />
              </label>
            )}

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
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
              gap: 12,
            }}
          >
            <label className="field">
              <span>Item / Kya Samaan</span>
              <input
                className="input"
                placeholder={entryType === "payment" ? "e.g., Cash Payment" : "e.g., Atta / Sugar"}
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
              <button type="button" className="btn" onClick={handleClear}>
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
        <div className="notes-header">
          <div className="notes-title">
            <h2>Recent Entries</h2>
            <span className="badge">{recentEntries.length}</span>
          </div>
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
                  <th className="num">Rate (₹)</th>
                  <th>Type</th>
                  <th className="num">Total (₹)</th>
                </tr>
              </thead>
              <tbody>
                {recentEntries.map((row) => (
                  <tr key={row.id}>
                    <td>{formatDateShort(row.date)}</td>
                    <td>
                      <button
                        type="button"
                        className="link-btn"
                        onClick={() => onOpenAccount(row.accountId)}
                      >
                        {getAccountName(row.accountId)}
                      </button>
                    </td>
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
          </div>
        )}
      </section>
    </div>
  );
}