const path = require("path");
const express = require("express");
const twilio = require("twilio");
const { SessionStore } = require("./services/sessionStore");
const { cleanupStaleAudioFiles, saveAudioBuffer } = require("./services/audioStore");
const { generateAssistantReply } = require("./services/openaiService");
const { saveOrder } = require("./services/orderStore");
const { synthesizeSpeech } = require("./services/ttsService");
const { createGatherResponse, createSayAndHangupResponse } = require("./utils/twiml");
const { logError, logInfo } = require("./utils/logger");
const {
  publicDir,
  publicUrl,
  twilioAuthToken,
  storeName,
  getMissingEnvVars,
} = require("./config/env");

const app = express();
const sessionStore = new SessionStore();

function buildWebhookUrl(req) {
  if (publicUrl) {
    return `${publicUrl}${req.path}`;
  }

  return `${req.protocol}://${req.get("host")}${req.originalUrl}`;
}

function validateTwilioRequest(req, res, next) {
  const signature = req.header("x-twilio-signature");
  const requestUrl = buildWebhookUrl(req);
  const isValid = twilio.validateRequest(twilioAuthToken, signature, requestUrl, req.body);

  if (!isValid) {
    return res.status(403).send("Invalid Twilio signature");
  }

  next();
}

async function buildVoiceResponse(callSid, spokenText) {
  const audioBuffer = await synthesizeSpeech(spokenText);
  const audioFile = await saveAudioBuffer(callSid, audioBuffer);

  return createGatherResponse({
    playUrl: audioFile.publicUrl,
    action: "/handle-speech",
  });
}

async function buildVoiceResponseFast(callSid, history) {
  const reply = await generateAssistantReply(history);
  const audioBuffer = await synthesizeSpeech(reply.spokenText);
  const audioFile = await saveAudioBuffer(callSid, audioBuffer);

  return {
    reply,
    voiceResponse: createGatherResponse({
      playUrl: audioFile.publicUrl,
      action: "/handle-speech",
    }),
  };
}

function getFallbackGather(message) {
  return createGatherResponse({
    prompt: message,
    action: "/handle-speech",
  });
}

app.use(express.urlencoded({ extended: false }));
app.use("/audio", express.static(path.join(publicDir, "audio")));

app.get("/health", (_req, res) => {
  const missingEnvVars = getMissingEnvVars();

  res.status(missingEnvVars.length ? 503 : 200).json({
    status: missingEnvVars.length ? "degraded" : "ok",
    missingEnvVars,
  });
});

function getGreetingText() {
  const hourPKT = new Date(Date.now() + 5 * 60 * 60 * 1000).getUTCHours();
  let timeGreeting;

  if (hourPKT >= 10 && hourPKT < 12) {
    timeGreeting = "Good morning";
  } else if (hourPKT >= 12 && hourPKT < 17) {
    timeGreeting = "Good afternoon";
  } else {
    timeGreeting = "Good evening";
  }

  return `${timeGreeting}! Thanks for calling ${storeName}. What can I get for you today?`;
}

app.post("/incoming-call", validateTwilioRequest, async (req, res) => {
  const { CallSid, From } = req.body;
  logInfo("Incoming call", { callSid: CallSid, from: From });
  sessionStore.createSession(CallSid, { from: From });
  const greetingText = getGreetingText();
  sessionStore.appendMessage(CallSid, { role: "assistant", content: greetingText });

  try {
    logInfo("Synthesizing greeting", { callSid: CallSid });
    const voiceResponse = await buildVoiceResponse(CallSid, greetingText);
    logInfo("Greeting ready, waiting for customer speech", { callSid: CallSid });
    return res.type("text/xml").send(voiceResponse.toString());
  } catch (error) {
    logError("Failed to synthesize greeting", error, { callSid: CallSid });
    const response = createGatherResponse({
      prompt: `Hey, thanks for calling ${storeName}! What can I get for you today?`,
      action: "/handle-speech",
    });
    return res.type("text/xml").send(response.toString());
  }
});

app.post("/handle-speech", validateTwilioRequest, async (req, res) => {
  const { CallSid, SpeechResult, From } = req.body;
  const session = sessionStore.getOrCreateSession(CallSid, { from: From });
  const transcript = (SpeechResult || "").trim();

  if (!transcript) {
    const noSpeechCount = sessionStore.incrementNoSpeech(CallSid);
    logInfo("No speech detected", { callSid: CallSid, noSpeechCount });

    if (noSpeechCount > 1) {
      logInfo("Hanging up — no speech after retry", { callSid: CallSid });
      sessionStore.deleteSession(CallSid);
      const response = createSayAndHangupResponse("I'm sorry, I still couldn't hear you. Please call again later.");
      return res.type("text/xml").send(response.toString());
    }

    const response = getFallbackGather("I didn't catch that. Please say that again.");
    return res.type("text/xml").send(response.toString());
  }

  logInfo("Customer said", { callSid: CallSid, transcript });
  sessionStore.resetNoSpeech(CallSid);
  sessionStore.appendMessage(CallSid, { role: "user", content: transcript });

  try {
    const t0 = Date.now();
    logInfo("Generating reply", { callSid: CallSid, historyLength: session.history.length });
    const { reply, voiceResponse } = await buildVoiceResponseFast(CallSid, session.history);
    logInfo("Turn complete", { callSid: CallSid, turnMs: Date.now() - t0, spokenText: reply.spokenText });
    sessionStore.appendMessage(CallSid, { role: "assistant", content: reply.rawText });

    if (reply.endCall) {
      logInfo("Call ended by customer", { callSid: CallSid });
      sessionStore.deleteSession(CallSid);
      const response = createSayAndHangupResponse(
        reply.spokenText || "No worries! Have a great day. Bye!",
      );
      return res.type("text/xml").send(response.toString());
    }

    if (reply.order) {
      logInfo("Order confirmed — saving", { callSid: CallSid, order: reply.order });
      await saveOrder({
        ...reply.order,
        phone: session.from || From || "Unknown",
      });

      logInfo("Order saved — hanging up", { callSid: CallSid });
      sessionStore.deleteSession(CallSid);

      const hangupMessage =
        reply.spokenText ||
        `Perfect! Your order is confirmed, ${reply.order.name}. Total is ${reply.order.total}. Should be with you in about 25 minutes. Bye!`;

      const response = createSayAndHangupResponse(hangupMessage);
      return res.type("text/xml").send(response.toString());
    }

    return res.type("text/xml").send(voiceResponse.toString());
  } catch (error) {
    logError("Failed to handle speech", error, { callSid: CallSid });
    const response = getFallbackGather(
      "I'm sorry, I'm having trouble right now. Please say that again in a moment.",
    );
    return res.type("text/xml").send(response.toString());
  }
});

app.use((error, _req, res, _next) => {
  logError("Unhandled application error", error);
  const response = createSayAndHangupResponse("I'm sorry, something went wrong. Please call again later.");
  res.status(500).type("text/xml").send(response.toString());
});

cleanupStaleAudioFiles().catch((error) => {
  logError("Startup audio cleanup failed", error);
});

logInfo("Express app initialized");

module.exports = {
  app,
};
