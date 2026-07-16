# Product Requirements Document (PRD)
# Ramakoti Website + Cross-Platform Authentication & Sync

| Field | Value |
|-------|-------|
| **Product** | Ramakoti |
| **Document** | Website + Auth + Multi-Device Sync PRD |
| **Version** | 1.0 |
| **Status** | Draft for review |
| **Last updated** | 16 July 2026 |
| **Platforms** | Android app (existing) + Web (new) |
| **Primary stack (web)** | MERN (MongoDB, Express, React, Node.js) + TypeScript |

---

## 1. Executive summary

Ramakoti today is an offline-first Android app that counts sacred chant recitations using on-device speech recognition, with goals, history, statistics, custom chants, and reminders.

This PRD defines:

1. **Sign up / Sign in** on **both** Android and Website.
2. **Sign in** with **username + password only**.
3. **Forgot password** via **registered email + OTP**.
4. A **new website** that mirrors core app behaviour, with extra web-friendly features.
5. **Multi-device sync** so the same logged-in user sees the same counts, history, goals, and custom chants across phone and browser.

**Product promise:** Accurate chant counting, calm spiritual UX, privacy-respecting speech handling, and seamless continue-anywhere experience after login.

---

## 2. Goals and non-goals

### 2.1 Goals

| ID | Goal |
|----|------|
| G1 | Users can create an account and sign in on Android and Web. |
| G2 | Sign-in uses username + password only (no email required at login time). |
| G3 | Users can reset password using email OTP when they forget credentials. |
| G4 | Logged-in users see the same data on any device (multi-device sync). |
| G5 | Website delivers accurate, user-friendly chant counting comparable to the app. |
| G6 | Guest / local-only use remains possible on Android until the user chooses to sign up (optional migration). |

### 2.2 Non-goals (v1)

- Social login (Google / Apple) — deferred to v1.1 unless required for launch.
- Public social feed or commenting.
- Live audio upload to servers for recognition (speech stays on-device / in-browser).
- Paid subscriptions / in-app purchases.
- Admin CMS UI (basic ops via scripts/DB is enough for v1).
- iOS native app (web + Android first).

---

## 3. Personas

| Persona | Needs |
|---------|--------|
| **Devotee (daily user)** | Fast start counting, clear progress, works on phone and laptop. |
| **Multi-device user** | Starts on phone, continues on website same day without losing count. |
| **Returning user who forgot password** | Recover account with email OTP, without contacting support. |
| **Privacy-conscious user** | Understands that mic audio is not stored/sent for recognition. |

---

## 4. Authentication requirements

### 4.1 Sign up

**Fields:** Username, Email, Password, Confirm password.

**Rules:** Username 3–30 chars (letters, numbers, underscore), unique case-insensitive. Email unique. Password min 8 chars with at least 1 letter + 1 number.

**Decision (v1):** Soft-verify — OTP only required for forgot-password. Auto sign-in after signup.

### 4.2 Sign in

Username + password **only**. Email is not accepted. Rate limit: 5 failures / 15 minutes.

### 4.3 Forgot password

Email → 6-digit OTP (10 min, single-use, max 5 attempts, 60s resend cooldown) → new password. Unknown emails still show generic success. After reset: revoke all refresh sessions.

### 4.4 Session & security

bcrypt/argon2 passwords. JWT access (short-lived) + refresh token. Logout revokes refresh token.

### 4.5 Open decisions (defaults)

| # | Recommendation |
|---|----------------|
| D1 | Forgot-password OTP only in v1 (no email verify at signup) |
| D2 | Login required for `/app` in v1 |
| D3 | No social login in v1 |
| D4 | Last-write-wins by `updatedAt` |
| D5 | No username change in v1 |

---

## 5–16. Full scope

See the master implementation prompt and remaining PRD sections for sync, website IA, Android changes, acceptance criteria, and phased delivery.

**Phase 1 (this repo milestone):** API auth + Web auth pages + landing + protected `/app` shell stub.

---

*End of PRD v1.0 — Ramakoti Website + Auth + Multi-Device Sync*
