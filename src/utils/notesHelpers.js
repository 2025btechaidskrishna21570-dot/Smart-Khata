export const STORAGE_KEY = "voice_notes_saved_v1";
export const THEME_KEY = "voice_notes_theme_v1";
export const LANG_KEY = "voice_notes_lang_v1";

export const CATEGORIES = ["General", "Store / Accounts", "Personal", "Work", "Study"];
export const FILTER_OPTIONS = ["All", "Pinned", ...CATEGORIES];
export const LANGUAGES = [
  // Default / Common
  { value: "hi-IN", label: "Hindi / Hinglish (हिन्दी)" },
  { value: "en-IN", label: "English (India)" },
  { value: "en-US", label: "English (US)" },
  { value: "en-GB", label: "English (UK)" },

  // Indian & South Asian Regional Languages
  { value: "mr-IN", label: "Marathi (मराठी)" },
  { value: "gu-IN", label: "Gujarati (ગુજરાતી)" },
  { value: "pa-Guru-IN", label: "Punjabi (ਪੰਜਾਬੀ)" },
  { value: "bn-IN", label: "Bengali - India (বাংলা)" },
  { value: "bn-BD", label: "Bengali - Bangladesh (বাংলা)" },
  { value: "te-IN", label: "Telugu (తెలుగు)" },
  { value: "ta-IN", label: "Tamil (தமிழ்)" },
  { value: "kn-IN", label: "Kannada (ಕನ್ನಡ)" },
  { value: "ml-IN", label: "Malayalam (മലയാളം)" },
  { value: "ur-IN", label: "Urdu - India (اردو)" },
  { value: "ur-PK", label: "Urdu - Pakistan (اردو)" },
  { value: "or-IN", label: "Odia (ଓଡ଼ିଆ)" },
  { value: "as-IN", label: "Assamese (অসমীয়া)" },
  { value: "ne-NP", label: "Nepali (नेपाली)" },
  { value: "si-LK", label: "Sinhala (සිංහල)" },

  // International
  { value: "ar-SA", label: "Arabic (العربية)" },
  { value: "es-ES", label: "Spanish (Español)" },
  { value: "fr-FR", label: "French (Français)" },
  { value: "de-DE", label: "German (Deutsch)" },
  { value: "pt-BR", label: "Portuguese (Português)" },
  { value: "ru-RU", label: "Russian (Русский)" },
  { value: "ja-JP", label: "Japanese (日本語)" },
  { value: "zh-CN", label: "Chinese (中文)" },
];

export const normalizeCategory = (v) => {
  if (v === "Kirana / Hisaab") return "Store / Accounts";
  return CATEGORIES.includes(v) ? v : "General";
};

export const generateId = () =>
  window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;

export const countWords = (text) => {
  const s = String(text || "").trim();
  return s ? s.split(/\s+/).length : 0;
};

export const parseTags = (raw) =>
  String(raw || "").split(",").map((t) => t.trim().replace(/^#/, "")).filter(Boolean).slice(0, 8);

export function formatTime(iso) {
  try {
    return new Date(iso).toLocaleString("en-IN", {
      day: "2-digit", month: "short", year: "numeric",
      hour: "2-digit", minute: "2-digit", hour12: true,
    });
  } catch {
    return String(iso || "");
  }
}

export function formatDateShort(dateStr) {
  try {
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      const [y, m, d] = dateStr.split("-").map(Number);
      return new Date(y, m - 1, d).toLocaleDateString("en-IN", {
        day: "2-digit", month: "short", year: "numeric",
      });
    }
    return new Date(dateStr).toLocaleDateString("en-IN", {
      day: "2-digit", month: "short", year: "numeric",
    });
  } catch {
    return String(dateStr || "");
  }
}

export function formatCurrency(amount) {
  const n = Number(amount || 0);
  if (!Number.isFinite(n)) return "₹0";
  const isWhole = Math.abs(n - Math.round(n)) < 0.005;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(n);
}

export const readStorage = (k) => { try { return window.localStorage.getItem(k); } catch { return null; } };
export const writeStorage = (k, v) => { try { window.localStorage.setItem(k, v); return true; } catch { return false; } };

export async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const el = document.createElement("textarea");
      el.value = text;
      el.style.position = "fixed";
      el.style.opacity = "0";
      document.body.appendChild(el);
      el.select();
      const ok = document.execCommand("copy");
      el.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

export function downloadTextFile(content, filename, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

const today = () => new Date().toISOString().slice(0, 10);

export function exportNotesAsTxt(notes) {
  const body = notes.map((n, i) => {
    const head = `${i + 1}. [${n.category}]${n.pinned ? " [PINNED]" : ""} ${formatTime(n.createdAt)}`;
    const title = n.title ? `Title: ${n.title}\n` : "";
    const tags = n.tags?.length ? `Tags: ${n.tags.map((t) => `#${t}`).join(" ")}\n` : "";
    return `${head}\n${title}${tags}${n.text}\n`;
  }).join("\n");
  downloadTextFile(
    `Voice Notes (${notes.length})\n${"=".repeat(36)}\n\n${body}`,
    `dukandhar-notes-${today()}.txt`,
    "text/plain;charset=utf-8"
  );
}

export function exportNotesAsJson(notes) {
  downloadTextFile(
    JSON.stringify({ exportedAt: new Date().toISOString(), notes }, null, 2),
    `dukandhar-notes-${today()}.json`,
    "application/json;charset=utf-8"
  );
}