const OpenAI = require("openai");
const { openAiApiKey, openAiModel } = require("../config/env");
const { SYSTEM_PROMPT } = require("../config/systemPrompt");
const { logInfo } = require("../utils/logger");

const client = new OpenAI({
  apiKey: openAiApiKey,
});

const ACTION_REGEX = /\{[\s\S]*?"action"\s*:\s*"(SAVE_ORDER|END_CALL)"[\s\S]*?\}/;

function extractActionJson(text) {
  const match = text.match(ACTION_REGEX);

  if (!match) {
    return null;
  }

  try {
    return JSON.parse(match[0]);
  } catch (_error) {
    return null;
  }
}

function stripActionJson(text) {
  return text.replace(ACTION_REGEX, "").trim();
}

function sanitizeAssistantReply(text) {
  const trimmed = text.trim();

  if (!trimmed) {
    return "I'm sorry, could you please repeat that?";
  }

  const sentences = trimmed.match(/[^.!?]+[.!?]?/g);
  if (!sentences) {
    return trimmed;
  }

  return sentences.slice(0, 2).join(" ").trim();
}

function validateOrder(parsed) {
  if (!parsed || parsed.action !== "SAVE_ORDER") return null;
  const { name, items, address } = parsed;

  if (!name || !items || !address) return null;
  if (name.trim() === "" || items.trim() === "" || address.trim() === "") return null;

  return parsed;
}

async function generateAssistantReply(history) {
  const messages = [
    { role: "system", content: SYSTEM_PROMPT },
    ...history,
  ];

  const t0 = Date.now();
  const stream = await client.chat.completions.create({
    model: openAiModel,
    temperature: 0,
    max_tokens: 150,
    messages,
    stream: true,
  });

  let fullText = "";
  let firstTokenMs = null;

  for await (const chunk of stream) {
    const delta = chunk.choices[0]?.delta?.content || "";
    if (delta && firstTokenMs === null) {
      firstTokenMs = Date.now() - t0;
    }
    fullText += delta;
  }

  const totalMs = Date.now() - t0;
  logInfo("Chat stream done", { firstTokenMs, totalMs, rawText: fullText.trim() });

  const parsed = extractActionJson(fullText);
  const order = validateOrder(parsed);
  const endCall = parsed?.action === "END_CALL" ? true : false;

  return {
    rawText: fullText,
    spokenText: sanitizeAssistantReply(stripActionJson(fullText)),
    order,
    endCall,
  };
}

module.exports = {
  generateAssistantReply,
};
