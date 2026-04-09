# Store Voice AI Agent — Product Requirements Document

**Version:** 1.0 — Initial Release
**Date:** April 2026
**Status:** Draft — Ready for Review
**Stack:** Node.js / Express + Twilio + OpenAI

---

## 1. Executive Summary

This document defines the requirements for a custom-coded AI Voice Agent for a retail store. The agent autonomously handles inbound customer calls — answering FAQs, collecting orders through natural conversation, and persisting confirmed orders to an Excel file — with zero human involvement.

The system is built on custom Node.js code integrating two APIs the client already has access to: Twilio (telephony) and OpenAI (conversation + text-to-speech). No no-code platform (n8n, Make.com) is used, ensuring minimal latency, full conversation state control, and a production-grade call experience.

> **Why custom code over n8n / Make.com:**
> Real-time voice calls demand sub-2-second response loops. No-code platforms add 2–4s of routing overhead before any API is called. At that latency, callers hear dead silence and hang up. Custom code calls APIs directly, keeping the full round-trip (STT → GPT-4o → OpenAI TTS → Twilio) under 3.5 seconds end-to-end.

---

## 2. Goals & Success Metrics

### 2.1 Primary Goals

1. Answer 100% of inbound store calls automatically, 24/7, without a human operator.
2. Resolve FAQ queries (hours, delivery, pricing, location) in a single conversational turn.
3. Collect complete orders (name, items, quantity, address) through natural back-and-forth dialogue.
4. Persist every confirmed order to a structured Excel file (.xlsx) in real time.
5. Speak with a natural, human-like voice using OpenAI TTS.

### 2.2 Success Metrics

| Metric | Target |
|---|---|
| End-to-end response latency | < 3.5 seconds per turn |
| FAQ resolution rate | > 90% answered correctly on first try |
| Order completion rate | > 80% of order-intent calls fully collected |
| Excel save success rate | 100% — every confirmed order written |
| Call handling uptime | > 99.5% (server + Twilio SLA) |
| Caller drop-off rate | < 15% within first 30 seconds |

---

## 3. Scope

### 3.1 In Scope

- Inbound call handling via Twilio voice webhook
- Speech-to-text transcription (Twilio Enhanced Speech Recognition)
- Multi-turn conversational AI using OpenAI GPT-4o
- FAQ answering from a structured system prompt knowledge base
- Order collection: customer name, item(s) + quantity, delivery address
- Order confirmation read-back to caller before saving
- Excel order persistence using the xlsx npm library
- OpenAI TTS for all agent voice responses
- Graceful fallback when speech is not detected
- Call session cleanup after hang-up or order completion

### 3.2 Out of Scope (v1)

- Outbound calling or campaign dialling
- SMS or WhatsApp follow-up after calls
- CRM integration (Salesforce, HubSpot, etc.)
- Payment processing or online checkout
- Real-time inventory lookup
- Admin dashboard or call analytics UI
- Multi-language support (English only in v1)
- Mobile app or web chat interface

---

## 4. User Stories

| ID | As a... | I want to... | So that... |
|---|---|---|---|
| US-01 | Customer | Call the store and get store hours instantly | I don't have to wait on hold |
| US-02 | Customer | Place a grocery order by speaking naturally | I can order without visiting the store |
| US-03 | Customer | Hear my order read back before confirming | I can catch any mistakes before it is saved |
| US-04 | Store owner | Find all orders saved in an Excel file | I can process them in the morning easily |
| US-05 | Store owner | Agent to work 24/7 without staff | After-hours orders are not missed |
| US-06 | Developer | Update FAQs in a single config file | No redeployment needed for content changes |

---

## 5. Functional Requirements

### 5.1 Call Handling

| ID | Requirement | Priority |
|---|---|---|
| FR-01 | System must answer every inbound Twilio call within 2 ring cycles via webhook | Must have |
| FR-02 | Agent greets caller by store name and introduces itself | Must have |
| FR-03 | System uses Twilio Gather with speech input and auto speech timeout | Must have |
| FR-04 | If no speech detected after prompt, agent re-prompts once then ends call politely | Must have |
| FR-05 | Call session (conversation history) is stored in memory per CallSid | Must have |
| FR-06 | Session is cleared from memory after call ends or order is saved | Must have |

### 5.2 FAQ & Conversation

| ID | Requirement | Priority |
|---|---|---|
| FR-07 | GPT-4o system prompt contains all store FAQs: hours, delivery fee, location, payment | Must have |
| FR-08 | Agent responses must be 2 sentences or fewer (phone-optimised brevity) | Must have |
| FR-09 | Full conversation history passed to GPT-4o on each turn for context continuity | Must have |
| FR-10 | Agent gracefully declines unknown questions and suggests calling back | Should have |
| FR-11 | System prompt is stored in a separate config file, editable without code changes | Should have |

### 5.3 Order Collection

| ID | Requirement | Priority |
|---|---|---|
| FR-12 | Agent detects order intent from natural speech (no keyword required) | Must have |
| FR-13 | Agent collects: customer name, item(s) with quantity, delivery address | Must have |
| FR-14 | Agent reads back the full order to the caller for verbal confirmation | Must have |
| FR-15 | If caller says no or requests changes, agent re-collects affected fields | Must have |
| FR-16 | GPT-4o outputs a structured JSON block only after explicit caller confirmation | Must have |
| FR-17 | Agent confirms order saved and thanks caller before ending call | Must have |

### 5.4 Excel Order Saving

| ID | Requirement | Priority |
|---|---|---|
| FR-18 | On confirmed order JSON, server appends a new row to orders.xlsx | Must have |
| FR-19 | Excel columns: Name, Items, Address, Timestamp | Must have |
| FR-20 | If orders.xlsx does not exist, system creates it with headers on first save | Must have |
| FR-21 | File write is synchronous — caller is not hung up until write succeeds | Must have |
| FR-22 | Each save is logged to server console with caller name and timestamp | Should have |

---

## 6. Non-Functional Requirements

### 6.1 Performance

- Full response round-trip (speech received → TTS audio returned) must complete in under 3.5 seconds.
- OpenAI `gpt-4o-mini-tts` should be used as the default low-latency voice model.
- GPT-4o `max_tokens` capped at 200 per response to reduce generation time.
- Server must handle at least 10 concurrent calls without performance degradation.

### 6.2 Reliability

- Any failed API call (OpenAI chat or OpenAI TTS) must be caught and a fallback Twilio TTS response played.
- Caller must never hear an unhandled error — always a human-readable apology message.
- Server must restart automatically on crash using a process manager (PM2 recommended).

### 6.3 Security

- All API keys stored in `.env` file — never committed to version control.
- Twilio webhook signature validation enabled to reject unauthorized POST requests.
- Temporary audio files deleted from `/public` directory within 60 seconds of serving.
- `orders.xlsx` stored on server with restricted file system permissions.

### 6.4 Maintainability

- FAQ content and store details editable in a single `SYSTEM_PROMPT` config without touching logic code.
- Each functional concern (call handling, GPT, TTS, Excel) isolated in separate functions or modules.
- Inline comments on all non-obvious logic blocks.

---

## 7. System Architecture

### 7.1 Component Overview

| Component | Technology | Responsibility |
|---|---|---|
| Telephony | Twilio Voice API | Receives call, streams audio, plays response audio |
| Speech-to-Text | Twilio Enhanced STT | Converts caller speech to text transcript |
| Conversational AI | OpenAI GPT-4o | Answers FAQs, drives order flow, outputs JSON |
| Text-to-Speech | OpenAI `gpt-4o-mini-tts` | Converts agent text to natural MP3 voice audio |
| Backend Server | Node.js + Express | Orchestrates all services, manages sessions |
| Order Storage | xlsx npm library | Appends confirmed orders to orders.xlsx |
| Audio Serving | Express static /public | Hosts generated MP3 files for Twilio to fetch |
| Tunnelling (dev) | ngrok | Exposes localhost to Twilio webhook during dev |

### 7.2 Call Flow Sequence

```
Customer dials store number
        │
        ▼
Twilio → POST /incoming-call
        │  Server initialises session (keyed by CallSid)
        │  Returns TwiML greeting
        ▼
Twilio plays greeting, listens for speech (Gather)
        │
        ▼
Caller speaks → Twilio STT → transcript
        │
        ▼
Twilio → POST /handle-speech  (SpeechResult in body)
        │
        ▼
Server appends transcript to session history
        │
        ▼
OpenAI GPT-4o  ←  full history + system prompt
        │
        ▼
Agent reply text
        │
        ├─ Contains SAVE_ORDER JSON?
        │       │ Yes → write row to orders.xlsx
        │       │       set farewell message
        │       │       hangup after audio
        │       │ No  → continue conversation
        ▼
OpenAI TTS → MP3 audio buffer
        │
        ▼
Save MP3 to /public, return TwiML <Play> URL
        │
        ▼
Twilio plays audio to caller → Gather listens again
        │
        └── Loop until order saved or caller hangs up
```

---

## 8. API & Data Contracts

### 8.1 Twilio Webhook Endpoints

| Endpoint | Method | Purpose |
|---|---|---|
| `/incoming-call` | POST | Entry point — initialise session, return greeting TwiML |
| `/handle-speech` | POST | Receive SpeechResult, run GPT-4o, return next TwiML |

### 8.2 GPT-4o Order JSON Schema

When the agent has collected all order details and the caller has confirmed, GPT-4o outputs this JSON on its own line within the response:

```json
{
  "action": "SAVE_ORDER",
  "name": "Ahmad Raza",
  "items": "2kg basmati rice, 1 dozen eggs, 500g butter",
  "address": "House 12, Block D, Model Town, Lahore"
}
```

| Field | Description |
|---|---|
| `action` | Always the string `SAVE_ORDER` — used to detect order trigger |
| `name` | Customer full name as spoken |
| `items` | Comma-separated list of item + quantity |
| `address` | Delivery address as spoken by customer |

### 8.3 Excel Output Schema

| Column | Type | Example |
|---|---|---|
| Name | String | Ahmad Raza |
| Items | String | 2kg basmati rice, 1 dozen eggs, 500g butter |
| Address | String | House 12, Block D, Model Town, Lahore |
| Timestamp | DateTime string | 4/8/2026, 11:35:22 PM |

---

## 9. Technology Stack

| Layer | Package / Service | Notes |
|---|---|---|
| Runtime | Node.js | v18 LTS or above |
| HTTP framework | express | v4.x |
| Telephony SDK | twilio | TwiML builder + webhook helpers |
| AI / LLM | openai | GPT-4o via chat completions |
| TTS | openai | OpenAI speech generation via SDK |
| Excel | xlsx | SheetJS community edition |
| Env config | dotenv | API keys from .env file |
| Process manager | PM2 | Production auto-restart |
| Dev tunnel | ngrok | Expose localhost for Twilio webhook |

### Install command

```bash
npm install express twilio openai xlsx dotenv
```

---

## 10. Development Milestones

| # | Milestone | Deliverable | Est. Duration |
|---|---|---|---|
| M1 | Project bootstrap | Node.js project, .env, ngrok connected to Twilio | 0.5 day |
| M2 | Twilio call loop | Inbound call answered, STT working, TwiML loop | 0.5 day |
| M3 | GPT-4o integration | Multi-turn conversation with system prompt FAQs | 1 day |
| M4 | OpenAI TTS | Human voice replacing Twilio Polly on all responses | 0.5 day |
| M5 | Order flow | Full order collection, read-back, confirmation logic | 1 day |
| M6 | Excel saving | Orders written to orders.xlsx on confirmation | 0.5 day |
| M7 | Error handling | Fallbacks, timeouts, API failure recovery | 0.5 day |
| M8 | Demo & handoff | Live test call, code review, documentation | 1 day |

**Total estimated development time: 5–6 business days for a single developer.**

---

## 11. Risks & Mitigations

| Risk | Severity | Mitigation |
|---|---|---|
| OpenAI TTS latency spikes under load | High | Use `gpt-4o-mini-tts`; fallback to Twilio Polly if TTS times out |
| GPT-4o outputs malformed JSON for order | Medium | Regex + try/catch around JSON parse; re-prompt caller if parse fails |
| Caller speaks with heavy accent / noise | Medium | Twilio Enhanced STT; re-prompt once on empty transcript |
| orders.xlsx locked during concurrent saves | Medium | Serialise writes with an async queue — one write at a time |
| ngrok URL changes on restart (dev) | Low | Use ngrok static domain or deploy to a VPS for production |
| Session memory leak if calls never end | Low | Auto-expire sessions after 30 minutes using a TTL map |

---

## 12. Open Questions

- Should the agent collect the customer's phone number for order follow-up? (Twilio provides it automatically via the `From` field.)
- Which OpenAI voice should be the default for production calls?
- Should `orders.xlsx` live on the server filesystem or sync to Google Drive / OneDrive automatically?
- What should happen if the customer wants to cancel an existing order — is that in scope for v2?
- Should the agent handle Urdu-language callers in v1, or is English-only acceptable?
- What is the production hosting target — VPS (DigitalOcean, AWS EC2), PaaS (Railway, Render), or client's own machine?

---

## 13. Appendix — Environment Variables

| Variable | Description |
|---|---|
| `TWILIO_ACCOUNT_SID` | Twilio account identifier from console.twilio.com |
| `TWILIO_AUTH_TOKEN` | Twilio auth token — used for webhook signature validation |
| `TWILIO_PHONE_NUMBER` | The purchased Twilio phone number in E.164 format |
| `OPENAI_API_KEY` | OpenAI secret key for GPT-4o chat completions access |
| `OPENAI_TTS_MODEL` | OpenAI text-to-speech model for spoken responses |
| `OPENAI_TTS_VOICE` | OpenAI voice name for spoken responses |
| `OPENAI_TTS_INSTRUCTIONS` | Optional speaking-style instructions for OpenAI TTS |
| `PUBLIC_URL` | Public base URL of server — used to construct MP3 audio URLs for Twilio |
| `PORT` | HTTP port for Express server (default: 3000) |

---

*End of Document — Store Voice AI Agent PRD v1.0*
