# Store Voice AI Agent

Node.js/Express voice agent for inbound Twilio calls. It answers FAQ-style questions, collects confirmed orders through OpenAI, generates spoken responses through OpenAI TTS, and appends confirmed orders to `orders.xlsx`.

## Setup

1. Install dependencies:

```bash
npm install
```

2. Copy `.env.example` to `.env` and fill in your Twilio and OpenAI credentials.

3. Start the server:

```bash
npm run dev
```

4. Expose the server with `ngrok` and set `PUBLIC_URL` to that public base URL.

5. Configure your Twilio voice webhook to:
   - `POST /incoming-call`

## Endpoints

- `POST /incoming-call`: starts a new call session and plays the greeting.
- `POST /handle-speech`: processes speech input, loops the conversation, and saves orders after confirmation.
- `GET /health`: basic readiness check.

## Notes

- Generated MP3 files are served from `public/audio` and cleaned up automatically.
- Orders are stored locally in `orders.xlsx`.
- Caller phone numbers are recorded from Twilio's `From` field.
