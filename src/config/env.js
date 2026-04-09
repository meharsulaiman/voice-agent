const fs = require("fs");
const path = require("path");
const dotenv = require("dotenv");

dotenv.config();

const requiredEnvVars = [
  "PUBLIC_URL",
  "TWILIO_AUTH_TOKEN",
  "OPENAI_API_KEY",
];

function ensureDirectory(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

const projectRoot = path.resolve(__dirname, "..", "..");
const publicDir = path.join(projectRoot, "public");
const audioDir = path.join(publicDir, "audio");
const ordersFilePath = path.join(projectRoot, "orders.xlsx");

ensureDirectory(publicDir);
ensureDirectory(audioDir);

function getMissingEnvVars() {
  return requiredEnvVars.filter((name) => !process.env[name]);
}

module.exports = {
  port: Number(process.env.PORT || 3000),
  publicUrl: (process.env.PUBLIC_URL || "").replace(/\/$/, ""),
  twilioAuthToken: process.env.TWILIO_AUTH_TOKEN || "",
  twilioPhoneNumber: process.env.TWILIO_PHONE_NUMBER || "",
  openAiApiKey: process.env.OPENAI_API_KEY || "",
  openAiModel: process.env.OPENAI_MODEL || "gpt-4o",
  openAiTtsModel: process.env.OPENAI_TTS_MODEL || "gpt-4o-mini-tts",
  openAiTtsVoice: process.env.OPENAI_TTS_VOICE || "alloy",
  openAiTtsInstructions: process.env.OPENAI_TTS_INSTRUCTIONS || "",
  storeName: process.env.STORE_NAME || "Ahad Store",
  projectRoot,
  publicDir,
  audioDir,
  ordersFilePath,
  getMissingEnvVars,
};
