function logInfo(message, meta = {}) {
  console.log(JSON.stringify({ level: "INFO", timestamp: new Date().toISOString(), message, ...meta }));
}

function logError(message, error, meta = {}) {
  console.error(
    JSON.stringify({
      level: "ERROR",
      timestamp: new Date().toISOString(),
      message,
      error: error instanceof Error ? error.message : error,
      ...meta,
    }),
  );
}

module.exports = {
  logInfo,
  logError,
};
