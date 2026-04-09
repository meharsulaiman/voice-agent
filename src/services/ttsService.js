const OpenAI = require("openai");
const {
  openAiApiKey,
  openAiTtsInstructions,
  openAiTtsModel,
  openAiTtsVoice,
} = require("../config/env");

const client = new OpenAI({
  apiKey: openAiApiKey,
});

async function synthesizeSpeech(text) {
  const t0 = Date.now();
  const response = await client.audio.speech.create({
    model: openAiTtsModel,
    voice: openAiTtsVoice,
    input: text,
    response_format: "mp3",
    ...(openAiTtsInstructions ? { instructions: openAiTtsInstructions } : {}),
  });

  const buffer = Buffer.from(await response.arrayBuffer());
  console.log(`[INFO] 🔊 TTS done (${Date.now() - t0}ms) — ${buffer.length} bytes`);
  return buffer;
}

module.exports = {
  synthesizeSpeech,
};
