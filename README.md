# VAADA — Turning Spoken Promises into Trusted Proof

VAADA is a **voice-first, offline-capable wage agreement and payment proof platform** designed for India's informal workforce (construction helpers, domestic workers, drivers, agricultural labourers, painters, and small employers).

Built on a strict **₹0 budget** with **zero required secret API keys**, Vaada transforms verbal wage promises into plain-language, dual-confirmed, timestamped digital records stored locally on the user's device.

---

## Key Capabilities

1. **Multilingual Welcome & Accessibility Mode (`EN` / `हिन्दी` / `ಕನ್ನಡ`)**
   - Role selection (`Worker` or `Employer`), voice-guided onboarding audio via browser `speechSynthesis`, and a high-contrast large-text Accessibility Mode.
2. **Voice-First & Guided Agreement Creation**
   - Uses browser **Web Speech API** (`en-IN`, `hi-IN`, `kn-IN`) with automatic capability detection and graceful manual fallback.
   - Built-in **₹0 offline deterministic multilingual parser** extracts worker/employer names, work category, ₹ wage rate, daily/hourly unit, duration, payment frequency, and payment method without needing any external LLM API key.
3. **Wage Clarity Engine & Clarity Check**
   - Deterministic financial calculation (`rate × units`) and plain-language summary in English, Hindi, or Kannada with Voice Replay.
   - Audits missing fields (wage, duration, payment date, frequency) and date conflicts before confirmation.
4. **Independent Dual Confirmation & Trust Ledger**
   - Separate Worker and Employer confirmations with ISO timestamps, unique Agreement IDs (`VDA-YYYY-XXXX`), modification requests, Promise Timeline, and chronological device Trust Ledger.
5. **Digital Agreement Certificate + Scannable QR Code**
   - Printable, downloadable, and shareable wage agreement record with an embedded QR code encoding key terms and balance.
6. **Payment Tracking & Smart Reminder Composer**
   - Partial and multiple payment logging with zero double-counting, real-time status (`Upcoming`, `Due Today`, `Overdue`, `Partially Paid`, `Paid`).
   - Composes stage-appropriate reminders in English, Hindi, or Kannada with voice playback and clearly labeled simulated delivery logging.
7. **Dispute Assistance Pack & Income Record**
   - Generates an editable, factual **Complaint Assistance Draft** and printable **Dispute Pack** for overdue wages (clearly labeled as record assistance, not legal advice).
   - Monthly wage breakdown and CSV/JSON export & backup/restore via **IndexedDB** + `localStorage` fallback.
8. **Demo Mode**
   - Preloads realistic scenarios (awaiting confirmation, due today, partial payment, overdue dispute, settled) clearly separated from user-created records.

---

## Quick Start (Local Development)

No API keys or `.env` secrets are required.

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

---

## Run with Docker Compose

```bash
docker compose up --build
```

Open `http://localhost:3000`.

---

## Architecture & Zero-Budget Rationale

| Layer | Choice | Cost | Fallback / Replaceability |
| :--- | :--- | :--- | :--- |
| Frontend | React 19 + TypeScript + Vite | ₹0 | Modular components; can connect to any REST/GraphQL backend later |
| Styling | Tailwind CSS v4 | ₹0 | Responsive mobile-first bottom nav + full desktop layout |
| Voice Input / Output | Browser Web Speech API | ₹0 | Automatic unsupported-browser detection + manual text extractor |
| NLP Extraction | Deterministic Regex/Keyword Parser | ₹0 | Modular parser (`src/utils/voiceParser.ts`) swappable with optional Gemini adapter |
| Persistence | IndexedDB + `localStorage` mirror | ₹0 | JSON backup/restore (`src/utils/storage.ts`) |
| QR Generation | `qrcode` (client-side) | ₹0 | Pure browser DataURL SVG/PNG generation |
