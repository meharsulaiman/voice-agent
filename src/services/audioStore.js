const fs = require("fs");
const path = require("path");
const { audioDir, publicUrl } = require("../config/env");
const { logError } = require("../utils/logger");

const AUDIO_TTL_MS = 60 * 1000;

function getAudioFileName(callSid) {
  return `${callSid}-${Date.now()}.mp3`;
}

async function saveAudioBuffer(callSid, audioBuffer) {
  const fileName = getAudioFileName(callSid);
  const filePath = path.join(audioDir, fileName);

  await fs.promises.writeFile(filePath, audioBuffer);
  scheduleDelete(filePath);

  return {
    filePath,
    publicUrl: `${publicUrl}/audio/${fileName}`,
  };
}

function scheduleDelete(filePath, ttlMs = AUDIO_TTL_MS) {
  const timer = setTimeout(async () => {
    try {
      await fs.promises.unlink(filePath);
    } catch (error) {
      if (error.code !== "ENOENT") {
        logError("Failed to delete audio file", error, { filePath });
      }
    }
  }, ttlMs);

  timer.unref();
}

async function cleanupStaleAudioFiles(ttlMs = AUDIO_TTL_MS) {
  const fileNames = await fs.promises.readdir(audioDir);
  const cutoff = Date.now() - ttlMs;

  await Promise.all(
    fileNames.map(async (fileName) => {
      const filePath = path.join(audioDir, fileName);
      const stats = await fs.promises.stat(filePath);

      if (stats.mtimeMs < cutoff) {
        try {
          await fs.promises.unlink(filePath);
        } catch (error) {
          if (error.code !== "ENOENT") {
            logError("Failed during stale audio cleanup", error, { filePath });
          }
        }
      }
    }),
  );
}

module.exports = {
  AUDIO_TTL_MS,
  saveAudioBuffer,
  cleanupStaleAudioFiles,
};
