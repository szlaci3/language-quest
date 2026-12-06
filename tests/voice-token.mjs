import assert from "node:assert/strict";
import { issueSession } from "../netlify/functions/voice-session.ts";
import { tramTasks } from "../src/tram/tasks.ts";

const url = "https://city.example/api/voice-session";
const request = (body = { mission: "bakery" }, origin = new URL(url).origin) =>
  new Request(url, {
    method: "POST",
    headers: { origin },
    body: JSON.stringify(body),
  });
const env = { GEMINI_API_KEY: "server-only-test" };
assert.equal((await issueSession(request(), {})).status, 503);
assert.equal((await issueSession(request({}), env)).status, 400);
assert.equal((await issueSession(request({ tramTask: "unknown" }), env)).status, 400);
assert.equal((await issueSession(request({ mission: "bakery", tramTask: tramTasks[0].id }), env)).status, 400);
assert.equal(
  (await issueSession(request(undefined, "https://elsewhere.example"), env))
    .status,
  403,
);
let constraints;
globalThis.fetch = async (endpoint, opts) => {
  assert.equal(new URL(endpoint).hostname, "generativelanguage.googleapis.com");
  assert.equal(opts.headers["x-goog-api-key"], env.GEMINI_API_KEY);
  constraints = JSON.parse(opts.body);
  return Response.json({ name: "auth_tokens/test-ticket" });
};
for (const model of ["gemini-3.8-live", "gemini-3.1-flash-live-preview"]) {
  const response = await issueSession(request(), {
    ...env,
    GEMINI_LIVE_MODEL: model,
  });
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  const ticket = await response.json();
  assert(!JSON.stringify(ticket).includes(env.GEMINI_API_KEY));
  assert.deepEqual(ticket.setup, constraints.bidiGenerateContentSetup);
  assert.equal(ticket.setup.model, "models/" + model);
  const transcription = ticket.setup.inputAudioTranscription;
  assert.deepEqual(transcription.languageCodes, ["nl"]);
  assert.equal(transcription.mode, "VERBATIM");
  for (const word of [
    "rechtdoor",
    "kruispunt",
    "linksaf",
    "rechtsaf",
    "oversteken",
    "bakkerij",
    "boekhandel",
    "fietsenwinkel",
  ]) {
    assert(transcription.customVocabulary.includes(word));
  }
  assert.equal(ticket.asynchronous, model === "gemini-3.8-live");
  assert.equal(constraints.uses, 1);
  assert(
    Date.parse(constraints.newSessionExpireTime) <
      Date.parse(constraints.expireTime),
  );
}
for (const task of tramTasks) {
  const tramResponse = await issueSession(request({ tramTask: task.id }), env);
  assert.equal(tramResponse.status, 200);
  const tramTicket = await tramResponse.json();
  assert.deepEqual(tramTicket.setup, constraints.bidiGenerateContentSetup);
  assert.equal(tramTicket.setup.model, "models/gemini-3.8-live");
  assert.deepEqual(tramTicket.setup.generationConfig.responseModalities, ["AUDIO"]);
  assert.equal(tramTicket.setup.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName, "Charon");
  assert.equal(tramTicket.setup.inputAudioTranscription, undefined);
  assert.equal(tramTicket.setup.tools, undefined);
  assert(tramTicket.setup.systemInstruction.parts[0].text.includes(task.question));
}
globalThis.fetch = async () => new Response(null, { status: 429 });
assert.equal((await issueSession(request(), env)).status, 429);
console.log("Voice token broker checks passed");
