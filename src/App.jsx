import { createTranslator } from "./utils/translations.js";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Navbar from "./components/Navbar.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import AccountsPage from "./pages/AccountsPage.jsx";
import AccountDetailPage from "./pages/AccountDetailPage.jsx";
import VoiceEntryPage from "./pages/VoiceEntryPage.jsx";
import MonthlyBillPage from "./pages/MonthlyBillPage.jsx";
import NotesPage from "./pages/NotesPage.jsx";
import SettingsPage from "./pages/SettingsPage.jsx";
import useSpeechRecognition from "./hooks/useSpeechRecognition.js";
import {
  buildAppUser,
  getDemoSessionUser,
  isUserVerified,
  loadUserNotes,
  logoutUser,
  saveUserNotes,
  startDemoSession,
  subscribeToAuth,
  switchUserRole,
  updateUserProfile,
} from "./utils/authHelpers.js";
import {
  emptyLedger,
  exportFullLedgerBackup,
  fetchSharedAccountByCode,
  generateShareCode,
  loadUserLedger,
  publishSharedAccount,
  saveUserLedger,
  syncLinkedCustomerLedger,
} from "./utils/ledgerHelpers.js";
import {
  LANGUAGES, LANG_KEY, THEME_KEY,
  copyToClipboard, exportNotesAsJson, exportNotesAsTxt,
  generateId, normalizeCategory, parseTags, readStorage, writeStorage,
} from "./utils/notesHelpers.js";

function getHashRoute() {
  const raw = window.location.hash.replace(/^#/, "") || "/dashboard";
  return raw.startsWith("/") ? raw : `/${raw}`;
}

export default function App() {
  const [route, setRoute] = useState(getHashRoute);
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [pendingUser, setPendingUser] = useState(null);

  const [ledger, setLedger] = useState(emptyLedger);
  const [notes, setNotes] = useState([]);

  const [billTarget, setBillTarget] = useState({ accountId: "", monthKey: "" });
  const [isDark, setIsDark] = useState(() => readStorage(THEME_KEY) === "dark");
  const [lang, setLang] = useState(() => {
    const saved = readStorage(LANG_KEY);
    return LANGUAGES.some((l) => l.value === saved) ? saved : "hi-IN";
  });

  const t = useMemo(() => createTranslator(lang), [lang]);

  // Shared voice transcript for Voice Ledger Entry
  const [voiceTranscript, setVoiceTranscript] = useState("");

  // Notes editor state
  const [title, setTitle] = useState("");
  const [tags, setTags] = useState("");
  const [category, setCategory] = useState("Store / Accounts");
  const [noteText, setNoteText] = useState("");
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState("All");

  const [confirmState, setConfirmState] = useState(null);
  const [toast, setToast] = useState({ visible: false, message: "" });

  const textareaRef = useRef(null);
  const toastTimerRef = useRef(null);

  const showToast = useCallback((message) => {
    clearTimeout(toastTimerRef.current);
    setToast({ visible: true, message });
    toastTimerRef.current = setTimeout(() => setToast({ visible: false, message: "" }), 2800);
  }, []);

  const navigate = useCallback((nextPath) => {
    const clean = nextPath.startsWith("/") ? nextPath : `/${nextPath}`;
    if (window.location.hash !== `#${clean}`) {
      window.location.hash = clean;
    }
    setRoute(clean);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const loadWorkspace = useCallback((user) => {
    if (!user) {
      setLedger(emptyLedger());
      setNotes([]);
      return;
    }
    let loaded = loadUserLedger(user.id, user.role);
    if (user.role === "customer") {
      const synced = syncLinkedCustomerLedger(loaded);
      if (synced.changed) {
        loaded = synced.ledger;
        saveUserLedger(user.id, user.role, loaded);
      }
    }
    setLedger(loaded);
    setNotes(loadUserNotes(user.id));
  }, []);

  // Auth listener (checks Demo Session first, then Firebase/Local Auth)
  useEffect(() => {
    const demo = getDemoSessionUser();
    if (demo) {
      setCurrentUser(demo);
      loadWorkspace(demo);
      setAuthReady(true);
      return;
    }
    const unsub = subscribeToAuth((fbUser) => {
      if (!fbUser) {
        const activeDemo = getDemoSessionUser();
        if (activeDemo) {
          setCurrentUser(activeDemo);
          loadWorkspace(activeDemo);
        } else {
          setCurrentUser(null);
          setPendingUser(null);
          loadWorkspace(null);
        }
        setAuthReady(true);
        return;
      }
      const mapped = buildAppUser(fbUser);
      if (isUserVerified(fbUser)) {
        setPendingUser(null);
        setCurrentUser(mapped);
        loadWorkspace(mapped);
      } else {
        setCurrentUser(null);
        setPendingUser(mapped);
        loadWorkspace(null);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, [loadWorkspace]);

  useEffect(() => {
    const onHash = () => setRoute(getHashRoute());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    if (!authReady) return;
    const isValid =
      ["/dashboard", "/accounts", "/voice", "/bills", "/notes", "/settings"].includes(route) ||
      route.startsWith("/accounts/");
    if (!currentUser && route !== "/login") navigate("/login");
    if (currentUser && !isValid) navigate("/dashboard");
  }, [authReady, currentUser, route, navigate]);

  // Speech handler routes transcript to Notes page or Ledger Voice Input
  const onTranscript = useCallback((chunk) => {
    if (route === "/notes") {
      setNoteText((prev) => prev + (prev && !/\s$/.test(prev) ? " " : "") + chunk);
      requestAnimationFrame(() => {
        if (textareaRef.current) textareaRef.current.scrollTop = textareaRef.current.scrollHeight;
      });
    } else {
      setVoiceTranscript((prev) => (prev ? `${prev} ${chunk}` : chunk));
    }
  }, [route]);

  const speech = useSpeechRecognition(lang, onTranscript);

  useEffect(() => {
    document.body.classList.toggle("dark", isDark);
    writeStorage(THEME_KEY, isDark ? "dark" : "light");
  }, [isDark]);

  useEffect(() => { writeStorage(LANG_KEY, lang); }, [lang]);
  useEffect(() => () => clearTimeout(toastTimerRef.current), []);

  // Persist ledger & auto-publish share snapshots for shopkeeper accounts
  const persistLedger = useCallback((updater) => {
    if (!currentUser) return;
    setLedger((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      saveUserLedger(currentUser.id, currentUser.role, next);
      if (currentUser.role === "shopkeeper") {
        for (const acc of next.accounts) {
          if (acc.shareCode) {
            publishSharedAccount(currentUser, acc, next.entries);
          }
        }
      }
      return next;
    });
  }, [currentUser]);

  const persistNotes = useCallback((updater) => {
    if (!currentUser) return;
    setNotes((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      saveUserNotes(currentUser.id, next);
      return next;
    });
  }, [currentUser]);

  const handleStartDemo = (role) => {
    const demoUser = startDemoSession(role);
    setPendingUser(null);
    setCurrentUser(demoUser);
    loadWorkspace(demoUser);
    navigate("/dashboard");
    showToast(`Opened Demo as ${role === "customer" ? "Customer" : "Shopkeeper"}!`);
  };

  const handleAuthSuccess = (user, isSignup) => {
    setPendingUser(null);
    setCurrentUser(user);
    loadWorkspace(user);
    navigate("/dashboard");
    showToast(isSignup ? `Welcome, ${user.ownerName}!` : `Welcome back, ${user.ownerName}!`);
  };

  const handleLogout = async () => {
    if (speech.isListening) speech.stop();
    await logoutUser();
    setCurrentUser(null);
    setPendingUser(null);
    setLedger(emptyLedger());
    setNotes([]);
    setVoiceTranscript("");
    navigate("/login");
    showToast("You have been logged out.");
  };

  // Ledger actions
  const handleCreateAccount = ({ name, phone, note }) => {
    const cleanName = String(name || "").trim();
    if (cleanName.length < 2) {
      showToast("Please enter a valid account name.");
      return false;
    }
    const existing = ledger.accounts.find((a) => a.name.toLowerCase() === cleanName.toLowerCase());
    if (existing) {
      showToast("An account with this name already exists.");
      return false;
    }
    const newAcc = {
      id: generateId(),
      name: cleanName,
      phone: String(phone || "").trim(),
      note: String(note || "").trim(),
      shareCode: currentUser?.role === "shopkeeper" ? generateShareCode() : "",
      createdAt: new Date().toISOString(),
    };
    persistLedger((prev) => ({ ...prev, accounts: [newAcc, ...prev.accounts] }));
    showToast(`Created account: ${cleanName}`);
    return true;
  };

  const handleCommitEntry = (payload) => {
    let targetAccountId = payload.accountId;
    let newAccObj = null;

    if (!targetAccountId && payload.newAccountName) {
      const existing = ledger.accounts.find(
        (a) => a.name.toLowerCase() === payload.newAccountName.toLowerCase()
      );
      if (existing) {
        targetAccountId = existing.id;
      } else {
        newAccObj = {
          id: generateId(),
          name: payload.newAccountName,
          phone: "",
          note: "Auto-created from voice entry",
          shareCode: currentUser?.role === "shopkeeper" ? generateShareCode() : "",
          createdAt: new Date().toISOString(),
        };
        targetAccountId = newAccObj.id;
      }
    }

    if (!targetAccountId) {
      showToast("Please select or create an account first.");
      return false;
    }

    const newEntry = {
      id: generateId(),
      accountId: targetAccountId,
      date: payload.date,
      item: payload.item,
      qty: payload.qty,
      unitPrice: Number(payload.unitPrice) || 0,
      amount: Number(payload.amount),
      type: payload.type === "payment" ? "payment" : "debit",
      rawText: payload.rawText || "",
      createdAt: new Date().toISOString(),
    };

    persistLedger((prev) => ({
      accounts: newAccObj ? [newAccObj, ...prev.accounts] : prev.accounts,
      entries: [newEntry, ...prev.entries],
    }));

    const targetName = newAccObj?.name || ledger.accounts.find((a) => a.id === targetAccountId)?.name || "account";
    showToast(`Saved ₹${newEntry.amount} to ${targetName}'s table!`);
    return true;
  };

  const handleUpdateEntry = (updated) => {
    persistLedger((prev) => ({
      ...prev,
      entries: prev.entries.map((e) => (e.id === updated.id ? { ...e, ...updated } : e)),
    }));
    showToast("Ledger row updated!");
  };

  const handleDeleteEntry = (entryId) => {
    setConfirmState({
      title: "Delete this row?",
      message: "This transaction will be removed from the account table and monthly bill.",
      onConfirm: () => {
        persistLedger((prev) => ({ ...prev, entries: prev.entries.filter((e) => e.id !== entryId) }));
        showToast("Row deleted.");
      },
    });
  };

  const handleDeleteAccount = (acc) => {
    setConfirmState({
      title: `Delete "${acc.name}"?`,
      message: "This will permanently delete the account and all its table entries.",
      onConfirm: () => {
        persistLedger((prev) => ({
          accounts: prev.accounts.filter((a) => a.id !== acc.id),
          entries: prev.entries.filter((e) => e.accountId !== acc.id),
        }));
        if (route === `/accounts/${acc.id}`) navigate("/accounts");
        showToast("Account deleted.");
      },
    });
  };

  const handleLinkShopCode = (code) => {
    const snap = fetchSharedAccountByCode(code);
    if (!snap) {
      showToast("Share code not found in this browser. Ask the shopkeeper for the code or import their JSON bill.");
      return false;
    }
    const cleanCode = snap.shareCode.toUpperCase();
    const existing = ledger.accounts.find((a) => a.linkedShareCode === cleanCode);
    const accId = existing?.id || generateId();
    const linkedAcc = {
      id: accId,
      name: snap.shopName || "Linked Shop",
      phone: snap.shopPhone || "",
      note: `Linked via ${cleanCode}`,
      linkedShareCode: cleanCode,
      lastSyncedAt: snap.updatedAt,
      createdAt: existing?.createdAt || new Date().toISOString(),
    };
    const syncedEntries = (Array.isArray(snap.entries) ? snap.entries : []).map((e) => ({
      ...e,
      id: e.id || generateId(),
      accountId: accId,
      fromShopSync: true,
    }));
    persistLedger((prev) => {
      const localOnly = prev.entries.filter((e) => e.accountId === accId && !e.fromShopSync);
      return {
        accounts: existing
          ? prev.accounts.map((a) => (a.id === accId ? linkedAcc : a))
          : [linkedAcc, ...prev.accounts],
        entries: [...prev.entries.filter((e) => e.accountId !== accId), ...syncedEntries, ...localOnly],
      };
    });
    showToast(`Linked live ledger from ${linkedAcc.name}!`);
    return true;
  };

  const handleImportStatement = (rawJson) => {
    try {
      const parsed = JSON.parse(rawJson);
      if (parsed?.type === "dukandhar_account_statement" && Array.isArray(parsed.entries)) {
        const shopLabel = parsed.shopName || parsed.accountName || "Imported Shop";
        const accId = generateId();
        const newAcc = {
          id: accId,
          name: shopLabel,
          phone: parsed.accountPhone || "",
          note: "Imported statement JSON",
          createdAt: new Date().toISOString(),
        };
        const importedEntries = parsed.entries.map((e) => ({
          ...e,
          id: generateId(),
          accountId: accId,
          fromShopSync: true,
        }));
        persistLedger((prev) => ({
          accounts: [newAcc, ...prev.accounts],
          entries: [...importedEntries, ...prev.entries],
        }));
        showToast(`Imported ${importedEntries.length} rows from ${shopLabel}!`);
        return;
      }
      if (parsed?.type === "dukandhar_full_backup" && parsed?.ledger?.accounts) {
        persistLedger(parsed.ledger);
        showToast("Full ledger backup restored!");
        return;
      }
      showToast("Unrecognized JSON file format.");
    } catch {
      showToast("Could not read JSON file.");
    }
  };

  const handleCopyCode = async (code) => {
    const ok = await copyToClipboard(code);
    showToast(ok ? `Copied code: ${code}` : "Could not copy code.");
  };

  const handleOpenAccount = (id) => navigate(`/accounts/${id}`);
  const handleOpenBill = (accountId, monthKey = "") => {
    setBillTarget({ accountId, monthKey });
    navigate("/bills");
  };

  // Profile & Role switching
  const handleSaveProfile = (data) => {
    if (!currentUser) return { ok: false, error: "Not logged in." };
    const res = updateUserProfile(currentUser.id, data);
    if (res.ok) {
      setCurrentUser(res.user);
      showToast("Profile saved!");
    }
    return res;
  };

  const handleSwitchRole = (nextRole) => {
    if (!currentUser || currentUser.role === nextRole) return;
    const res = switchUserRole(currentUser, nextRole);
    if (res.ok) {
      setCurrentUser(res.user);
      loadWorkspace(res.user);
      setBillTarget({ accountId: "", monthKey: "" });
      setVoiceTranscript("");
      navigate("/dashboard");
      showToast(`Switched to ${nextRole === "customer" ? "Customer" : "Shopkeeper"} Mode!`);
    }
  };

  // Quick Voice Notes handlers
  const handleSaveNote = () => {
    if (speech.isListening) speech.stop();
    const cleaned = noteText.trim();
    if (!cleaned) return showToast("Please speak or type something first!");
    const data = { title: title.trim(), text: cleaned, category: normalizeCategory(category), tags: parseTags(tags), lang };
    if (editingNoteId) {
      persistNotes((prev) => prev.map((n) => (n.id === editingNoteId ? { ...n, ...data, updatedAt: new Date().toISOString() } : n)));
      setEditingNoteId(null);
      showToast("Note updated!");
    } else {
      persistNotes((prev) => [{ id: generateId(), ...data, pinned: false, createdAt: new Date().toISOString(), updatedAt: null }, ...prev]);
      showToast("Note saved!");
    }
    setTitle(""); setTags(""); setNoteText("");
  };

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...notes]
      .sort((a, b) => (Boolean(a.pinned) !== Boolean(b.pinned) ? (a.pinned ? -1 : 1) : new Date(b.createdAt) - new Date(a.createdAt)))
      .filter((n) => (activeFilter === "Pinned" ? n.pinned : activeFilter === "All" ? true : n.category === activeFilter))
      .filter((n) => !q || [n.title, n.text, n.category, ...(n.tags || [])].join(" ").toLowerCase().includes(q));
  }, [notes, activeFilter, searchQuery]);

  if (!authReady) {
    return (
      <div className="container">
        <div className="auth-loading muted">{t("loading")}</div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="container">
        <LoginPage
          t={t}
          pendingUser={pendingUser}
          onPendingVerification={(u) => { setCurrentUser(null); setPendingUser(u); showToast("Verification email sent!"); }}
          onAuthSuccess={handleAuthSuccess}
          onCancelVerification={() => setPendingUser(null)}
          onStartDemo={handleStartDemo}
          isDark={isDark}
          onToggleDark={() => setIsDark((d) => !d)}
        />
        {toast.visible && <div className="toast" role="status"><span>{toast.message}</span></div>}
      </div>
    );
  }

  const activeAccountId = route.startsWith("/accounts/") ? route.replace("/accounts/", "") : "";
  const activeAccount = activeAccountId ? ledger.accounts.find((a) => a.id === activeAccountId) : null;

  return (
    <div className="container">
      <Navbar
        t={t}
        route={route}
        onNavigate={navigate}
        shopName={currentUser.shopName}
        ownerName={currentUser.ownerName}
        role={currentUser.role}
        isDemo={currentUser.isDemo}
        isDark={isDark}
        onToggleDark={() => setIsDark((d) => !d)}
        onLogout={handleLogout}
        accountCount={ledger.accounts.length}
        noteCount={notes.length}
      />

      {route === "/dashboard" && (
        <DashboardPage
          t={t}
          user={currentUser}
          ledger={ledger}
          onNavigate={navigate}
          onOpenAccount={handleOpenAccount}
          onOpenBill={handleOpenBill}
          onCreateAccount={handleCreateAccount}
        />
      )}

      {route === "/accounts" && (
        <AccountsPage
          t={t}
          role={currentUser.role}
          ledger={ledger}
          onCreateAccount={handleCreateAccount}
          onDeleteAccount={handleDeleteAccount}
          onOpenAccount={handleOpenAccount}
          onOpenBill={handleOpenBill}
          onLinkShopCode={handleLinkShopCode}
          onImportStatement={handleImportStatement}
          onCopyCode={handleCopyCode}
        />
      )}

      {activeAccountId && activeAccount && (
        <AccountDetailPage
          t={t}
          user={currentUser}
          account={activeAccount}
          allEntries={ledger.entries}
          lang={lang}
          onLangChange={setLang}
          speech={speech}
          transcript={voiceTranscript}
          onTranscriptChange={setVoiceTranscript}
          onCommitEntry={handleCommitEntry}
          onUpdateEntry={handleUpdateEntry}
          onDeleteEntry={handleDeleteEntry}
          onBack={() => navigate("/accounts")}
          onOpenBill={handleOpenBill}
          onCopyCode={handleCopyCode}
          onToast={showToast}
        />
      )}

      {activeAccountId && !activeAccount && (
        <section className="card">
          <div className="empty">
            Account not found. <button type="button" className="link-btn" onClick={() => navigate("/accounts")}>Return to Accounts</button>
          </div>
        </section>
      )}

      {route === "/voice" && (
        <VoiceEntryPage
          t={t}
          user={currentUser}
          ledger={ledger}
          lang={lang}
          onLangChange={setLang}
          speech={speech}
          transcript={voiceTranscript}
          onTranscriptChange={setVoiceTranscript}
          onCommitEntry={handleCommitEntry}
          onOpenAccount={handleOpenAccount}
        />
      )}

      {route === "/bills" && (
        <MonthlyBillPage
          t={t}
          user={currentUser}
          ledger={ledger}
          initialAccountId={billTarget.accountId}
          initialMonthKey={billTarget.monthKey}
          onToast={showToast}
        />
      )}

      {route === "/notes" && (
        <NotesPage
          t={t}
          recorderProps={{
            lang, onLangChange: setLang, category, onCategoryChange: setCategory,
            title, onTitleChange: setTitle, tags, onTagsChange: setTags,
            text: noteText, onTextChange: setNoteText, textareaRef,
            isEditing: Boolean(editingNoteId),
            onCancelEdit: () => { setEditingNoteId(null); setTitle(""); setTags(""); setNoteText(""); },
            onClear: () => { setTitle(""); setTags(""); setNoteText(""); },
            onSave: handleSaveNote,
            onKeyDown: (e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); handleSaveNote(); } },
            micSupported: speech.supported, isListening: speech.isListening,
            interimText: speech.interimText, notice: speech.error, onToggleMic: speech.toggle,
          }}
          noteListProps={{
            totalCount: notes.length, notes: filteredNotes, searchQuery, onSearchChange: setSearchQuery,
            activeFilter, onFilterChange: setActiveFilter,
            onExportTxt: () => notes.length ? (exportNotesAsTxt(notes), showToast("Exported .txt!")) : showToast("No notes to export."),
            onExportJson: () => notes.length ? (exportNotesAsJson(notes), showToast("Exported .json!")) : showToast("No notes to export."),
            onClearAll: () => notes.length && setConfirmState({ title: "Clear all quick notes?", message: "This removes all saved voice notes.", onConfirm: () => { persistNotes([]); showToast("Notes cleared."); } }),
            onTogglePin: (id) => persistNotes((prev) => prev.map((n) => (n.id === id ? { ...n, pinned: !n.pinned } : n))),
            onCopy: async (n) => showToast((await copyToClipboard(n.title ? `${n.title}\n${n.text}` : n.text)) ? "Copied!" : "Copy failed."),
            onEdit: (n) => { setEditingNoteId(n.id); setTitle(n.title || ""); setTags(n.tags?.join(", ") || ""); setCategory(normalizeCategory(n.category)); setNoteText(n.text); },
            onDelete: (id) => persistNotes((prev) => prev.filter((n) => n.id !== id)),
          }}
        />
      )}

      {route === "/settings" && (
        <SettingsPage
          t={t}
          user={currentUser}
          lang={lang}
          onLangChange={setLang}
          isDark={isDark}
          onToggleDark={() => setIsDark((d) => !d)}
          accountCount={ledger.accounts.length}
          entryCount={ledger.entries.length}
          noteCount={notes.length}
          onSaveProfile={handleSaveProfile}
          onSwitchRole={handleSwitchRole}
          onExportFullBackup={() => { exportFullLedgerBackup(currentUser, ledger); showToast("Ledger backup exported!"); }}
          onExportTxt={() => notes.length ? (exportNotesAsTxt(notes), showToast("Notes exported!")) : showToast("No notes to export.")}
          onExportJson={() => notes.length ? (exportNotesAsJson(notes), showToast("Notes exported!")) : showToast("No notes to export.")}
          onLogout={handleLogout}
        />
      )}

      {confirmState && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={(e) => e.target === e.currentTarget && setConfirmState(null)}>
          <div className="modal-card">
            <h3>{confirmState.title}</h3>
            <p className="muted">{confirmState.message}</p>
            <div className="btn-row" style={{ justifyContent: "flex-end", marginTop: 16 }}>
              <button type="button" className="btn" onClick={() => setConfirmState(null)}>{t("cancel")}</button>
              <button type="button" className="btn btn-danger" onClick={() => { confirmState.onConfirm(); setConfirmState(null); }}>
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {toast.visible && <div className="toast no-print" role="status"><span>{toast.message}</span></div>}
    </div>
  );
}