// Text-to-speech through the browser's Web Speech API, using the device's own
// Mandarin voice (on iPhone these are the system voices from iOS).
import { speakableText } from "./pinyin.js";

const KEYS = { autoplay: "vocab_autoplay" };
const SPEECH_RATE = 0.8; // a little slower than natural, easier to follow while learning

const synth = typeof window !== "undefined" && "speechSynthesis" in window ? speechSynthesis : null;

// ── Settings (persisted per device) ───────────────────────────────────────────
const settings = { autoplay: true };
try {
  settings.autoplay = localStorage.getItem(KEYS.autoplay) !== "false";
} catch {
  // storage unavailable — defaults apply for this page load
}

export const getSettings = () => ({ ...settings });

export function setSetting(name, value) {
  settings[name] = value;
  try {
    localStorage.setItem(KEYS[name], String(value));
  } catch {
    // storage unavailable — setting lasts for this page load only
  }
}

// ── Voice selection ───────────────────────────────────────────────────────────
let voices = [];
let voice = null;
const listeners = new Set();

const langOf = (v) => v.lang.replace("_", "-").toLowerCase();
const isCantonese = (v) =>
  /^zh-hk$|^yue/.test(langOf(v)) || /cantonese|粤|廣東|sinji|sin-ji/i.test(v.name);

// Mandarin only: Cantonese voices (zh-HK / yue) would read pinyin-matched words
// with the wrong sounds, so they are never picked.
function score(v) {
  const lang = langOf(v);
  let s = 0;
  if (lang === "zh-cn") s += 20;
  else if (lang === "zh-tw") s += 10;
  if (/premium|enhanced|siri/i.test(v.name)) s += 5;
  return s;
}

function refreshVoices() {
  if (!synth) return;
  voices = synth.getVoices();
  const zh = voices.filter((v) => langOf(v).startsWith("zh") && !isCantonese(v));
  voice = zh.sort((a, b) => score(b) - score(a))[0] || null;
  for (const cb of listeners) cb();
}

if (synth) {
  refreshVoices();
  // Voices load asynchronously in Chrome / Android, so the list is often empty at first.
  synth.addEventListener?.("voiceschanged", refreshVoices);
}

// Calls cb whenever the voice list changes; returns an unsubscribe function.
export function onVoiceChange(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

// Optimistic while the voice list is still empty (it may not have loaded yet);
// false only when the list is known and holds no Mandarin voice.
export const canSpeak = () => !!synth && (!!voice || voices.length === 0);

// A hint to show when audio can't work on this device, or null when it can.
export function voiceProblem() {
  if (!synth) return "This browser has no speech support.";
  if (!canSpeak()) {
    return "No Mandarin voice found. On iPhone: Settings › Accessibility › Spoken Content › Voices › Chinese.";
  }
  return null;
}

// ── Speaking ──────────────────────────────────────────────────────────────────
// Safari 16.4+: ask for the "playback" audio session, so iOS does not treat speech
// as ambient sound that the ring/silent switch mutes.
function usePlaybackSession() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = "playback";
  } catch {
    // not supported — the system default applies
  }
}

// Browsers refuse to start speech until the page has seen a user gesture, and
// iOS Safari is strict about it. Speaking a silent utterance from the first tap
// unlocks later, programmatic speech (e.g. a question that auto-plays).
let unlocked = false;
export function unlockSpeech() {
  if (unlocked || !synth) return;
  unlocked = true;
  usePlaybackSession();
  const u = new SpeechSynthesisUtterance(" ");
  u.volume = 0;
  synth.speak(u);
}
if (typeof document !== "undefined") {
  // Bubble phase, after the tapped element's own handler: if that handler already
  // spoke, nothing is queued here. A silent utterance queued ahead of it would be
  // cancelled by speak(), and Safari can then drop the real one as well.
  for (const type of ["click", "keydown"]) {
    document.addEventListener(type, unlockSpeech);
  }
  // iOS can leave the speech queue stuck when a Home Screen app is backgrounded
  // mid-sentence, so clear it on the way out.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") stopSpeaking();
  });
}

export function stopSpeaking() {
  if (synth) synth.cancel();
}

// WebKit can garbage-collect an utterance that nothing references, cutting it off.
const queued = [];

// Speak each text in order, replacing whatever is playing. Only the Chinese
// characters of each text are spoken; returns false when there was nothing to say.
export function speak(...texts) {
  const parts = texts.map(speakableText).filter(Boolean);
  if (!parts.length || !synth) return false;
  // Re-read the voices: the ones held from an earlier load can go stale on iOS,
  // and an utterance with a stale voice plays nothing.
  refreshVoices();
  if (!canSpeak()) return false;
  usePlaybackSession();
  unlocked = true;
  // cancel() on an idle queue can swallow the next utterance in Safari.
  if (synth.speaking || synth.pending) synth.cancel();
  if (synth.paused) synth.resume();
  queued.length = 0;
  for (const part of parts) {
    const u = new SpeechSynthesisUtterance(part);
    if (voice) u.voice = voice;
    u.lang = voice ? voice.lang : "zh-CN";
    u.rate = SPEECH_RATE;
    queued.push(u);
    synth.speak(u);
  }
  return true;
}

// Speak a card's word, then its example sentence.
export const speakCard = (card) => speak(card.word, card.example);
