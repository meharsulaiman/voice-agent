const test = require("node:test");
const assert = require("node:assert/strict");
const { extractOrderJson } = require("../src/services/openaiService");

test("extractOrderJson returns parsed JSON when SAVE_ORDER is present", () => {
  const text = `Thanks, your order is confirmed.
{"action":"SAVE_ORDER","name":"Ahmad Raza","items":"2kg rice","address":"Model Town"}`;

  assert.deepEqual(extractOrderJson(text), {
    action: "SAVE_ORDER",
    name: "Ahmad Raza",
    items: "2kg rice",
    address: "Model Town",
  });
});

test("extractOrderJson returns null when JSON is absent", () => {
  assert.equal(extractOrderJson("We are open from 9 AM to 10 PM."), null);
});
