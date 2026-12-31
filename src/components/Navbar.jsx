import { useEffect, useState } from "react";

function HomeIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
      <path d="M9.5 21v-6h5v6" />
    </svg>
  );
}

function UsersIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function MicIcon({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="2" width="6" height="12" rx="3" />
      <path d="M5 10v1a7 7 0 0 0 14 0v-1" />
      <line x1="12" y1="18" x2="12" y2="22" />
      <line x1="8" y1="22" x2="16" y2="22" />
    </svg>
  );
}

function BillIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 2v20l3-2 3 2 2-2 2 2 3-2 3 2V2l-3 2-3-2-2 2-2-2-3 2-3-2Z" />
      <path d="M8 8h8" />
      <path d="M8 12h8" />
      <path d="M8 16h5" />
    </svg>
  );
}

function NoteIcon() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="8" y1="13" x2="16" y2="13" />
      <line x1="8" y1="17" x2="13" y2="17" />
    </svg>
  );
}

function SettingsIcon() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
    </svg>
  );
}

function MoreIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <circle cx="5" cy="12" r="1.6" />
      <circle cx="12" cy="12" r="1.6" />
      <circle cx="19" cy="12" r="1.6" />
    </svg>
  );
}

function SunIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

function LogoutIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}

function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round">
        <line x1="5" y1="10" x2="5" y2="14" />
        <line x1="9" y1="6" x2="9" y2="18" />
        <line x1="13" y1="9" x2="13" y2="15" />
        <line x1="17" y1="4" x2="17" y2="20" />
        <line x1="21" y1="10" x2="21" y2="14" />
      </svg>
    </span>
  );
}

export default function Navbar({
  t,
  route = "/dashboard",
  onNavigate,
  shopName = "Dukandhar",
  ownerName = "",
  role = "shopkeeper",
  isDemo = false,
  isDark = false,
  onToggleDark,
  onLogout,
  accountCount = 0,
  noteCount = 0,
}) {
  const tr = typeof t === "function" ? t : (key, fallback) => fallback || key;
  const [moreOpen, setMoreOpen] = useState(false);

  const isCustomer = role === "customer";
  const isDashboard = route === "/dashboard";
  const isAccounts = route === "/accounts" || route.startsWith("/accounts/");
  const isVoice = route === "/voice";
  const isBills = route === "/bills";
  const isNotes = route === "/notes";
  const isSettings = route === "/settings";
  const isMoreActive = moreOpen || isNotes || isSettings;

  useEffect(() => {
    setMoreOpen(false);
  }, [route]);

  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (e) => {
      if (e.key === "Escape") setMoreOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [moreOpen]);

  const go = (path) => {
    setMoreOpen(false);
    if (typeof onNavigate === "function") onNavigate(path);
  };

  const subtitle = isCustomer
    ? `${tr("role_customer", "Customer")}${isDemo ? ` • ${tr("demo", "Demo")}` : ""}`
    : `${shopName || tr("my_store", "My Store")}${isDemo ? ` • ${tr("demo", "Demo")}` : ""}`;

  const themeLabel = isDark
    ? tr("switch_light", "Switch to Light")
    : tr("switch_dark", "Switch to Dark");

  return (
    <>
      {/* Desktop Top Navigation */}
      <header className="navbar desktop-nav no-print">
        <button type="button" className="brand-btn" onClick={() => go("/dashboard")}>
          <BrandMark />
          <span className="brand-copy">
            <strong>Dukandhar</strong>
            <span className="brand-sub">{subtitle}</span>
          </span>
        </button>

        <nav className="nav-links" aria-label="Main navigation">
          <button
            type="button"
            className={`nav-pill ${isDashboard ? "active" : ""}`}
            onClick={() => go("/dashboard")}
          >
            {tr("nav_dashboard", "Dashboard")}
          </button>
          <button
            type="button"
            className={`nav-pill ${isAccounts ? "active" : ""}`}
            onClick={() => go("/accounts")}
          >
            {isCustomer ? tr("my_shops", "My Shops") : tr("nav_accounts", "Accounts")}
            {accountCount > 0 && <span className="nav-count">{accountCount}</span>}
          </button>
          <button
            type="button"
            className={`nav-pill ${isVoice ? "active" : ""}`}
            onClick={() => go("/voice")}
          >
            {tr("nav_voice", "Voice Entry")}
          </button>
          <button
            type="button"
            className={`nav-pill ${isBills ? "active" : ""}`}
            onClick={() => go("/bills")}
          >
            {tr("nav_bills", "Monthly Bill")}
          </button>
          <button
            type="button"
            className={`nav-pill ${isNotes ? "active" : ""}`}
            onClick={() => go("/notes")}
          >
            {tr("nav_notes", "Notes")}
            {noteCount > 0 && <span className="nav-count">{noteCount}</span>}
          </button>
          <button
            type="button"
            className={`nav-pill ${isSettings ? "active" : ""}`}
            onClick={() => go("/settings")}
          >
            {tr("nav_settings", "Settings")}
          </button>
        </nav>

        <div className="nav-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={onToggleDark}
            aria-label={themeLabel}
            title={themeLabel}
          >
            {isDark ? <SunIcon /> : <MoonIcon />}
          </button>
          <button type="button" className="btn btn-sm" onClick={onLogout}>
            <LogoutIcon />
            <span>{tr("logout", "Logout")}</span>
          </button>
        </div>
      </header>

      {/* Mobile Compact Header */}
      <header className="mobile-header no-print">
        <button type="button" className="brand-btn" onClick={() => go("/dashboard")}>
          <BrandMark />
          <span className="brand-copy">
            <strong>Dukandhar</strong>
            <span className="brand-sub">{subtitle}</span>
          </span>
        </button>

        <div className="nav-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={onToggleDark}
            aria-label={themeLabel}
          >
            {isDark ? <SunIcon /> : <MoonIcon />}
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={onLogout}
            aria-label={tr("logout", "Logout")}
          >
            <LogoutIcon />
          </button>
        </div>
      </header>

      {/* Mobile Fixed Bottom Navigation */}
      <nav className="bottom-nav no-print" aria-label="Mobile navigation">
        <button
          type="button"
          className={`bn-item ${isDashboard ? "active" : ""}`}
          onClick={() => go("/dashboard")}
        >
          <HomeIcon />
          <span>{tr("nav_home", "Home")}</span>
        </button>

        <button
          type="button"
          className={`bn-item ${isAccounts ? "active" : ""}`}
          onClick={() => go("/accounts")}
        >
          <span className="bn-icon-wrap">
            <UsersIcon />
            {accountCount > 0 && <span className="bn-dot">{accountCount > 99 ? "99+" : accountCount}</span>}
          </span>
          <span>{isCustomer ? tr("shops_title", "Shops") : tr("nav_accounts", "Accounts")}</span>
        </button>

        <button
          type="button"
          className={`bn-fab ${isVoice ? "active" : ""}`}
          onClick={() => go("/voice")}
          aria-label={tr("nav_voice", "Voice Entry")}
        >
          <MicIcon size={24} />
        </button>

        <button
          type="button"
          className={`bn-item ${isBills ? "active" : ""}`}
          onClick={() => go("/bills")}
        >
          <BillIcon />
          <span>{tr("nav_bills_short", "Bills")}</span>
        </button>

        <button
          type="button"
          className={`bn-item ${isMoreActive ? "active" : ""}`}
          onClick={() => setMoreOpen((v) => !v)}
          aria-expanded={moreOpen}
        >
          <MoreIcon />
          <span>{tr("nav_more", "More")}</span>
        </button>
      </nav>

      {/* Mobile "More" Bottom Sheet */}
      {moreOpen && (
        <div
          className="mobile-sheet-backdrop no-print"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMoreOpen(false);
          }}
        >
          <div className="mobile-sheet">
            <div className="sheet-handle" />
            <div className="sheet-user">
              <strong>{ownerName || shopName || "Dukandhar"}</strong>
              <span className="badge">
                {isCustomer ? tr("customer_mode", "Customer Mode") : tr("shopkeeper_mode", "Shopkeeper Mode")}
              </span>
            </div>

            <div className="sheet-list">
              <button type="button" className={`sheet-item ${isNotes ? "active" : ""}`} onClick={() => go("/notes")}>
                <NoteIcon />
                <span>{tr("quick_notes_title", "Quick Notes")}</span>
                {noteCount > 0 && <span className="badge">{noteCount}</span>}
              </button>

              <button type="button" className={`sheet-item ${isSettings ? "active" : ""}`} onClick={() => go("/settings")}>
                <SettingsIcon />
                <span>{tr("settings_profile", "Settings & Profile")}</span>
              </button>

              <button
                type="button"
                className="sheet-item"
                onClick={() => {
                  if (typeof onToggleDark === "function") onToggleDark();
                  setMoreOpen(false);
                }}
              >
                {isDark ? <SunIcon /> : <MoonIcon />}
                <span>{themeLabel}</span>
              </button>

              <button
                type="button"
                className="sheet-item sheet-item-danger"
                onClick={() => {
                  setMoreOpen(false);
                  if (typeof onLogout === "function") onLogout();
                }}
              >
                <LogoutIcon />
                <span>{tr("logout", "Logout")}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}