const { logInfo } = require("../utils/logger");

const MAX_HISTORY_MESSAGES = 20;

class SessionStore {
  constructor({ ttlMs = 30 * 60 * 1000, cleanupIntervalMs = 60 * 1000 } = {}) {
    this.ttlMs = ttlMs;
    this.sessions = new Map();
    this.cleanupTimer = setInterval(() => this.cleanupExpiredSessions(), cleanupIntervalMs);
    this.cleanupTimer.unref();
  }

  createSession(callSid, metadata = {}) {
    const session = {
      callSid,
      history: [],
      noSpeechCount: 0,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      ...metadata,
    };

    this.sessions.set(callSid, session);
    return session;
  }

  getSession(callSid) {
    const session = this.sessions.get(callSid);

    if (!session) {
      return null;
    }

    session.updatedAt = Date.now();
    return session;
  }

  getOrCreateSession(callSid, metadata = {}) {
    return this.getSession(callSid) || this.createSession(callSid, metadata);
  }

  appendMessage(callSid, message) {
    const session = this.getSession(callSid);

    if (!session) {
      return null;
    }

    session.history.push(message);
    if (session.history.length > MAX_HISTORY_MESSAGES) {
      session.history = session.history.slice(-MAX_HISTORY_MESSAGES);
    }
    session.updatedAt = Date.now();
    return session;
  }

  incrementNoSpeech(callSid) {
    const session = this.getSession(callSid);

    if (!session) {
      return null;
    }

    session.noSpeechCount += 1;
    return session.noSpeechCount;
  }

  resetNoSpeech(callSid) {
    const session = this.getSession(callSid);

    if (!session) {
      return;
    }

    session.noSpeechCount = 0;
  }

  deleteSession(callSid) {
    this.sessions.delete(callSid);
  }

  cleanupExpiredSessions() {
    const now = Date.now();

    for (const [callSid, session] of this.sessions.entries()) {
      if (now - session.updatedAt > this.ttlMs) {
        this.sessions.delete(callSid);
        logInfo("Expired session removed", { callSid });
      }
    }
  }
}

module.exports = {
  SessionStore,
};
