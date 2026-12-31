import { useEffect, useState } from "react";
import { LANGUAGES } from "../utils/notesHelpers.js";

export default function SettingsPage({
  user, lang, onLangChange, isDark, onToggleDark,
  accountCount, entryCount, noteCount,
  onSaveProfile, onSwitchRole, onExportFullBackup, onExportTxt, onExportJson, onLogout,
}) {
  const isCustomer = user.role === "customer";
  const [shopName, setShopName] = useState(user.shopName);
  const [ownerName, setOwnerName] = useState(user.ownerName);
  const [phone, setPhone] = useState(user.phone || "");
  const [error, setError] = useState("");

  useEffect(() => {
    setShopName(user.shopName);
    setOwnerName(user.ownerName);
    setPhone(user.phone || "");
  }, [user]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const res = onSaveProfile({ shopName, ownerName, phone, role: user.role });
    if (!res.ok) return setError(res.error);
    setError("");
  };

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <h1>Account Settings</h1>
          <p className="muted">Manage your profile, role mode, voice language, and backups</p>
        </div>
      </div>

      <section className="card">
        <div className="notes-header">
          <div>
            <h2 className="section-title">Workspace Role</h2>
            <p className="muted">Switch between Shopkeeper and Customer modes anytime (each role keeps its own separate ledger)</p>
          </div>
          <span className={`badge badge-role ${isCustomer ? "customer" : "shopkeeper"}`}>
            Current: {isCustomer ? "Customer" : "Shopkeeper"}
          </span>
        </div>
        <div className="role-picker" style={{ marginTop: 12 }}>
          <button
            type="button"
            className={`role-option${!isCustomer ? " active" : ""}`}
            onClick={() => onSwitchRole("shopkeeper")}
          >
            <strong>Shopkeeper Mode</strong>
            <span className="muted">Customer accounts, credit tables, share codes & bills</span>
          </button>
          <button
            type="button"
            className={`role-option${isCustomer ? " active" : ""}`}
            onClick={() => onSwitchRole("customer")}
          >
            <strong>Customer Mode</strong>
            <span className="muted">My shops, purchase tables, link shop code & monthly bills</span>
          </button>
        </div>
      </section>

      <section className="card">
        <h2 className="section-title">{isCustomer ? "Customer Profile" : "Shop Profile"}</h2>
        {error && <div className="notice" role="alert" style={{ marginTop: 10 }}>{error}</div>}
        <form className="settings-form" onSubmit={handleSubmit}>
          {!isCustomer && (
            <label className="field">
              <span>Shop Name</span>
              <input className="input" value={shopName} onChange={(e) => setShopName(e.target.value)} maxLength={60} required />
            </label>
          )}
          <label className="field">
            <span>{isCustomer ? "Full Name" : "Owner Name"}</span>
            <input className="input" value={ownerName} onChange={(e) => setOwnerName(e.target.value)} maxLength={60} required />
          </label>
          <label className="field">
            <span>Phone Number (shown on monthly bills)</span>
            <input className="input" placeholder="e.g., 9876543210" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={20} />
          </label>
          <label className="field">
            <span>Login ID</span>
            <input className="input" value={user.identifier} disabled />
          </label>
          <div>
            <button type="submit" className="btn btn-primary">Save Profile</button>
          </div>
        </form>
      </section>

      <section className="card settings-grid">
        <div>
          <h2 className="section-title">Preferences</h2>
          <p className="muted">Set your default microphone language and display theme</p>
        </div>
        <div className="btn-row">
          <select value={lang} onChange={(e) => onLangChange(e.target.value)} aria-label="Default language">
            {LANGUAGES.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
          </select>
          <button type="button" className="btn" onClick={onToggleDark}>
            {isDark ? "Switch to Light" : "Switch to Dark"}
          </button>
        </div>
      </section>

      <section className="card settings-grid">
        <div>
          <h2 className="section-title">Data Backup</h2>
          <p className="muted">{accountCount} accounts • {entryCount} ledger rows • {noteCount} quick notes</p>
        </div>
        <div className="btn-row">
          <button type="button" className="btn btn-primary btn-sm" onClick={onExportFullBackup}>Backup Ledger (.json)</button>
          <button type="button" className="btn btn-sm" onClick={onExportTxt}>Notes (.txt)</button>
          <button type="button" className="btn btn-sm" onClick={onExportJson}>Notes (.json)</button>
        </div>
      </section>

      <section className="card settings-grid">
        <div>
          <h2 className="section-title">Account Session</h2>
          <p className="muted">Log out to switch to another account or sign in again</p>
        </div>
        <button type="button" className="btn btn-danger" onClick={onLogout}>Logout</button>
      </section>
    </div>
  );
}
