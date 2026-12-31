// Smart Voice-to-Ledger Parser supporting Hindi (Devanagari), Hinglish, and English

const DEVANAGARI_DIGITS = {
  "०": "0", "१": "1", "२": "2", "३": "3", "४": "4",
  "५": "5", "६": "6", "७": "7", "८": "8", "९": "9",
};

const KNOWN_DEV_WORDS = {
  "रमेश": "Ramesh", "सुरेश": "Suresh", "महेश": "Mahesh", "दिनेश": "Dinesh",
  "राजेश": "Rajesh", "राजू": "Raju", "राहुल": "Rahul", "अमित": "Amit",
  "अजय": "Ajay", "विजय": "Vijay", "अनिल": "Anil", "सुनील": "Sunil",
  "मोहन": "Mohan", "सोहन": "Sohan", "रोहन": "Rohan", "रवि": "Ravi",
  "दीपक": "Deepak", "विकास": "Vikas", "संजय": "Sanjay", "मनोज": "Manoj",
  "गोपाल": "Gopal", "पवन": "Pawan", "कमल": "Kamal", "प्रकाश": "Prakash",
  "प्रदीप": "Pradeep", "कृष्णा": "Krishna", "कृष्ण": "Krishna", "राम": "Ram",
  "श्याम": "Shyam", "राकेश": "Rakesh", "मुकेश": "Mukesh", "नरेश": "Naresh",
  "हरीश": "Harish", "अशोक": "Ashok", "पंकज": "Pankaj", "नीरज": "Neeraj",
  "अंकित": "Ankit", "सुमित": "Sumit", "विशाल": "Vishal", "सचिन": "Sachin",
  "आकाश": "Akash", "अर्जुन": "Arjun", "करण": "Karan", "रोहित": "Rohit",
  "शर्मा": "Sharma", "गुप्ता": "Gupta", "वर्मा": "Verma", "जैन": "Jain",
  "अग्रवाल": "Agarwal", "यादव": "Yadav", "सिंह": "Singh", "शंकर": "Shankar",
  "स्टोर": "Store", "किराना": "Kirana", "जनरल": "General", "डेयरी": "Dairy",
  "मेडिकल": "Medical", "मार्केट": "Market", "शॉप": "Shop", "दुकान": "Shop",
  "ट्रेडर्स": "Traders", "भैया": "Bhaiya", "भाई": "Bhai", "जी": "Ji",
  "मार्ट": "Mart", "सुपरमार्केट": "Supermarket", "बेकरी": "Bakery",
};

const CHAR_MAP = {
  "अ": "a", "आ": "aa", "इ": "i", "ई": "ee", "उ": "u", "ऊ": "oo",
  "ऋ": "ri", "ए": "e", "ऐ": "ai", "ओ": "o", "औ": "au", "ऑ": "o",
  "क": "k", "ख": "kh", "ग": "g", "घ": "gh", "ङ": "n",
  "च": "ch", "छ": "chh", "ज": "j", "झ": "jh", "ञ": "n",
  "ट": "t", "ठ": "th", "ड": "d", "ढ": "dh", "ण": "n",
  "त": "t", "थ": "th", "द": "d", "ध": "dh", "न": "n",
  "प": "p", "फ": "ph", "ब": "b", "भ": "bh", "म": "m",
  "य": "y", "र": "r", "ल": "l", "व": "v", "श": "sh",
  "ष": "sh", "स": "s", "ह": "h", "क़": "q", "ख़": "kh",
  "ग़": "g", "ज़": "z", "ड़": "d", "ढ़": "dh", "फ़": "f",
};

const MATRA_MAP = {
  "ा": "a", "ि": "i", "ी": "i", "ु": "u", "ू": "u",
  "ृ": "ri", "े": "e", "ै": "ai", "ो": "o", "ौ": "au",
  "ॉ": "o", "ं": "n", "ँ": "n", "ः": "h", "्": "",
};

export function transliterateWord(word) {
  if (!word) return "";
  if (KNOWN_DEV_WORDS[word]) return KNOWN_DEV_WORDS[word];
  if (!/[\u0900-\u097F]/.test(word)) return word;
  let out = "";
  const chars = Array.from(word);
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const next = chars[i + 1];
    if (CHAR_MAP[ch]) {
      out += CHAR_MAP[ch];
      const isVowel = "अआइईउऊऋएऐओऔऑ".includes(ch);
      if (!isVowel && next !== "्" && !MATRA_MAP[next]) {
        // Basic schwa deletion at word end
        if (i < chars.length - 1) out += "a";
      }
    } else if (MATRA_MAP[ch] !== undefined) {
      out += MATRA_MAP[ch];
    } else if (DEVANAGARI_DIGITS[ch]) {
      out += DEVANAGARI_DIGITS[ch];
    } else if (ch !== "़") {
      out += ch;
    }
  }
  return out;
}

export function toEnglishTitle(text) {
  const tokens = String(text || "").trim().split(/\s+/).filter(Boolean);
  return tokens
    .map((t) => {
      const tr = transliterateWord(t);
      if (!tr) return "";
      if (/^[0-9]/.test(tr)) return tr;
      return tr.charAt(0).toUpperCase() + tr.slice(1).toLowerCase();
    })
    .filter(Boolean)
    .join(" ");
}

function normalizeForMatch(text) {
  return String(text || "")
    .trim()
    .split(/\s+/)
    .map((w) => transliterateWord(w))
    .join(" ")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const ITEM_DICTIONARY = [
  { keys: ["आटा", "आटे", "aata", "aate", "atta", "atte", "flour", "wheat flour", "gehu ka aata"], label: "Flour (Atta)" },
  { keys: ["चीनी", "शक्कर", "cheeni", "chini", "shakkar", "shakar", "sugar"], label: "Sugar" },
  { keys: ["चावल", "chawal", "rice"], label: "Rice" },
  { keys: ["दूध", "doodh", "dudh", "milk"], label: "Milk" },
  { keys: ["तेल", "सरसों का तेल", "रिफाइंड", "tel", "oil", "refined", "cooking oil"], label: "Cooking Oil" },
  { keys: ["घी", "ghee"], label: "Ghee" },
  { keys: ["दाल", "daal", "dal", "pulses"], label: "Pulses (Dal)" },
  { keys: ["नमक", "namak", "salt"], label: "Salt" },
  { keys: ["चाय", "चाय पत्ती", "chai", "chay", "chai patti", "tea"], label: "Tea" },
  { keys: ["कॉफी", "coffee"], label: "Coffee" },
  { keys: ["साबुन", "sabun", "soap"], label: "Soap" },
  { keys: ["शैंपू", "शैम्पू", "shampoo"], label: "Shampoo" },
  { keys: ["बिस्किट", "बिस्कुट", "biscuit", "biscuits"], label: "Biscuit" },
  { keys: ["ब्रेड", "bread"], label: "Bread" },
  { keys: ["मक्खन", "makkhan", "butter"], label: "Butter" },
  { keys: ["पनीर", "paneer"], label: "Paneer" },
  { keys: ["दही", "dahi", "curd"], label: "Curd" },
  { keys: ["प्याज", "प्याज़", "pyaz", "pyaaz", "onion"], label: "Onion" },
  { keys: ["आलू", "aloo", "aalu", "potato"], label: "Potato" },
  { keys: ["टमाटर", "tamatar", "tomato"], label: "Tomato" },
  { keys: ["हल्दी", "haldi", "turmeric"], label: "Turmeric" },
  { keys: ["मिर्च", "लाल मिर्च", "mirch", "chilli", "chili"], label: "Chilli Powder" },
  { keys: ["जीरा", "jeera", "cumin"], label: "Cumin (Jeera)" },
  { keys: ["धनिया", "dhaniya", "coriander"], label: "Coriander" },
  { keys: ["मसाला", "मसाले", "masala", "masale", "spices"], label: "Spices (Masala)" },
  { keys: ["मैदा", "maida"], label: "Refined Flour (Maida)" },
  { keys: ["बेसन", "besan"], label: "Gram Flour (Besan)" },
  { keys: ["सूजी", "suji", "rava"], label: "Semolina (Suji)" },
  { keys: ["मैगी", "नूडल्स", "maggi", "noodles"], label: "Maggi Noodles" },
  { keys: ["अंडा", "अंडे", "anda", "ande", "egg", "eggs"], label: "Eggs" },
  { keys: ["पानी", "paani", "pani", "water"], label: "Water" },
  { keys: ["कोल्ड ड्रिंक", "cold drink", "soda"], label: "Cold Drink" },
  { keys: ["डिटर्जेंट", "सर्फ", "surf", "detergent"], label: "Detergent" },
  { keys: ["टूथपेस्ट", "पेस्ट", "colgate", "toothpaste"], label: "Toothpaste" },
  { keys: ["चॉकलेट", "chocolate"], label: "Chocolate" },
  { keys: ["चिप्स", "chips"], label: "Chips" },
  { keys: ["पोहा", "poha"], label: "Poha" },
  { keys: ["नमकीन", "namkeen", "bhujia"], label: "Namkeen" },
  { keys: ["गेहूं", "गेहूँ", "gehu", "wheat"], label: "Wheat" },
  { keys: ["सामान", "राशन", "saman", "rashan", "ration", "grocery", "groceries"], label: "Grocery Items" },
];

const ITEM_LOOKUP = new Map();
for (const entry of ITEM_DICTIONARY) {
  for (const k of entry.keys) {
    ITEM_LOOKUP.set(k.toLowerCase(), entry.label);
    ITEM_LOOKUP.set(normalizeForMatch(k), entry.label);
  }
}

const NUMBER_WORDS = {
  "आधा": "0.5", "आधे": "0.5", "half": "0.5", "aadha": "0.5",
  "डेढ़": "1.5", "डेढ": "1.5", "ढाई": "2.5",
  "एक": "1", "ek": "1", "one": "1",
  "दो": "2", "two": "2",
  "तीन": "3", "teen": "3", "three": "3",
  "चार": "4", "char": "4", "chaar": "4", "four": "4",
  "पांच": "5", "पाँच": "5", "panch": "5", "paanch": "5", "five": "5",
  "छह": "6", "छः": "6", "chhe": "6", "six": "6",
  "सात": "7", "saat": "7", "seven": "7",
  "आठ": "8", "aath": "8", "eight": "8",
  "नौ": "9", "nau": "9", "nine": "9",
  "दस": "10", "das": "10", "ten": "10",
  "पंद्रह": "15", "पन्द्रह": "15", "fifteen": "15",
  "बीस": "20", "bees": "20", "twenty": "20",
  "पच्चीस": "25", "pachis": "25", "twenty five": "25",
  "तीस": "30", "tees": "30", "thirty": "30",
  "चालीस": "40", "chalis": "40", "forty": "40",
  "पचास": "50", "pachaas": "50", "pachas": "50", "fifty": "50",
  "सौ": "100", "sau": "100", "hundred": "100",
  "हजार": "1000", "हज़ार": "1000", "hazaar": "1000", "hazar": "1000", "thousand": "1000",
};

const UNIT_CANONICAL = [
  { unit: "kg", tokens: ["kilograms", "kilogram", "kilos", "kilo", "kg", "kgs", "किलोग्राम", "किग्रा", "किलो"] },
  { unit: "g", tokens: ["grams", "gram", "gms", "gm", "g", "ग्राम"] },
  { unit: "L", tokens: ["litres", "liters", "litre", "liter", "ltrs", "ltr", "l", "लीटर"] },
  { unit: "ml", tokens: ["ml", "मिली"] },
  { unit: "pkt", tokens: ["packets", "packet", "pkts", "pkt", "पैकेट"] },
  { unit: "pcs", tokens: ["pieces", "piece", "pcs", "pc", "नग", "पीस"] },
  { unit: "bag", tokens: ["bags", "bag", "bori", "बोरी"] },
  { unit: "box", tokens: ["boxes", "box", "dibba", "dibbe", "डिब्बा", "डिब्बे"] },
  { unit: "dozen", tokens: ["dozen", "dozens", "darjan", "दर्जन"] },
  { unit: "bottle", tokens: ["bottles", "bottle", "botal", "बोतल"] },
  { unit: "pouch", tokens: ["pouches", "pouch", "पाउच"] },
];

const ALL_UNIT_TOKENS = UNIT_CANONICAL
  .flatMap((u) => u.tokens.map((t) => ({ token: t, unit: u.unit })))
  .sort((a, b) => b.token.length - a.token.length);

function escapeReg(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const UNIT_REGEX = new RegExp(
  `(\\d+(?:\\.\\d{1,2})?)\\s*(${ALL_UNIT_TOKENS.map((u) => escapeReg(u.token)).join("|")})(?=$|[\\s,.;:!?])`,
  "i"
);

const UNIT_MAP = new Map(ALL_UNIT_TOKENS.map((u) => [u.token.toLowerCase(), u.unit]));

const STRONG_PAYMENT_WORDS = [
  "jama", "paid", "payment", "pay", "received", "settled", "clear", "cleared",
  "जमा", "भुगतान", "पेमेंट", "प्राप्त", "चुकाया", "चुकाए", "चुकता",
];

const CONTEXT_PAYMENT_WORDS = [
  "diya", "diye", "de diya", "de diye", "mila", "mile", "wapas", "waapas", "returned",
  "दिया", "दिए", "दे दिया", "दे दिए", "मिला", "मिले", "वापस",
];

const CONNECTOR_WORDS = new Set([
  "ke", "ki", "ka", "ko", "ne", "se", "par", "pe", "me", "mein", "and", "or",
  "for", "from", "to", "of", "the", "a", "an", "hua", "hui", "hue", "hai", "hain",
  "tha", "the", "thi", "liya", "liye", "khareeda", "kharida", "bought", "took",
  "purchased", "added", "add", "entry", "bill", "total", "rupaye", "rupee", "rupees",
  "rs", "inr", "udhaar", "udhar", "credit", "due", "jama", "paid", "pay", "payment",
  "received", "diya", "diye", "mila", "mile", "de", "kar", "kiye", "kiya", "wala", "wali",
  "के", "की", "का", "को", "ने", "से", "पर", "में", "और", "हुआ", "हुई", "हुए",
  "है", "हैं", "था", "थी", "थे", "लिया", "लिए", "खरीदा", "रुपए", "रुपये", "रुपया",
  "रु", "उधार", "जमा", "दिया", "दिए", "दे", "किए", "किया", "भुगतान", "पेमेंट",
  "मिला", "मिले", "वाला", "वाली", "टोटल", "बिल",
]);

function normalizeTextDigits(raw) {
  let s = String(raw || "");
  for (const [dv, en] of Object.entries(DEVANAGARI_DIGITS)) {
    s = s.split(dv).join(en);
  }
  // Remove commas inside numbers like 1,200
  s = s.replace(/(\d),(\d)/g, "$1$2");
  // Normalize "/-" suffix on rupee amounts
  s = s.replace(/(\d)\s*\/-(?=$|[\s,.;:!?])/g, "$1");
  return s.replace(/\s+/g, " ").trim();
}

function replaceSpokenNumbers(text) {
  const unitTokenSet = new Set(ALL_UNIT_TOKENS.map((u) => u.token.toLowerCase()));
  const currencyAfterSet = new Set([
    "rupaye", "rupee", "rupees", "rs", "inr", "रुपए", "रुपये", "रुपया", "रु", "₹",
  ]);
  const tokens = text.split(" ");
  const out = [];
  for (let i = 0; i < tokens.length; i++) {
    const raw = tokens[i];
    const clean = raw.toLowerCase().replace(/[.,!?]/g, "");
    const nextClean = (tokens[i + 1] || "").toLowerCase().replace(/[.,!?]/g, "");
    const mapped = NUMBER_WORDS[clean];
    if (mapped && (unitTokenSet.has(nextClean) || currencyAfterSet.has(nextClean) || /^[\u0900-\u097F]+$/.test(clean))) {
      // Combine "5" + "सौ" => "500"
      if (mapped === "100" && out.length > 0 && /^\d+$/.test(out[out.length - 1])) {
        out[out.length - 1] = String(Number(out[out.length - 1]) * 100);
      } else if (mapped === "1000" && out.length > 0 && /^\d+$/.test(out[out.length - 1])) {
        out[out.length - 1] = String(Number(out[out.length - 1]) * 1000);
      } else {
        out.push(mapped);
      }
    } else {
      out.push(raw);
    }
  }
  return out.join(" ");
}

function extractBestAmount(text, qtyMatchText) {
  // 1. Explicit currency BEFORE number: ₹100, Rs 250, Rs. 500
  const beforeRe = /(?:₹|rs\.?|inr|रु\.?)\s*(\d+(?:\.\d{1,2})?)/i;
  const beforeMatch = text.match(beforeRe);
  if (beforeMatch) {
    return { amount: Number(beforeMatch[1]), raw: beforeMatch[0] };
  }

  // 2. Number followed by currency word: 100 rupaye, 500 रुपए, 250 rupees
  const afterRe = /(\d+(?:\.\d{1,2})?)\s*(?:₹|rs\.?|inr|rupaye|rupees|rupee|रुपए|रुपये|रुपया|रु\.?)(?=$|[\s,.;:!?])/i;
  const afterMatch = text.match(afterRe);
  if (afterMatch) {
    return { amount: Number(afterMatch[1]), raw: afterMatch[0] };
  }

  // 3. Fallback: remove qty phrase first, then take the last standalone number
  const withoutQty = qtyMatchText ? text.replace(qtyMatchText, " ") : text;
  const allNums = [...withoutQty.matchAll(/\b(\d+(?:\.\d{1,2})?)\b/g)];
  if (allNums.length > 0) {
    const last = allNums[allNums.length - 1];
    return { amount: Number(last[1]), raw: last[0] };
  }
  return { amount: 0, raw: "" };
}

function detectTransactionType(lowerText, hasQuantity, role) {
  for (const w of STRONG_PAYMENT_WORDS) {
    if (lowerText.includes(w)) return "payment";
  }
  const hasNe = /(?:^|\s)(ne|ने)(?:\s|$)/i.test(lowerText);
  const hasContextPay = CONTEXT_PAYMENT_WORDS.some((w) => lowerText.includes(w));
  if (hasContextPay) {
    if (!hasQuantity) return "payment";
    if (hasNe) return "payment";
    if (role === "customer" && !/(?:लिया|लिए|khareeda|kharida|bought|took)/i.test(lowerText)) {
      return "payment";
    }
  }
  return "debit";
}

function matchExistingAccount(text, accounts) {
  if (!Array.isArray(accounts) || accounts.length === 0) return null;
  const normText = normalizeForMatch(text);
  const lowerText = text.toLowerCase();

  // Sort longest name first so "Sharma General Store" beats "Sharma"
  const sorted = [...accounts].sort((a, b) => (b.name || "").length - (a.name || "").length);
  for (const acc of sorted) {
    if (!acc?.name) continue;
    const lowerName = acc.name.trim().toLowerCase();
    const normName = normalizeForMatch(acc.name);
    if (lowerName && lowerText.includes(lowerName)) {
      return { account: acc, matchedText: acc.name };
    }
    if (normName && normName.length >= 2 && (` ${normText} `).includes(` ${normName} `)) {
      return { account: acc, matchedText: null, normName };
    }
  }
  return null;
}

function stripMatchedAccountTokens(text, matchInfo) {
  if (!matchInfo) return text;
  if (matchInfo.matchedText) {
    const re = new RegExp(escapeReg(matchInfo.matchedText), "i");
    return text.replace(re, " ").replace(/\s+/g, " ").trim();
  }
  if (matchInfo.normName) {
    const targetWords = matchInfo.normName.split(" ");
    const origWords = text.split(" ");
    for (let i = 0; i <= origWords.length - targetWords.length; i++) {
      const sliceNorm = normalizeForMatch(origWords.slice(i, i + targetWords.length).join(" "));
      if (sliceNorm === matchInfo.normName) {
        origWords.splice(i, targetWords.length);
        return origWords.join(" ").replace(/\s+/g, " ").trim();
      }
    }
  }
  return text;
}

function extractNewAccountName(text) {
  // Pattern 1: "<name> ke/ki/ka/ne/ko/se ..."
  const connMatch = text.match(/^([^\d₹]{2,40}?)\s+(?:ke|ki|ka|ne|ko|se|के|की|का|ने|को|से)\s+/i);
  if (connMatch) {
    const candidate = connMatch[1].trim();
    const candidateClean = toEnglishTitle(candidate);
    if (candidateClean && candidateClean.length >= 2) {
      return { name: candidateClean, rawSlice: connMatch[0] };
    }
  }

  // Pattern 2: "paid 500 to <name>" / "gave 200 to <name>"
  const paidToMatch = text.match(/(?:to|को)\s+([^\d₹]{2,35}?)(?:\s+(?:₹|rs|inr|\d|rupaye|rupees|रुपए|रुपये|paid|jama)|$)/i);
  if (paidToMatch) {
    const candidateClean = toEnglishTitle(paidToMatch[1].trim());
    if (candidateClean && candidateClean.length >= 2) {
      return { name: candidateClean, rawSlice: paidToMatch[1] };
    }
  }

  // Pattern 3: words before first digit / ₹
  const beforeNum = text.match(/^([^\d₹]{2,35}?)\s+(?:₹|rs\.?|\d)/i);
  if (beforeNum) {
    const tokens = beforeNum[1].trim().split(/\s+/).filter((w) => !CONNECTOR_WORDS.has(w.toLowerCase()));
    // Exclude pure item words if user said "flour 100" without account name
    if (tokens.length >= 1) {
      const firstNorm = normalizeForMatch(tokens[0]);
      if (!ITEM_LOOKUP.has(firstNorm)) {
        const picked = tokens.slice(0, Math.min(tokens.length, 3)).join(" ");
        return { name: toEnglishTitle(picked), rawSlice: picked };
      }
    }
  }
  return { name: "", rawSlice: "" };
}

function cleanAndMapItem(remainder, type) {
  let s = String(remainder || "")
    .replace(/[₹.,;:!?()"/\-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Remove remaining standalone tokens that are connectors/numbers
  const tokens = s
    .split(" ")
    .map((t) => t.trim())
    .filter((t) => t && !CONNECTOR_WORDS.has(t.toLowerCase()) && !/^\d+(?:\.\d+)?$/.test(t));

  const joined = tokens.join(" ").trim();
  if (!joined) {
    return type === "payment" ? "Payment Received" : "Purchase Item";
  }

  // Check multi-word or single-word item dictionary
  const joinedLower = joined.toLowerCase();
  const joinedNorm = normalizeForMatch(joined);
  if (ITEM_LOOKUP.has(joinedLower)) return ITEM_LOOKUP.get(joinedLower);
  if (ITEM_LOOKUP.has(joinedNorm)) return ITEM_LOOKUP.get(joinedNorm);

  for (const t of tokens) {
    if (ITEM_LOOKUP.has(t.toLowerCase())) return ITEM_LOOKUP.get(t.toLowerCase());
    const tn = normalizeForMatch(t);
    if (ITEM_LOOKUP.has(tn)) return ITEM_LOOKUP.get(tn);
  }

  return toEnglishTitle(joined);
}

/**
 * Parses a Hindi / Hinglish / English voice sentence into a structured ledger row.
 */
export function parseVoiceLedgerEntry(rawText, accounts = [], options = {}) {
  const { lockedAccountId = "", role = "shopkeeper" } = options;
  const original = String(rawText || "").trim();
  if (!original) {
    return {
      rawText: "",
      matchedAccountId: lockedAccountId || "",
      accountName: "",
      isNewAccount: false,
      item: "",
      qty: "",
      amount: "",
      type: "debit",
      date: new Date().toISOString().slice(0, 10),
    };
  }

  let working = replaceSpokenNumbers(normalizeTextDigits(original));

  // 1. Account matching (locked account takes priority)
  let matchedAccountId = "";
  let accountName = "";
  let isNewAccount = false;

  if (lockedAccountId) {
    const locked = accounts.find((a) => a.id === lockedAccountId);
    if (locked) {
      matchedAccountId = locked.id;
      accountName = locked.name;
      // Still strip the account name if spoken inside locked account view
      const innerMatch = matchExistingAccount(working, [locked]);
      if (innerMatch) working = stripMatchedAccountTokens(working, innerMatch);
    }
  } else {
    const existingMatch = matchExistingAccount(working, accounts);
    if (existingMatch) {
      matchedAccountId = existingMatch.account.id;
      accountName = existingMatch.account.name;
      working = stripMatchedAccountTokens(working, existingMatch);
    } else {
      const detected = extractNewAccountName(working);
      if (detected.name) {
        accountName = detected.name;
        isNewAccount = true;
        if (detected.rawSlice) {
          working = working.replace(detected.rawSlice, " ").replace(/\s+/g, " ").trim();
        }
      }
    }
  }

  // 2. Quantity extraction
  let qty = "";
  let qtyRaw = "";
  const qtyMatch = working.match(UNIT_REGEX);
  if (qtyMatch) {
    const num = qtyMatch[1];
    const unitKey = qtyMatch[2].toLowerCase();
    const canonUnit = UNIT_MAP.get(unitKey) || unitKey;
    qty = `${num} ${canonUnit}`;
    qtyRaw = qtyMatch[0];
  }

  // 3. Amount extraction
  const { amount, raw: amountRaw } = extractBestAmount(working, qtyRaw);

  // 4. Transaction type detection
  const type = detectTransactionType(working.toLowerCase(), Boolean(qty), role);

  // 5. Remove qty and amount phrases from working text to isolate item name
  let itemRemainder = working;
  if (qtyRaw) itemRemainder = itemRemainder.replace(qtyRaw, " ");
  if (amountRaw) itemRemainder = itemRemainder.replace(amountRaw, " ");

  let item = cleanAndMapItem(itemRemainder, type);
  if (type === "payment" && item === "Purchase Item") {
    item = role === "customer" ? "Payment Paid" : "Payment Received";
  }

  return {
    rawText: original,
    matchedAccountId,
    accountName,
    isNewAccount,
    item,
    qty: type === "payment" && !qty ? "-" : qty || "1 pcs",
    amount: amount > 0 ? String(amount) : "",
    type,
    date: new Date().toISOString().slice(0, 10),
  };
}
