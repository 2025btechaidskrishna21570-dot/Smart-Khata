# Dukandhar — Multilingual Voice Ledger & Billing App

A voice-powered digital khata (ledger) and billing web application built with **React** and **Vite**. Designed for both **shopkeepers** and **customers** to record credit (*udhaar*), payments (*jama*), monthly bills, and quick voice notes in multiple languages.

## Key Features

- **Dual Workspace Modes (Shopkeeper & Customer):** Switch anytime between **Shopkeeper Mode** (customer accounts, credit tables, share codes, bills) and **Customer Mode** (linked shops, purchase tables, monthly bills). Each role maintains its own separate ledger.
- **Multilingual Voice Entry:** Powered by the browser's **Web Speech API**, supporting **27 Indian regional and international languages** for speech-to-text ledger entries and voice notes.
- **Smart Ledger & Monthly Bills:** Create accounts automatically or manually, add/edit/delete credit (`debit`) and `payment` entries, track pending vs. settled balances, and generate printable monthly bills.
- **Share Codes & Statement Sync:** Shopkeeper accounts generate share codes so customers can link the ledger in Customer Mode (within the same browser) or import exported account statement `.json` files.
- **Quick Voice Notes:** Save categorized notes (`General`, `Store / Accounts`, `Personal`, `Work`, `Study`) with tags, pinning, search/filtering, and keyboard shortcut support (`Ctrl/Cmd + Enter` to save).
- **Backup & Export:**
  - Full ledger backup and restore (`.json`)
  - Account statement import (`.json`)
  - Quick notes export (`.txt` and `.json`)
- **Responsive UI & Themes:** Desktop top navbar, mobile compact header with fixed bottom navigation bar, and **Dark / Light** theme toggle.
- **Demo Mode & Auth:** Try the app instantly in Shopkeeper or Customer Demo mode, with support for local/Firebase-backed authentication.
- **UI Localization (`translations.js`):** Built-in lightweight translator supporting **English**, **Hindi**, **Punjabi**, **Gujarati**, **Marathi**, and **Bengali** (currently wired into `App`, `Navbar`, `Settings`, and `Accounts`, with other pages using English defaults until updated).

## Supported Voice Languages

- **Common:** Hindi / Hinglish (`hi-IN`), English (`en-IN`, `en-US`, `en-GB`)
- **Indian & South Asian:** Marathi (`mr-IN`), Gujarati (`gu-IN`), Punjabi (`pa-Guru-IN`), Bengali (`bn-IN`, `bn-BD`), Telugu (`te-IN`), Tamil (`ta-IN`), Kannada (`kn-IN`), Malayalam (`ml-IN`), Urdu (`ur-IN`, `ur-PK`), Odia (`or-IN`), Assamese (`as-IN`), Nepali (`ne-NP`), Sinhala (`si-LK`)
- **International:** Arabic (`ar-SA`), Spanish (`es-ES`), French (`fr-FR`), German (`de-DE`), Portuguese (`pt-BR`), Russian (`ru-RU`), Japanese (`ja-JP`), Chinese (`zh-CN`)

> **Note:** Speech recognition accuracy and regional language availability depend on your browser and operating system. Chromium-based browsers (Google Chrome, Microsoft Edge) offer the best Web Speech API support.

## Tech Stack

- **Frontend:** React, Vite
- **Voice Recognition:** Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`)
- **Storage & Sync:** Browser `localStorage` (plus local/Firebase auth integration)
- **Styling:** Custom CSS with Dark/Light themes and print-friendly bill styles

## Project Structure

```text
src/
├── App.jsx
├── components/
│   └── Navbar.jsx
├── hooks/
│   └── useSpeechRecognition.js
├── pages/
│   ├── AccountDetailPage.jsx
│   ├── AccountsPage.jsx
│   ├── DashboardPage.jsx
│   ├── LoginPage.jsx
│   ├── MonthlyBillPage.jsx
│   ├── NotesPage.jsx
│   ├── SettingsPage.jsx
│   └── VoiceEntryPage.jsx
└── utils/
    ├── authHelpers.js
    ├── ledgerHelpers.js
    ├── notesHelpers.js
    └── translations.js
```

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (LTS recommended)
- A modern browser with Web Speech API support (Chrome or Edge recommended for mic features)

### Installation

```bash
# Clone the repository
git clone [https://github.com/YOUR-USERNAME/dukandhar.git](https://github.com/YOUR-USERNAME/dukandhar.git)

# Go into the project folder
cd dukandhar

# Install dependencies
npm install

# Start the development server
npm run dev
```

Open the local URL shown in the terminal (usually `http://localhost:5173`).

### Build for Production

```bash
npm run build
npm run preview
```

## Quick Usage Guide

1. **Login or Open Demo:** Start directly with **Shopkeeper Demo** or **Customer Demo** to explore sample accounts.
2. **Add Accounts / Link Shops:** Create customer accounts (or shop entries) from **Accounts**, or link a shop using a share code / imported JSON statement.
3. **Record Entries by Voice:** Open **Voice Entry** or an individual account page, pick a microphone language, speak the entry, review it, and save to the ledger table.
4. **Generate Monthly Bills:** Visit **Monthly Bill** to view or print monthly summaries per account.
5. **Back Up Your Data:** Go to **Settings → Data Backup** to export your ledger (`.json`) and notes (`.txt` / `.json`).

## Current Limitations & Roadmap

- Extend `translations.js` coverage to the remaining pages (`DashboardPage`, `AccountDetailPage`, `VoiceEntryPage`, `MonthlyBillPage`, `NotesPage`, and `LoginPage`) and add more regional UI scripts (Tamil, Telugu, Kannada, Malayalam, Urdu).
- Add cross-device cloud sync for share codes (currently browser-local snapshots unless JSON statements are exported/imported).

## License

This project is open source and available under the [MIT License](LICENSE) *(add a `LICENSE` file if you wish to use MIT)*.