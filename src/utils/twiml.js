const twilio = require("twilio");

function createGatherResponse({
  prompt,
  action,
  playUrl,
  gatherInput = "speech",
  speechTimeout = "auto",
  enhanced = true,
}) {
  const response = new twilio.twiml.VoiceResponse();
  const gather = response.gather({
    input: gatherInput,
    action,
    method: "POST",
    speechTimeout,
    enhanced,
  });

  if (playUrl) {
    gather.play(playUrl);
  } else if (prompt) {
    gather.say({ voice: "alice" }, prompt);
  }

  return response;
}

function createSayAndHangupResponse(message) {
  const response = new twilio.twiml.VoiceResponse();
  response.say({ voice: "alice" }, message);
  response.hangup();
  return response;
}

module.exports = {
  createGatherResponse,
  createSayAndHangupResponse,
};
