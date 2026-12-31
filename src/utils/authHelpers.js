import { STORAGE_KEY, generateId, normalizeCategory, readStorage, writeStorage } from "./notesHelpers.js";

const PROFILES_KEY = "dukandhar_profiles_v1";
const ACCOUNTS_KEY = "dukandhar_local_accounts_v1";
const USER_NOTES_PREFIX = "dukandhar_notes_user_";
const DEMO_SESSION_KEY = "dukandhar_demo_session_v1";
const ACTIVE_SESSION_KEY = "dukandhar_active_session_v1";

const PIN_ITERATIONS = 100000;
const OTP_ITERATIONS = 10000;
const MAX_PIN_ATTEMPTS = 5;
const LOCKOUT_MS = 2 * 60 * 1000; // 2 minutes
const OTP_TTL_MS = 2 * 60 * 1000; // 2 minutes
const MAX_OTP_ATTEMPTS = 3;
const MAX_OTP_RESENDS = 3;

const authListeners = new Set();
let pendingChallenge = null;

function readJson(key, fallback) {
  try {
    const raw = readStorage(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function getAllProfiles() {
  const data = readJson(PROFILES_KEY, {});
  return data && typeof data === "object" && !Array.isArray(data) ? data : {};
}

function saveProfile(uid, patch) {
  const all = getAllProfiles();
  all[uid] = { ...(all[uid] || {}), ...patch };
  return writeStorage(PROFILES_KEY, JSON.stringify(all));
}

function getAllAccounts() {
  const data = readJson(ACCOUNTS_KEY, {});
  return data && typeof data === "object" && !Array.isArray(data) ? data : {};
}

function saveAllAccounts(accounts) {
  return writeStorage(ACCOUNTS_KEY, JSON.stringify(accounts));
}

function normalizeRole(role) {
  return role === "customer" ? "customer" : "shopkeeper";
}

function bytesToHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(hex) {
  const clean = String(hex || "");
  if (clean.length % 2 !== 0) return new Uint8Array(0);
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function constantTimeEqual(a, b) {
  const strA = String(a || "");
  const strB = String(b || "");
  if (strA.length !== strB.length) return false;
  let diff = 0;
  for (let i = 0; i < strA.length; i += 1) {
    diff |= strA.charCodeAt(i) ^ strB.charCodeAt(i);
  }
  return diff === 0;
}

function getRandomBytes(length = 16) {
  const buf = new Uint8Array(length);
  if (typeof window === "undefined" || !window.crypto?.getRandomValues) {
    throw new Error("Aapke browser mein secure crypto support nahi mila. Chrome ya Edge use karein.");
  }
  window.crypto.getRandomValues(buf);
  return buf;
}

function generateSecureOtp() {
  if (typeof window === "undefined" || !window.crypto?.getRandomValues) {
    throw new Error("Secure OTP generate karne ke liye Chrome ya Edge browser use karein.");
  }
  const maxValid = 4294000000;
  const arr = new Uint32Array(1);
  let val;
  do {
    window.crypto.getRandomValues(arr);
    val = arr[0];
  } while (val >= maxValid);
  return String(val % 1000000).padStart(6, "0");
}

function generateChallengeId() {
  return `otp_${Date.now().toString(36)}_${bytesToHex(getRandomBytes(8))}`;
}

async function hashSecret(secret, saltHex, iterations = PIN_ITERATIONS) {
  const subtle = typeof window !== "undefined" ? window.crypto?.subtle : null;
  if (!subtle) {
    throw new Error("Secure hashing ke liye site http://localhost ya HTTPS par kholni zaroori hai.");
  }
  const encoder = new TextEncoder();
  const baseKey = await subtle.importKey(
    "raw",
    encoder.encode(String(secret)),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const derivedBits = await subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: hexToBytes(saltHex),
      iterations,
      hash: "SHA-256",
    },
    baseKey,
    256
  );
  return bytesToHex(new Uint8Array(derivedBits));
}

function readActiveSession() {
  try {
    const raw = window.sessionStorage.getItem(ACTIVE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.uid || !parsed?.phoneNumber) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeActiveSession(session) {
  try {
    window.sessionStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(session));
    window.sessionStorage.removeItem(DEMO_SESSION_KEY);
    return true;
  } catch {
    return false;
  }
}

function clearActiveSession() {
  try {
    window.sessionStorage.removeItem(ACTIVE_SESSION_KEY);
    window.sessionStorage.removeItem(DEMO_SESSION_KEY);
  } catch {
    /* ignore */
  }
}

function getActiveSessionFbUser() {
  const session = readActiveSession();
  if (!session) return null;
  const saved = getAllProfiles()[session.uid] || {};
  return {
    uid: session.uid,
    phoneNumber: session.phoneNumber,
    email: "",
    displayName: saved.ownerName || session.displayName || "User",
    emailVerified: true,
    role: normalizeRole(saved.role || session.role),
    providerData: [{ providerId: "phone" }],
  };
}

function notifyAuthListeners(fbUser) {
  authListeners.forEach((cb) => {
    try {
      cb(fbUser);
    } catch {
      /* ignore */
    }
  });
}

function migrateLegacyNotesIfAny(uid) {
  const existing = readJson(`${USER_NOTES_PREFIX}${uid}`, null);
  if (Array.isArray(existing) && existing.length > 0) return;
  const legacy = readJson(STORAGE_KEY, []);
  if (Array.isArray(legacy) && legacy.length > 0) {
    saveUserNotes(uid, legacy);
    try { window.localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
  }
}

function migrateDemoNotesForFirstAccount(uid) {
  const existing = readJson(`${USER_NOTES_PREFIX}${uid}`, null);
  if (Array.isArray(existing) && existing.length > 0) return;
  const demoNotes = readJson(`${USER_NOTES_PREFIX}demo_local_user`, []);
  if (Array.isArray(demoNotes) && demoNotes.length > 0) {
    saveUserNotes(uid, demoNotes);
  }
}

export function normalizeEmail(raw) {
  return String(raw || "").trim().toLowerCase();
}

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function formatPhoneE164(raw) {
  const cleaned = String(raw || "").replace(/[\s\-()]/g, "");
  if (/^\d{10}$/.test(cleaned)) return `+91${cleaned}`;
  if (/^0\d{10}$/.test(cleaned)) return `+91${cleaned.slice(1)}`;
  if (/^91\d{10}$/.test(cleaned)) return `+${cleaned}`;
  if (/^\+[1-9]\d{9,14}$/.test(cleaned)) return cleaned;
  return "";
}

export function isUserVerified(fbUser) {
  return Boolean(fbUser?.uid && (fbUser.phoneNumber || fbUser.emailVerified));
}

export function buildAppUser(fbUser) {
  if (!fbUser) return null;
  const profiles = getAllProfiles();
  const saved = profiles[fbUser.uid] || {};
  const role = normalizeRole(saved.role || fbUser.role);
  return {
    id: fbUser.uid,
    role,
    shopName: saved.shopName || (role === "customer" ? "My Personal Account" : "My Shop"),
    ownerName: saved.ownerName || fbUser.displayName || (role === "customer" ? "Customer" : "Shop Owner"),
    phone: saved.phone || fbUser.phoneNumber || "",
    identifier: fbUser.phoneNumber || saved.phone || fbUser.email || "",
    email: fbUser.email || "",
    phoneNumber: fbUser.phoneNumber || "",
    emailVerified: true,
    provider: "phone",
    isDemo: false,
  };
}

// Demo bypass disabled so the app always requires login
export function getDemoSessionUser() {
  return null;
}

export function startDemoSession() {
  clearActiveSession();
  return null;
}

export function clearDemoSession() {
  clearActiveSession();
}

export function clearRecaptcha() {
  pendingChallenge = null;
}

export function subscribeToAuth(callback) {
  authListeners.add(callback);
  callback(getActiveSessionFbUser());
  return () => {
    authListeners.delete(callback);
  };
}

export async function registerWithEmail() {
  return { ok: false, error: "Kripya Mobile Number + PIN aur OTP se account banayein." };
}

export async function loginWithEmail() {
  return { ok: false, error: "Kripya Mobile Number + PIN aur OTP se login karein." };
}

export async function resendVerificationEmail() {
  return { ok: false, error: "Email verification ab disabled hai. Mobile OTP use karein." };
}

export async function checkEmailVerified() {
  const fbUser = getActiveSessionFbUser();
  return { ok: Boolean(fbUser), verified: Boolean(fbUser), user: buildAppUser(fbUser) };
}

export async function startSignupOtp({ role = "shopkeeper", shopName, ownerName, phone, pin, confirmPin }) {
  const cleanRole = normalizeRole(role);
  const cleanShop = String(shopName || "").trim() || (cleanRole === "customer" ? "Personal Account" : "");
  const cleanOwner = String(ownerName || "").trim();
  const formattedPhone = formatPhoneE164(phone);
  const cleanPin = String(pin || "").trim();
  const cleanConfirm = String(confirmPin || "").trim();

  if (cleanRole === "shopkeeper" && cleanShop.length < 2) {
    return { ok: false, error: "Shop name kam se kam 2 characters ka hona chahiye." };
  }
  if (cleanOwner.length < 2) {
    return { ok: false, error: "Apna poora naam likhein (kam se kam 2 characters)." };
  }
  if (!formattedPhone) {
    return { ok: false, error: "Sahi 10-digit mobile number daalein (jaise 9876543210)." };
  }
  if (cleanPin.length < 4) {
    return { ok: false, error: "Security PIN / Password kam se kam 4 digits ya characters ka hona chahiye." };
  }
  if (cleanPin !== cleanConfirm) {
    return { ok: false, error: "Dono PIN / Password match nahi kar rahe." };
  }

  const accounts = getAllAccounts();
  if (accounts[formattedPhone]) {
    return { ok: false, error: "Yeh mobile number pehle se registered hai. Login tab se login karein." };
  }

  try {
    const pinSalt = bytesToHex(getRandomBytes(16));
    const pinHash = await hashSecret(cleanPin, pinSalt, PIN_ITERATIONS);
    const otpSalt = bytesToHex(getRandomBytes(16));
    const devOtp = generateSecureOtp();
    const otpHash = await hashSecret(devOtp, otpSalt, OTP_ITERATIONS);
    const challengeId = generateChallengeId();
    const expiresAt = Date.now() + OTP_TTL_MS;

    pendingChallenge = {
      challengeId,
      purpose: "signup",
      phone: formattedPhone,
      role: cleanRole,
      shopName: cleanShop,
      ownerName: cleanOwner,
      pinSalt,
      pinHash,
      iterations: PIN_ITERATIONS,
      otpSalt,
      otpHash,
      expiresAt,
      attemptsLeft: MAX_OTP_ATTEMPTS,
      resendCount: 0,
    };

    return {
      ok: true,
      confirmationResult: { challengeId, phone: formattedPhone },
      formattedPhone,
      devOtp,
      expiresAt,
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Account setup start nahi ho saka." };
  }
}

export async function requestLoginOtp({ phone, pin }) {
  const formattedPhone = formatPhoneE164(phone);
  const cleanPin = String(pin || "").trim();

  if (!formattedPhone) {
    return { ok: false, error: "Sahi 10-digit mobile number daalein (jaise 9876543210)." };
  }
  if (!cleanPin) {
    return { ok: false, error: "Apna PIN / Password daalein." };
  }

  const accounts = getAllAccounts();
  const account = accounts[formattedPhone];
  if (!account) {
    return { ok: false, error: "Is mobile number ka account nahi mila. Pehle Sign Up tab se account banayein." };
  }

  const now = Date.now();
  const lockedUntil = Number(account.lockedUntil || 0);
  if (lockedUntil > now) {
    const secs = Math.ceil((lockedUntil - now) / 1000);
    return {
      ok: false,
      error: `Bahut galat attempts ho gaye. Security ke liye ${secs} second baad dubara try karein.`,
    };
  }

  try {
    const candidateHash = await hashSecret(cleanPin, account.pinSalt, Number(account.iterations || PIN_ITERATIONS));
    if (!constantTimeEqual(candidateHash, account.pinHash)) {
      const nextAttempts = Number(account.failedAttempts || 0) + 1;
      if (nextAttempts >= MAX_PIN_ATTEMPTS) {
        account.failedAttempts = 0;
        account.lockedUntil = Date.now() + LOCKOUT_MS;
        saveAllAccounts(accounts);
        return {
          ok: false,
          error: "5 baar galat PIN/Password dala gaya. Account 2 minute ke liye lock kar diya gaya hai.",
        };
      }
      account.failedAttempts = nextAttempts;
      account.lockedUntil = 0;
      saveAllAccounts(accounts);
      const left = MAX_PIN_ATTEMPTS - nextAttempts;
      return {
        ok: false,
        error: `Galat PIN / Password. ${left} attempt${left === 1 ? "" : "s"} baaki hain.`,
      };
    }

    // PIN verified -> reset lockout counter and issue 2nd-step OTP
    account.failedAttempts = 0;
    account.lockedUntil = 0;
    saveAllAccounts(accounts);

    const otpSalt = bytesToHex(getRandomBytes(16));
    const devOtp = generateSecureOtp();
    const otpHash = await hashSecret(devOtp, otpSalt, OTP_ITERATIONS);
    const challengeId = generateChallengeId();
    const expiresAt = Date.now() + OTP_TTL_MS;

    pendingChallenge = {
      challengeId,
      purpose: "login",
      phone: formattedPhone,
      otpSalt,
      otpHash,
      expiresAt,
      attemptsLeft: MAX_OTP_ATTEMPTS,
      resendCount: 0,
    };

    return {
      ok: true,
      confirmationResult: { challengeId, phone: formattedPhone },
      formattedPhone,
      devOtp,
      expiresAt,
    };
  } catch (err) {
    return { ok: false, error: err?.message || "PIN verify nahi ho saka." };
  }
}

export async function resendActiveOtp({ confirmationResult }) {
  if (!pendingChallenge || !confirmationResult || pendingChallenge.challengeId !== confirmationResult.challengeId) {
    return { ok: false, error: "Session expire ho gaya. Kripya wapas number aur PIN daalein." };
  }

  if (pendingChallenge.resendCount >= MAX_OTP_RESENDS) {
    pendingChallenge = null;
    return { ok: false, error: "OTP resend limit khatam ho gayi. Kripya dubara login/signup start karein." };
  }

  try {
    const otpSalt = bytesToHex(getRandomBytes(16));
    const devOtp = generateSecureOtp();
    const otpHash = await hashSecret(devOtp, otpSalt, OTP_ITERATIONS);
    const expiresAt = Date.now() + OTP_TTL_MS;

    pendingChallenge.otpSalt = otpSalt;
    pendingChallenge.otpHash = otpHash;
    pendingChallenge.expiresAt = expiresAt;
    pendingChallenge.attemptsLeft = MAX_OTP_ATTEMPTS;
    pendingChallenge.resendCount += 1;

    return {
      ok: true,
      confirmationResult: { challengeId: pendingChallenge.challengeId, phone: pendingChallenge.phone },
      formattedPhone: pendingChallenge.phone,
      devOtp,
      expiresAt,
    };
  } catch (err) {
    return { ok: false, error: err?.message || "Naya OTP nahi ban saka." };
  }
}

export async function sendPhoneOtp({ phone }) {
  const formattedPhone = formatPhoneE164(phone);
  if (!formattedPhone) {
    return { ok: false, error: "Sahi 10-digit mobile number daalein." };
  }
  return { ok: false, error: "Kripya updated Login screen se Mobile Number + PIN aur OTP use karein." };
}

export async function verifyPhoneOtp({ confirmationResult, otp }) {
  const cleanOtp = String(otp || "").trim();
  if (!/^\d{6}$/.test(cleanOtp)) {
    return { ok: false, error: "6-digit OTP daalein." };
  }
  if (!pendingChallenge || !confirmationResult || pendingChallenge.challengeId !== confirmationResult.challengeId) {
    return { ok: false, error: "OTP session expire ho gaya. Kripya wapas OTP mangwayein." };
  }
  if (Date.now() > pendingChallenge.expiresAt) {
    return { ok: false, error: "Yeh OTP expire ho gaya hai. Resend OTP par click karein." };
  }
  if (pendingChallenge.attemptsLeft <= 0 || !pendingChallenge.otpHash) {
    return { ok: false, error: "Galat OTP ki limit khatam ho gayi. Resend OTP par click karein." };
  }

  const snapshotId = pendingChallenge.challengeId;
  try {
    const candidateOtpHash = await hashSecret(cleanOtp, pendingChallenge.otpSalt, OTP_ITERATIONS);
    if (!pendingChallenge || pendingChallenge.challengeId !== snapshotId) {
      return { ok: false, error: "OTP session badal gaya. Kripya dubara try karein." };
    }

    if (!constantTimeEqual(candidateOtpHash, pendingChallenge.otpHash)) {
      pendingChallenge.attemptsLeft -= 1;
      if (pendingChallenge.attemptsLeft <= 0) {
        pendingChallenge.otpHash = "";
        return { ok: false, error: "3 baar galat OTP daala gaya. Ab Resend OTP dabayein." };
      }
      return {
        ok: false,
        error: `Galat OTP. ${pendingChallenge.attemptsLeft} attempt${pendingChallenge.attemptsLeft === 1 ? "" : "s"} baaki hain.`,
      };
    }

    const challenge = pendingChallenge;
    const accounts = getAllAccounts();

    if (challenge.purpose === "signup") {
      if (accounts[challenge.phone]) {
        pendingChallenge = null;
        return { ok: false, error: "Yeh mobile number pehle se registered hai. Login tab se login karein." };
      }
      const isFirstAccount = Object.keys(accounts).length === 0;
      const uid = `local_${Date.now().toString(36)}_${bytesToHex(getRandomBytes(4))}`;

      accounts[challenge.phone] = {
        uid,
        phone: challenge.phone,
        role: challenge.role,
        pinSalt: challenge.pinSalt,
        pinHash: challenge.pinHash,
        hashAlgo: "PBKDF2-SHA256",
        iterations: challenge.iterations,
        failedAttempts: 0,
        lockedUntil: 0,
        createdAt: new Date().toISOString(),
      };

      if (!saveAllAccounts(accounts)) {
        return { ok: false, error: "Browser storage full ya blocked hai. Account save nahi hua." };
      }
      saveProfile(uid, {
        role: challenge.role,
        shopName: challenge.shopName,
        ownerName: challenge.ownerName,
        phone: challenge.phone,
      });

      migrateLegacyNotesIfAny(uid);
      if (isFirstAccount) {
        migrateDemoNotesForFirstAccount(uid);
      }

      if (!writeActiveSession({ uid, phoneNumber: challenge.phone, displayName: challenge.ownerName, role: challenge.role })) {
        return { ok: false, error: "Session start nahi ho saka. Browser storage settings check karein." };
      }

      pendingChallenge = null;
      const fbUser = getActiveSessionFbUser();
      notifyAuthListeners(fbUser);
      return { ok: true, user: buildAppUser(fbUser) };
    }

    // Login purpose
    const account = accounts[challenge.phone];
    if (!account) {
      pendingChallenge = null;
      return { ok: false, error: "Account nahi mila. Kripya dubara Sign Up karein." };
    }

    const profile = getAllProfiles()[account.uid] || {};
    const displayName = profile.ownerName || "User";
    const role = normalizeRole(profile.role || account.role);

    migrateLegacyNotesIfAny(account.uid);
    if (!writeActiveSession({ uid: account.uid, phoneNumber: account.phone, displayName, role })) {
      return { ok: false, error: "Session start nahi ho saka. Browser storage settings check karein." };
    }

    pendingChallenge = null;
    const fbUser = getActiveSessionFbUser();
    notifyAuthListeners(fbUser);
    return { ok: true, user: buildAppUser(fbUser) };
  } catch (err) {
    return { ok: false, error: err?.message || "OTP verify nahi ho saka." };
  }
}

export async function logoutUser() {
  clearRecaptcha();
  clearActiveSession();
  notifyAuthListeners(null);
}

export function updateUserProfile(userId, { shopName, ownerName, phone, role }) {
  const cleanRole = normalizeRole(role);
  const cleanShop = String(shopName || "").trim();
  const cleanOwner = String(ownerName || "").trim();
  const cleanPhone = String(phone || "").trim();
  if (cleanRole === "shopkeeper" && cleanShop.length < 2) {
    return { ok: false, error: "Shop name must be at least 2 characters long." };
  }
  if (cleanOwner.length < 2) {
    return { ok: false, error: "Name must be at least 2 characters long." };
  }

  if (
    !saveProfile(userId, {
      role: cleanRole,
      shopName: cleanShop || "Personal Account",
      ownerName: cleanOwner,
      phone: cleanPhone,
    })
  ) {
    return { ok: false, error: "Browser storage is full. Could not save changes." };
  }

  const active = readActiveSession();
  if (active && active.uid === userId) {
    writeActiveSession({
      ...active,
      displayName: cleanOwner,
      role: cleanRole,
    });
    return { ok: true, user: buildAppUser(getActiveSessionFbUser()) };
  }
  return {
    ok: true,
    user: {
      id: userId,
      role: cleanRole,
      shopName: cleanShop || "Personal Account",
      ownerName: cleanOwner,
      phone: cleanPhone,
      identifier: cleanPhone,
      email: "",
      phoneNumber: cleanPhone,
      emailVerified: true,
      provider: "phone",
      isDemo: false,
    },
  };
}

export function switchUserRole(user, nextRole) {
  if (!user) return { ok: false, error: "Not logged in." };
  const cleanRole = normalizeRole(nextRole);
  saveProfile(user.id, { role: cleanRole });

  const active = readActiveSession();
  if (active && active.uid === user.id) {
    writeActiveSession({ ...active, role: cleanRole });
    return { ok: true, user: buildAppUser(getActiveSessionFbUser()) };
  }
  return { ok: true, user: { ...user, role: cleanRole } };
}

export function loadUserNotes(userId) {
  if (!userId) return [];
  const parsed = readJson(`${USER_NOTES_PREFIX}${userId}`, []);
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter((n) => n && typeof n.text === "string")
    .map((n) => ({
      id: n.id || generateId(),
      title: typeof n.title === "string" ? n.title : "",
      text: n.text,
      category: normalizeCategory(n.category),
      tags: Array.isArray(n.tags) ? n.tags.filter((t) => typeof t === "string") : [],
      pinned: Boolean(n.pinned),
      lang: typeof n.lang === "string" ? n.lang : "hi-IN",
      createdAt: n.createdAt || new Date().toISOString(),
      updatedAt: n.updatedAt || null,
    }));
}

export function saveUserNotes(userId, notes) {
  if (!userId) return false;
  return writeStorage(`${USER_NOTES_PREFIX}${userId}`, JSON.stringify(notes));
}