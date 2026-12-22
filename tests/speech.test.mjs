// Run with: node --test tests/speech.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";

const log = [];
const handlers = {};
let voiceList = [{ name: "Old", lang: "zh-CN" }];

globalThis.window = globalThis;
globalThis.speechSynthesis = {
  speaking: false,
  pending: false,
  paused: false,
  getVoices: () => voiceList,
  speak: (u) => log.push(u),
  cancel: () => log.push("cancel"),
  resume: () => log.push("resume"),
};
globalThis.SpeechSynthesisUtterance = class {
  constructor(text) {
    this.text = text;
  }
};
globalThis.document = {
  visibilityState: "visible",
  addEventListener: (type, fn) => {
    handlers[type] = fn;
  },
};
Object.defineProperty(globalThis, "navigator", { value: { audioSession: { type: "auto" } } });

const { speak } = await import("../pwa/speech.js");

test("first tap that speaks queues only the real utterance, with a fresh voice", () => {
  voiceList = [{ name: "New", lang: "zh-CN" }];
  assert.equal(speak("你好"), true);
  handlers.click(); // bubbles to the document after the button's own handler
  assert.deepEqual(
    log.map((u) => u.text ?? u),
    ["你好"]
  );
  assert.equal(log[0].voice.name, "New");
  assert.equal(navigator.audioSession.type, "playback");
});

test("a busy, paused queue is cleared and resumed first", () => {
  log.length = 0;
  Object.assign(speechSynthesis, { speaking: true, paused: true });
  speak("再见");
  assert.deepEqual(
    log.map((u) => u.text ?? u),
    ["cancel", "resume", "再见"]
  );
});

test("backgrounding the app clears the queue", () => {
  log.length = 0;
  document.visibilityState = "hidden";
  handlers.visibilitychange();
  assert.deepEqual(log, ["cancel"]);
});
