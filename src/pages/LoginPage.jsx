import { useEffect, useState } from "react";
import {
  clearRecaptcha,
  logoutUser,
  requestLoginOtp,
  resendActiveOtp,
  startSignupOtp,
  verifyPhoneOtp,
} from "../utils/authHelpers.js";

function formatMMSS(totalSeconds) {
  const s = Math.max(0, totalSeconds);
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export default function LoginPage({
  pendingUser,
  onAuthSuccess,
  onCancelVerification,
  isDark,
  onToggleDark,
}) {
  const [mode, setMode] = useState("login"); // "login" | "signup"
  const [role, setRole] = useState("shopkeeper"); // "shopkeeper" | "customer"

  const [shopName, setShopName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [showPin, setShowPin] = useState(false);

  const [otp, setOtp] = useState("");
  const [confirmationResult, setConfirmationResult] = useState(null);
  const [sentPhone, setSentPhone] = useState("");
  const [devOtp, setDevOtp] = useState("");
  const [otpExpiresAt, setOtpExpiresAt] = useState(0);
  const [otpSecondsLeft, setOtpSecondsLeft] = useState(0);

  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0 && !otpExpiresAt) return;
    const t = setInterval(() => {
      setCooldown((c) => (c > 0 ? c - 1 : 0));
      if (otpExpiresAt) {
        const left = Math.max(0, Math.ceil((otpExpiresAt - Date.now()) / 1000));
        setOtpSecondsLeft(left);
        if (left === 0) setDevOtp("");
      }
    }, 500);
    return () => clearInterval(t);
  }, [cooldown, otpExpiresAt]);

  useEffect(() => () => clearRecaptcha(), []);

  const resetMessages = () => {
    setError("");
    setInfo("");
  };

  const resetOtpStep = () => {
    setConfirmationResult(null);
    setSentPhone("");
    setDevOtp("");
    setOtp("");
    setOtpExpiresAt(0);
    setOtpSecondsLeft(0);
    setCooldown(0);
    clearRecaptcha();
  };

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setPin("");
    setConfirmPin("");
    resetOtpStep();
    resetMessages();
  };

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    try {
      const res =
        mode === "signup"
          ? await startSignupOtp({ role, shopName, ownerName, phone, pin, confirmPin })
          : await requestLoginOtp({ phone, pin });

      if (!res.ok) {
        setError(res.error);
        return;
      }

      setConfirmationResult(res.confirmationResult);
      setSentPhone(res.formattedPhone);
      setDevOtp(res.devOtp);
      setOtpExpiresAt(res.expiresAt);
      setOtpSecondsLeft(Math.max(0, Math.ceil((res.expiresAt - Date.now()) / 1000)));
      setOtp("");
      setPin("");
      setConfirmPin("");
      setCooldown(30);
      setInfo(`${res.formattedPhone} .`);
    } finally {
      setBusy(false);
    }
  };

  const handleResendOtp = async () => {
    resetMessages();
    setBusy(true);
    try {
      const res = await resendActiveOtp({ confirmationResult });
      if (!res.ok) {
        setError(res.error);
        if (res.error.includes("limit") || res.error.includes("expire")) {
          resetOtpStep();
        }
        return;
      }
      setConfirmationResult(res.confirmationResult);
      setDevOtp(res.devOtp);
      setOtpExpiresAt(res.expiresAt);
      setOtpSecondsLeft(Math.max(0, Math.ceil((res.expiresAt - Date.now()) / 1000)));
      setOtp("");
      setCooldown(30);
      setInfo(`Naya OTP ${res.formattedPhone} ke liye ready hai.`);
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    resetMessages();
    setBusy(true);
    try {
      const res = await verifyPhoneOtp({ confirmationResult, otp });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      resetOtpStep();
      onAuthSuccess(res.user, mode === "signup");
    } finally {
      setBusy(false);
    }
  };

  const handleBackFromPending = async () => {
    resetMessages();
    resetOtpStep();
    await logoutUser();
    if (onCancelVerification) onCancelVerification();
  };

  if (pendingUser) {
    return (
      <div className="auth-wrapper">
        <div className="auth-topbar">
          <span className="muted">Dukandhar Voice Ledger</span>
          <button type="button" className="btn btn-sm" onClick={onToggleDark}>
            {isDark ? "Light Mode" : "Dark Mode"}
          </button>
        </div>

        <section className="card auth-card">
          <div className="auth-header">
            <div className="auth-logo">D</div>
            <h1>Login Required</h1>
            <p className="muted">Aage badhne ke liye apne Mobile Number + PIN aur OTP se login karein.</p>
          </div>
          <button type="button" className="btn btn-primary auth-submit" onClick={handleBackFromPending}>
            Back to Login
          </button>
        </section>
      </div>
    );
  }

  return (
    <div className="auth-wrapper">
      <div className="auth-topbar">
        <span className="muted">Dukandhar Voice Ledger</span>
        <button type="button" className="btn btn-sm" onClick={onToggleDark}>
          {isDark ? "Light Mode" : "Dark Mode"}
        </button>
      </div>

      <section className="card auth-card">
        <div className="auth-header">
          <div className="auth-logo">D</div>
          <h1>{mode === "login" ? "Secure Login" : "Create Secure Account"}</h1>
          <p className="muted">
            
          </p>
        </div>

        {!confirmationResult && (
          <div className="auth-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "login"}
              className={`auth-tab${mode === "login" ? " active" : ""}`}
              onClick={() => switchMode("login")}
            >
              Login
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "signup"}
              className={`auth-tab${mode === "signup" ? " active" : ""}`}
              onClick={() => switchMode("signup")}
            >
              Sign Up
            </button>
          </div>
        )}

        {!confirmationResult && mode === "signup" && (
          <div className="role-picker" role="radiogroup" aria-label="Account role">
            <button
              type="button"
              className={`role-option${role === "shopkeeper" ? " active" : ""}`}
              onClick={() => setRole("shopkeeper")}
            >
              <strong>Shopkeeper</strong>
              <span className="muted">Manage customer accounts & bills</span>
            </button>
            <button
              type="button"
              className={`role-option${role === "customer" ? " active" : ""}`}
              onClick={() => setRole("customer")}
            >
              <strong>Customer</strong>
              <span className="muted">Track shop purchases & bills</span>
            </button>
          </div>
        )}

        {error && <div className="notice" role="alert">{error}</div>}
        {info && <div className="info-banner" role="status">{info}</div>}

        {confirmationResult ? (
          <form className="auth-form" onSubmit={handleVerifyOtp}>
            {devOtp && otpSecondsLeft > 0 ? (
              <div className="info-banner" role="status" style={{ textAlign: "center" }}>
                <div>
                  <strong>Local Security OTP (Test Mode):</strong>{" "}
                  <span style={{ fontSize: "1.2rem", letterSpacing: "0.2em", fontWeight: 700 }}>{devOtp}</span>
                </div>
                <div className="muted" style={{ fontSize: "0.85rem", marginTop: "4px" }}>
                  Expires in {formatMMSS(otpSecondsLeft)} •
                </div>
              </div>
            ) : (
              <div className="notice" role="alert">
                OTP expire ho chuka hai. Neeche <strong>Resend OTP</strong> dabayein.
              </div>
            )}

            <label className="field">
              <span>Enter 6-Digit OTP for {sentPhone}</span>
              <input
                className="input otp-input"
                inputMode="numeric"
                maxLength={6}
                placeholder="123456"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                autoComplete="one-time-code"
                required
              />
            </label>

            <button type="submit" className="btn btn-primary auth-submit" disabled={busy || otpSecondsLeft === 0}>
              {busy
                ? "Verifying..."
                : mode === "login"
                  ? "Verify OTP & Login"
                  : "Verify OTP & Create Account"}
            </button>

            <div className="btn-row" style={{ justifyContent: "space-between" }}>
              <button
                type="button"
                className="btn btn-sm"
                disabled={busy || cooldown > 0}
                onClick={handleResendOtp}
              >
                {cooldown > 0 ? `Resend OTP (${cooldown}s)` : "Resend OTP"}
              </button>
              <button
                type="button"
                className="btn btn-sm btn-danger-ghost"
                disabled={busy}
                onClick={() => {
                  resetOtpStep();
                  resetMessages();
                }}
              >
                Change Number
              </button>
            </div>
          </form>
        ) : (
          <form className="auth-form" onSubmit={handleRequestOtp}>
            {mode === "signup" && (
              <>
                {role === "shopkeeper" && (
                  <label className="field">
                    <span>Shop Name</span>
                    <input
                      className="input"
                      placeholder="e.g., Sharma General Store"
                      value={shopName}
                      onChange={(e) => setShopName(e.target.value)}
                      maxLength={60}
                      required
                    />
                  </label>
                )}
                <label className="field">
                  <span>Your Full Name</span>
                  <input
                    className="input"
                    placeholder={role === "customer" ? "e.g., Ramesh Kumar" : "e.g., Rahul Sharma"}
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    maxLength={60}
                    required
                  />
                </label>
              </>
            )}

            <label className="field">
              <span>Mobile Number</span>
              <input
                className="input"
                type="tel"
                inputMode="tel"
                placeholder="9876543210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                autoComplete="tel"
                required
              />
            </label>

            <label className="field">
              <span>{mode === "signup" ? "Create PIN / Password (min 4)" : "PIN / Password"}</span>
              <div className="password-wrap">
                <input
                  className="input"
                  type={showPin ? "text" : "password"}
                  placeholder={mode === "signup" ? "e.g., 4-6 digit PIN ya password" : "Enter your PIN or password"}
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  required
                />
                <button type="button" className="pass-toggle" onClick={() => setShowPin((v) => !v)}>
                  {showPin ? "Hide" : "Show"}
                </button>
              </div>
            </label>

            {mode === "signup" && (
              <label className="field">
                <span>Confirm PIN / Password</span>
                <input
                  className="input"
                  type={showPin ? "text" : "password"}
                  placeholder="Wahi PIN ya password dubara daalein"
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value)}
                  autoComplete="new-password"
                  required
                />
              </label>
            )}

            <button type="submit" className="btn btn-primary auth-submit" disabled={busy}>
              {busy
                ? "Please wait..."
                : mode === "login"
                  ? "Verify PIN & Send OTP"
                  : "Continue & Get OTP"}
            </button>
          </form>
        )}

        <p className="auth-note muted">
          
        </p>
      </section>
    </div>
  );
}