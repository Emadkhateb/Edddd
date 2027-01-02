// server.ts
import express from "express";
import dotenv from "dotenv";
import path from "path";
import fs from "fs";
import os from "os";
import crypto from "crypto";
import { execFile } from "child_process";
import { promisify } from "util";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
var execFileAsync = promisify(execFile);
dotenv.config();
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var PORT = 3e3;
var app = express();
app.use(express.json({ limit: "20mb" }));
app.use("/api", (req, res, next) => {
  const origin = req.headers.origin;
  if (origin && (origin === "https://localhost" || origin === "http://localhost" || origin === "capacitor://localhost" || origin.startsWith("http://localhost:") || origin.startsWith("https://localhost:"))) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  }
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }
  next();
});
var ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } }
});
var audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: { headers: { "User-Agent": "aistudio-build" } }
});
function ensureApiKey(res) {
  if (!process.env.GEMINI_API_KEY) {
    res.status(500).json({
      error: "\u0645\u0641\u062A\u0627\u062D \u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A \u063A\u064A\u0631 \u0645\u0636\u0628\u0648\u0637 \u0639\u0644\u0649 \u0627\u0644\u062E\u0627\u062F\u0645. \u064A\u0631\u062C\u0649 \u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646 \u0644\u0648\u062D\u0629 \u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0648\u0627\u0644\u0623\u0633\u0631\u0627\u0631."
    });
    return false;
  }
  return true;
}
function formatApiError(err) {
  const e = err;
  const msg = e?.message || "\u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u0628\u062E\u062F\u0645\u0629 \u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A.";
  if (e?.status === 429 || msg.includes("RESOURCE_EXHAUSTED")) {
    return { status: 429, message: "\u062A\u0645 \u062A\u062C\u0627\u0648\u0632 \u062D\u062F \u0627\u0644\u0637\u0644\u0628\u0627\u062A \u0627\u0644\u0645\u0624\u0642\u062A. \u064A\u0631\u062C\u0649 \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0629 \u0628\u0639\u062F \u0642\u0644\u064A\u0644." };
  }
  if (e?.status === 403 || msg.includes("API_KEY_INVALID") || msg.includes("PERMISSION_DENIED")) {
    return { status: e?.status || 403, message: "\u062A\u0639\u0630\u0651\u0631 \u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646 \u0635\u0644\u0627\u062D\u064A\u0629 \u0645\u0641\u062A\u0627\u062D \u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A." };
  }
  if (e?.status === 404 || msg.includes("no longer available") || msg.includes("NOT_FOUND")) {
    return {
      status: e?.status || 404,
      message: "\u0627\u0644\u0646\u0645\u0648\u0630\u062C \u0627\u0644\u0645\u0637\u0644\u0648\u0628 \u063A\u064A\u0631 \u0645\u062A\u0627\u062D \u062D\u0627\u0644\u064A\u0627\u064B. \u064A\u0631\u062C\u0649 \u062A\u062D\u062F\u064A\u062B \u0627\u0644\u0635\u0641\u062D\u0629 \u0648\u0625\u0639\u0627\u062F\u0629 \u0646\u0634\u0631 \u0627\u0644\u062A\u0637\u0628\u064A\u0642 \u0628\u0623\u062D\u062F\u062B \u0646\u0633\u062E\u0629."
    };
  }
  if (e?.status === 400) {
    return { status: 400, message: "\u062A\u0639\u0630\u0651\u0631 \u062A\u062D\u0644\u064A\u0644 \u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u0635\u0648\u062A\u064A \u0623\u0648 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0645\u0631\u0633\u0644\u0629. \u064A\u0631\u062C\u0649 \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0629 \u0628\u0645\u0642\u0637\u0639 \u0622\u062E\u0631." };
  }
  return { status: e?.status && e.status >= 400 ? e.status : 500, message: msg };
}
function splitTranscriptIntoPhrases(rawText, maxWords = 4) {
  const clean = rawText.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const clauses = clean.split(/(?<=[.!?؟؛،,;:])\s+/).map((s) => s.trim()).filter(Boolean);
  const phrases = [];
  for (const clause of clauses) {
    const words = clause.split(/\s+/).filter(Boolean);
    if (words.length <= maxWords) {
      phrases.push(words.join(" "));
    } else {
      const count = Math.ceil(words.length / maxWords);
      const base = Math.floor(words.length / count);
      const rem = words.length % count;
      let idx = 0;
      for (let i = 0; i < count; i++) {
        const sz = base + (i < rem ? 1 : 0);
        const chunk = words.slice(idx, idx + sz).join(" ").trim();
        if (chunk) phrases.push(chunk);
        idx += sz;
      }
    }
  }
  return phrases;
}
function parseJsonClean(raw) {
  const cleaned = (raw || "{}").trim().replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```$/i, "").trim();
  return JSON.parse(cleaned || "{}");
}
app.post("/api/ai/script", async (req, res) => {
  if (!ensureApiKey(res)) return;
  const { topic, tone, platform, durationSec, locale } = req.body || {};
  if (!topic || typeof topic !== "string" || topic.trim().length < 2) {
    res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u0643\u062A\u0627\u0628\u0629 \u0645\u0648\u0636\u0648\u0639 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0623\u0648\u0644\u0627\u064B." });
    return;
  }
  const targetDur = Math.max(8, Math.min(180, Number(durationSec) || 18));
  const langLabel = locale === "en" ? "English" : "Arabic (Modern Standard, crisp and natural)";
  try {
    const interaction = await ai.interactions.create({
      model: "gemini-3.5-flash-lite",
      system_instruction: `You are a senior video director and scriptwriter. Write engaging, tight, ready-to-record video scripts in ${langLabel}. Keep narration punchy and fit cleanly within ${targetDur} seconds. Output strictly valid JSON matching the schema.`,
      input: `Topic: ${topic.trim()}
Tone: ${String(tone || "\u0633\u064A\u0646\u0645\u0627\u0626\u064A")}
Platform: ${String(platform || "\u0631\u064A\u0644\u0632 / \u062A\u064A\u0643 \u062A\u0648\u0643")}
Target Duration: ${targetDur} seconds`,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            title: { type: "string", description: "Short catchy video title" },
            hook: { type: "string", description: "Strong opening hook for the first 3 seconds" },
            voiceoverText: {
              type: "string",
              description: "Complete natural voiceover script ready for narration"
            },
            scenes: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  start: { type: "number", description: "Start time in seconds" },
                  end: { type: "number", description: "End time in seconds" },
                  caption: { type: "string", description: "Short on-screen caption text" },
                  visualNote: { type: "string", description: "Brief camera/editing direction" }
                },
                required: ["start", "end", "caption", "visualNote"]
              }
            }
          },
          required: ["title", "hook", "voiceoverText", "scenes"]
        }
      },
      store: false
    });
    res.json(parseJsonClean(interaction.output_text));
  } catch (err) {
    const info = formatApiError(err);
    res.status(info.status).json({ error: info.message });
  }
});
app.post("/api/ai/voiceover", async (req, res) => {
  if (!ensureApiKey(res)) return;
  const { text, voice, style, locale } = req.body || {};
  if (!text || typeof text !== "string" || text.trim().length < 2) {
    res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u0625\u062F\u062E\u0627\u0644 \u0646\u0635 \u0627\u0644\u062A\u0639\u0644\u064A\u0642 \u0627\u0644\u0635\u0648\u062A\u064A \u0623\u0648\u0644\u0627\u064B." });
    return;
  }
  const allowedVoices = ["Kore", "Puck", "Charon", "Fenrir", "Zephyr"];
  const selectedVoice = allowedVoices.includes(voice) ? voice : "Charon";
  const styleDesc = typeof style === "string" && style.trim() ? style.trim() : "Clear, warm, expressive Arabic documentary narrator with natural pacing";
  try {
    const interaction = await audioAi.interactions.create({
      model: "gemini-3.8-flash-lite-tts",
      input: [
        {
          type: "text",
          text: text.trim().slice(0, 2200),
          annotations: [
            {
              type: "speech_metadata",
              style: styleDesc
            }
          ]
        }
      ],
      response_format: { type: "audio" },
      generation_config: {
        speech_config: [
          {
            language: locale === "en" ? "en-US" : "ar-XA",
            voice: selectedVoice
          }
        ]
      },
      store: false
    });
    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({ error: "\u0644\u0645 \u064A\u062A\u0645 \u0625\u0631\u062C\u0627\u0639 \u0645\u0644\u0641 \u0635\u0648\u062A\u064A \u0645\u0646 \u0627\u0644\u062E\u062F\u0645\u0629. \u062D\u0627\u0648\u0644 \u0635\u064A\u0627\u063A\u0629 \u0627\u0644\u0646\u0635 \u0645\u062C\u062F\u062F\u0627\u064B." });
      return;
    }
    res.json({
      audioBase64: audio.data,
      mimeType: audio.mime_type || "audio/wav"
    });
  } catch (err) {
    const info = formatApiError(err);
    res.status(info.status).json({ error: info.message });
  }
});
app.post("/api/ai/auto-color", async (req, res) => {
  if (!ensureApiKey(res)) return;
  const { imageBase64, mood, locale } = req.body || {};
  if (!imageBase64 || typeof imageBase64 !== "string") {
    res.status(400).json({ error: "\u0644\u0645 \u062A\u062A\u0648\u0641\u0651\u0631 \u0644\u0642\u0637\u0629 \u0625\u0637\u0627\u0631 \u0644\u062A\u062D\u0644\u064A\u0644\u0647\u0627." });
    return;
  }
  const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, "");
  const langLabel = locale === "en" ? "English" : "Arabic";
  try {
    const interaction = await ai.interactions.create({
      model: "gemini-3.5-flash-lite",
      system_instruction: `You are a professional DaVinci Resolve colorist. Analyze the video frame and return refined, cinematic color-grading adjustments matching the requested mood. Keep values subtle and tasteful. Write "note" in ${langLabel}.`,
      input: [
        {
          type: "image",
          mime_type: "image/jpeg",
          data: cleanBase64
        },
        {
          type: "text",
          text: `Target mood: ${String(mood || "\u0633\u064A\u0646\u0645\u0627\u0626\u064A \u0645\u062A\u0648\u0627\u0632\u0646")}`
        }
      ],
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            exposure: { type: "integer" },
            contrast: { type: "integer" },
            highlights: { type: "integer" },
            shadows: { type: "integer" },
            saturation: { type: "integer" },
            temperature: { type: "integer" },
            tint: { type: "integer" },
            fade: { type: "integer" },
            vignette: { type: "integer" },
            grain: { type: "integer" },
            note: { type: "string", description: "Short explanation of the look applied" }
          },
          required: [
            "exposure",
            "contrast",
            "highlights",
            "shadows",
            "saturation",
            "temperature",
            "tint",
            "fade",
            "vignette",
            "grain",
            "note"
          ]
        }
      },
      store: false
    });
    const parsed = parseJsonClean(interaction.output_text);
    const clamp = (n, min, max) => Math.max(min, Math.min(max, Math.round(Number(n) || 0)));
    res.json({
      exposure: clamp(parsed.exposure, -45, 45),
      contrast: clamp(parsed.contrast, -30, 50),
      highlights: clamp(parsed.highlights, -50, 40),
      shadows: clamp(parsed.shadows, -40, 50),
      saturation: clamp(parsed.saturation, -100, 50),
      temperature: clamp(parsed.temperature, -50, 50),
      tint: clamp(parsed.tint, -35, 35),
      fade: clamp(parsed.fade, 0, 45),
      vignette: clamp(parsed.vignette, 0, 60),
      grain: clamp(parsed.grain, 0, 45),
      note: String(parsed.note || "")
    });
  } catch (err) {
    const info = formatApiError(err);
    res.status(info.status).json({ error: info.message });
  }
});
app.post("/api/ai/viral-pack", async (req, res) => {
  if (!ensureApiKey(res)) return;
  const { projectTitle, captions, platform, locale } = req.body || {};
  const captionText = Array.isArray(captions) ? captions.join(" | ") : "";
  const langLabel = locale === "en" ? "English" : "Arabic";
  try {
    const interaction = await ai.interactions.create({
      model: "gemini-3.5-flash-lite",
      system_instruction: `You are a social video packaging specialist. Create high-retention titles, description, hashtags, and practical editing tips in ${langLabel}. Output strictly valid JSON.`,
      input: `Project Title: ${String(projectTitle || "")}
Platform: ${String(platform || "\u0631\u064A\u0644\u0632 / \u064A\u0648\u062A\u064A\u0648\u0628")}
Timeline Captions: ${captionText}`,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            titles: { type: "array", items: { type: "string" } },
            description: { type: "string" },
            hashtags: { type: "array", items: { type: "string" } },
            pinnedComment: { type: "string" },
            editingTips: { type: "array", items: { type: "string" } }
          },
          required: ["titles", "description", "hashtags", "pinnedComment", "editingTips"]
        }
      },
      store: false
    });
    res.json(parseJsonClean(interaction.output_text));
  } catch (err) {
    const info = formatApiError(err);
    res.status(info.status).json({ error: info.message });
  }
});
async function runFfmpegToWav(inPath, outPath, withFilters) {
  const args = ["-y", "-i", inPath, "-map", "0:a:0?", "-vn", "-ac", "1", "-ar", "16000", "-t", "120"];
  if (withFilters) {
    args.push("-af", "highpass=f=80,lowpass=f=8000,dynaudnorm=f=150:g=15");
  }
  args.push("-c:a", "pcm_s16le", outPath);
  await execFileAsync("ffmpeg", args, { timeout: 3e4, maxBuffer: 4 * 1024 * 1024 });
}
async function extractCleanWavWithFfmpeg(inputBuffer, extHint = ".bin") {
  const safeExt = /^[a-z0-9.]{1,10}$/i.test(extHint) ? extHint : ".bin";
  const id = crypto.randomUUID();
  const inPath = path.join(os.tmpdir(), `cc-in-${id}${safeExt}`);
  const outPath = path.join(os.tmpdir(), `cc-out-${id}.wav`);
  try {
    await fs.promises.writeFile(inPath, inputBuffer);
    try {
      await runFfmpegToWav(inPath, outPath, true);
    } catch {
      await runFfmpegToWav(inPath, outPath, false);
    }
    return await fs.promises.readFile(outPath);
  } finally {
    await fs.promises.unlink(inPath).catch(() => void 0);
    await fs.promises.unlink(outPath).catch(() => void 0);
  }
}
function readRawRequestBody(req, maxBytes = 60 * 1024 * 1024) {
  if (Buffer.isBuffer(req.body)) {
    return Promise.resolve(req.body);
  }
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      total += buf.length;
      if (total > maxBytes) {
        req.destroy();
        reject(new Error("FILE_TOO_LARGE"));
        return;
      }
      chunks.push(buf);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}
function analyzePcmWav(wavBuf) {
  let dataOffset = 44;
  let dataSize = Math.max(0, wavBuf.length - 44);
  if (wavBuf.length > 12 && wavBuf.toString("ascii", 0, 4) === "RIFF") {
    let off = 12;
    while (off + 8 <= wavBuf.length) {
      const chunkId = wavBuf.toString("ascii", off, off + 4);
      const chunkSize = wavBuf.readUInt32LE(off + 4);
      if (chunkId === "data") {
        dataOffset = off + 8;
        dataSize = Math.min(chunkSize, wavBuf.length - dataOffset);
        break;
      }
      off += 8 + chunkSize + chunkSize % 2;
    }
  }
  const sampleRate = wavBuf.length >= 28 ? wavBuf.readUInt32LE(24) || 16e3 : 16e3;
  const totalSamples = Math.floor(dataSize / 2);
  const duration = totalSamples / sampleRate;
  if (totalSamples < 100 || !Number.isFinite(duration)) {
    return { duration: 0, silences: [], speechRanges: [], peakAmp: 0 };
  }
  const win = Math.max(1, Math.floor(sampleRate * 0.1));
  const energies = [];
  let peakAmp = 0;
  for (let i = 0; i < totalSamples; i += win) {
    const end = Math.min(totalSamples, i + win);
    let sumSq = 0;
    for (let j = i; j < end; j++) {
      const s = wavBuf.readInt16LE(dataOffset + j * 2) / 32768;
      sumSq += s * s;
      const abs = Math.abs(s);
      if (abs > peakAmp) peakAmp = abs;
    }
    energies.push(Math.sqrt(sumSq / Math.max(1, end - i)));
  }
  const avgE = energies.reduce((a, b) => a + b, 0) / Math.max(1, energies.length);
  const silThresh = Math.max(0.014, avgE * 0.24);
  const silences = [];
  let silStart = null;
  for (let i = 0; i < energies.length; i++) {
    const t = i * 0.1;
    if (energies[i] < silThresh) {
      if (silStart === null) silStart = t;
    } else if (silStart !== null) {
      if (t - silStart >= 0.48) {
        silences.push({ start: Number(silStart.toFixed(2)), end: Number(t.toFixed(2)) });
      }
      silStart = null;
    }
  }
  if (silStart !== null && duration - silStart >= 0.48) {
    silences.push({ start: Number(silStart.toFixed(2)), end: Number(duration.toFixed(2)) });
  }
  const speechRanges = [];
  let cur = 0;
  for (const s of silences) {
    if (s.start - cur >= 0.25) {
      speechRanges.push({ start: Number(cur.toFixed(2)), end: Number(s.start.toFixed(2)) });
    }
    cur = Math.max(cur, s.end);
  }
  if (duration - cur >= 0.25) {
    speechRanges.push({ start: Number(cur.toFixed(2)), end: Number(duration.toFixed(2)) });
  }
  return { duration: Number(duration.toFixed(2)), silences, speechRanges, peakAmp };
}
async function transcribeWavWithFallback(wavBuf, locale) {
  const wavBase64 = wavBuf.toString("base64");
  const primaryPrompt = locale === "en" ? "Transcribe all spoken words or sung lyrics in this audio accurately with natural punctuation. Ignore background music and output only the transcribed text." : "\u0641\u0631\u0651\u063A \u062C\u0645\u064A\u0639 \u0627\u0644\u0643\u0644\u0645\u0627\u062A \u0627\u0644\u0645\u0646\u0637\u0648\u0642\u0629 \u0623\u0648 \u0627\u0644\u0645\u063A\u0646\u0651\u0627\u0629 \u0641\u064A \u0647\u0630\u0627 \u0627\u0644\u0635\u0648\u062A \u0628\u062F\u0642\u0629 \u062A\u0627\u0645\u0629 \u0648\u0628\u0646\u0641\u0633 \u0644\u063A\u0629 \u0627\u0644\u0645\u062A\u0643\u0644\u0645 \u0645\u0639 \u0639\u0644\u0627\u0645\u0627\u062A \u0627\u0644\u062A\u0631\u0642\u064A\u0645\u060C \u062D\u062A\u0649 \u0644\u0648 \u0643\u0627\u0646\u062A \u0647\u0646\u0627\u0643 \u0645\u0648\u0633\u064A\u0642\u0649 \u0641\u064A \u0627\u0644\u062E\u0644\u0641\u064A\u0629. \u0623\u0639\u062F \u0627\u0644\u0646\u0635 \u0627\u0644\u0645\u0641\u0631\u0651\u063A \u0641\u0642\u0637 \u062F\u0648\u0646 \u0623\u064A \u0645\u0642\u062F\u0645\u0627\u062A \u0623\u0648 \u0634\u0631\u062D.";
  try {
    const interaction = await audioAi.interactions.create({
      model: "gemini-3.5-transcribe",
      input: [
        { type: "audio", data: wavBase64, mime_type: "audio/wav" },
        { type: "text", text: primaryPrompt }
      ],
      store: false
    });
    const text = interaction.output_text?.trim() || "";
    if (text.length > 0) {
      return { text, engine: "gemini-3.5-transcribe" };
    }
  } catch (err) {
    const e = err;
    console.error("[transcribe] primary failed:", e?.status, e?.message);
    if (e?.status === 403 || e?.status === 429 || (e?.message || "").includes("API_KEY_INVALID")) {
      throw err;
    }
  }
  const fbPrompt = locale === "en" ? "Listen carefully and transcribe verbatim every spoken word or lyric in this audio. Output ONLY the exact transcript. If there is truly zero speech or singing, output an empty string." : "\u0627\u0633\u062A\u0645\u0639 \u062C\u064A\u062F\u0627\u064B \u0644\u0647\u0630\u0627 \u0627\u0644\u0645\u0642\u0637\u0639 \u0627\u0644\u0635\u0648\u062A\u064A \u0648\u0641\u0631\u0651\u063A \u062D\u0631\u0641\u064A\u0627\u064B \u0643\u0644 \u0643\u0644\u0645\u0629 \u0645\u0646\u0637\u0648\u0642\u0629 \u0623\u0648 \u062C\u0645\u0644\u0629 \u062A\u064F\u0642\u0627\u0644 \u0623\u0648 \u062A\u064F\u063A\u0646\u0651\u0649 \u0641\u064A\u0647 \u0628\u0646\u0641\u0633 \u0644\u063A\u062A\u0647\u0627. \u0623\u062E\u0631\u062C \u0627\u0644\u0646\u0635 \u0641\u0642\u0637 \u062F\u0648\u0646 \u0623\u064A \u0634\u0631\u062D \u0623\u0648 \u0648\u0635\u0641 \u0644\u0644\u0645\u0648\u0633\u064A\u0642\u0649. \u0625\u0630\u0627 \u0644\u0645 \u064A\u0648\u062C\u062F \u0623\u064A \u0643\u0644\u0627\u0645 \u0623\u0648 \u063A\u0646\u0627\u0621 \u0646\u0647\u0627\u0626\u064A\u0627\u064B \u0623\u062E\u0631\u062C \u0646\u0635\u0627\u064B \u0641\u0627\u0631\u063A\u0627\u064B.";
  const fb = await ai.interactions.create({
    model: "gemini-3.5-flash-lite",
    input: [
      { type: "audio", data: wavBase64, mime_type: "audio/wav" },
      { type: "text", text: fbPrompt }
    ],
    store: false
  });
  const rawFallback = (fb.output_text || "").replace(/^["'«»]+|["'«»]+$/g, "").trim();
  const isEmptyMarker = !rawFallback || /^(\[.*\]|\(.*\)|لا يوجد كلام.*|لا يوجد أي كلام.*|فارغ|نص فارغ|بدون كلام|موسيقى فقط|صمت)$/i.test(
    rawFallback
  );
  return {
    text: isEmptyMarker ? "" : rawFallback,
    engine: "gemini-3.5-flash-lite"
  };
}
app.post(
  "/api/ai/extract-and-transcribe",
  express.raw({ type: "*/*", limit: "60mb" }),
  async (req, res) => {
    if (!ensureApiKey(res)) return;
    let body;
    try {
      body = await readRawRequestBody(req, 60 * 1024 * 1024);
    } catch (e) {
      const tooBig = e.message === "FILE_TOO_LARGE";
      res.status(tooBig ? 413 : 400).json({
        error: tooBig ? "\u062D\u062C\u0645 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0643\u0628\u064A\u0631 \u062C\u062F\u0627\u064B. \u062C\u0631\u0651\u0628 \u0645\u0642\u0637\u0639\u0627\u064B \u0623\u0635\u063A\u0631 \u0645\u0646 30 \u0645\u064A\u062C\u0627\u0628\u0627\u064A\u062A." : "\u0644\u0645 \u064A\u0635\u0644 \u0645\u0644\u0641 \u0641\u064A\u062F\u064A\u0648 \u0623\u0648 \u0635\u0648\u062A \u0635\u0627\u0644\u062D \u0644\u0644\u0627\u0633\u062A\u062E\u0631\u0627\u062C."
      });
      return;
    }
    if (!Buffer.isBuffer(body) || body.length < 64) {
      res.status(400).json({ error: "\u0644\u0645 \u064A\u0635\u0644 \u0645\u0644\u0641 \u0641\u064A\u062F\u064A\u0648 \u0623\u0648 \u0635\u0648\u062A \u0635\u0627\u0644\u062D \u0644\u0644\u0627\u0633\u062A\u062E\u0631\u0627\u062C." });
      return;
    }
    const locale = String(req.query.locale || "ar");
    const contentType = String(req.headers["content-type"] || "").toLowerCase();
    const ext = contentType.includes("webm") ? ".webm" : contentType.includes("quicktime") || contentType.includes("mov") ? ".mov" : contentType.includes("mpeg") || contentType.includes("mp3") ? ".mp3" : contentType.includes("wav") ? ".wav" : contentType.includes("ogg") ? ".ogg" : contentType.includes("m4a") ? ".m4a" : ".mp4";
    try {
      const wavBuf = await extractCleanWavWithFfmpeg(body, ext);
      const pcm = analyzePcmWav(wavBuf);
      if (pcm.duration < 0.25 || pcm.peakAmp < 5e-4) {
        res.json({
          text: "",
          phrases: [],
          duration: pcm.duration,
          silences: pcm.silences,
          speechRanges: pcm.speechRanges,
          noAudio: true
        });
        return;
      }
      const { text, engine } = await transcribeWavWithFallback(wavBuf, locale);
      res.json({
        text,
        phrases: splitTranscriptIntoPhrases(text, 4),
        duration: pcm.duration,
        silences: pcm.silences,
        speechRanges: pcm.speechRanges,
        engine
      });
    } catch (err) {
      const msg = err?.message || "";
      console.error("[extract-and-transcribe] error:", msg);
      if (msg.includes("does not contain any stream") || msg.includes("Output file is empty") || msg.includes("matches no streams")) {
        res.json({
          text: "",
          phrases: [],
          duration: 0,
          silences: [],
          speechRanges: [],
          noAudio: true
        });
        return;
      }
      if (msg.includes("Invalid data found") || msg.includes("moov atom not found")) {
        res.status(400).json({
          error: "\u062A\u0639\u0630\u0651\u0631 \u0642\u0631\u0627\u0621\u0629 \u0635\u064A\u063A\u0629 \u0647\u0630\u0627 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 \u0639\u0644\u0649 \u0627\u0644\u062E\u0627\u062F\u0645. \u062C\u0631\u0651\u0628 \u062A\u0635\u062F\u064A\u0631\u0647 \u0623\u0648 \u0625\u0639\u0627\u062F\u0629 \u062D\u0641\u0638\u0647 \u0628\u0635\u064A\u063A\u0629 MP4 \u0639\u0627\u062F\u064A\u0629."
        });
        return;
      }
      const info = formatApiError(err);
      res.status(info.status).json({ error: info.message });
    }
  }
);
app.post("/api/ai/transcribe", async (req, res) => {
  if (!ensureApiKey(res)) return;
  const { audioBase64, mimeType, locale } = req.body || {};
  if (!audioBase64 || typeof audioBase64 !== "string") {
    res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u0627\u062E\u062A\u064A\u0627\u0631 \u0645\u0644\u0641 \u0635\u0648\u062A\u064A \u0644\u0644\u062A\u0641\u0631\u064A\u063A." });
    return;
  }
  const cleanBase64 = audioBase64.replace(/^data:[^;]+;base64,/, "");
  const mime = String(mimeType || "audio/wav").toLowerCase();
  try {
    let wavBuf = Buffer.from(cleanBase64, "base64");
    if (wavBuf.length < 100) {
      res.status(400).json({ error: "\u062A\u0639\u0630\u0651\u0631 \u062A\u062D\u0644\u064A\u0644 \u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u0635\u0648\u062A\u064A \u0623\u0648 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0645\u0631\u0633\u0644\u0629. \u064A\u0631\u062C\u0649 \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0629 \u0628\u0645\u0642\u0637\u0639 \u0622\u062E\u0631." });
      return;
    }
    const isDirectWav = mime === "audio/wav" || mime === "audio/wave" || mime === "audio/x-wav";
    if (!isDirectWav) {
      const ext = mime.includes("mp4") ? ".mp4" : mime.includes("webm") ? ".webm" : mime.includes("mp3") || mime.includes("mpeg") ? ".mp3" : ".bin";
      wavBuf = await extractCleanWavWithFfmpeg(wavBuf, ext);
    }
    const { text, engine } = await transcribeWavWithFallback(wavBuf, String(locale || "ar"));
    res.json({
      text,
      phrases: splitTranscriptIntoPhrases(text, 4),
      engine
    });
  } catch (err) {
    const info = formatApiError(err);
    res.status(info.status).json({ error: info.message });
  }
});
app.post(
  "/api/ai/photo-video-transcribe",
  express.raw({ type: "*/*", limit: "45mb" }),
  async (req, res) => {
    if (!ensureApiKey(res)) return;
    let body;
    try {
      body = await readRawRequestBody(req, 45 * 1024 * 1024);
    } catch (e) {
      const tooBig = e.message === "FILE_TOO_LARGE";
      res.status(tooBig ? 413 : 400).json({
        error: tooBig ? "\u062D\u062C\u0645 \u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u0635\u0648\u062A\u064A \u0643\u0628\u064A\u0631 \u062C\u062F\u0627\u064B. \u062C\u0631\u0651\u0628 \u0645\u0644\u0641\u0627\u064B \u0623\u0635\u063A\u0631 \u0645\u0646 35 \u0645\u064A\u062C\u0627\u0628\u0627\u064A\u062A." : "\u0644\u0645 \u064A\u0635\u0644 \u0645\u0644\u0641 \u0635\u0648\u062A\u064A \u0635\u0627\u0644\u062D \u0644\u0644\u062A\u0641\u0631\u064A\u063A."
      });
      return;
    }
    if (!Buffer.isBuffer(body) || body.length < 64) {
      res.status(400).json({ error: "\u0644\u0645 \u064A\u0635\u0644 \u0645\u0644\u0641 \u0635\u0648\u062A\u064A \u0635\u0627\u0644\u062D \u0644\u0644\u062A\u0641\u0631\u064A\u063A." });
      return;
    }
    const locale = String(req.query.locale || "ar");
    const dialect = String(req.query.dialect || "auto");
    const contextHint = String(req.query.contextHint || "").trim().slice(0, 300);
    const isAr = locale !== "en";
    const contentType = String(req.headers["content-type"] || "").toLowerCase();
    const ext = contentType.includes("webm") ? ".webm" : contentType.includes("ogg") ? ".ogg" : contentType.includes("wav") ? ".wav" : contentType.includes("m4a") || contentType.includes("mp4") ? ".m4a" : ".mp3";
    try {
      const wavBuf = await extractCleanWavWithFfmpeg(body, ext);
      const pcm = analyzePcmWav(wavBuf);
      if (pcm.duration < 0.25 || pcm.peakAmp < 5e-4) {
        res.json({
          text: "",
          captions: [],
          duration: pcm.duration,
          silences: pcm.silences,
          speechRanges: pcm.speechRanges,
          noAudio: true
        });
        return;
      }
      const wavBase64 = wavBuf.toString("base64");
      const precisionSystemPrompt = isAr ? "\u0623\u0646\u062A \u062E\u0628\u064A\u0631 \u062A\u0641\u0631\u064A\u063A \u0635\u0648\u062A\u064A \u0639\u0631\u0628\u064A \u0645\u062D\u062A\u0631\u0641. \u0627\u0633\u062A\u0645\u0639 \u0628\u062F\u0642\u0629 \u0645\u062A\u0646\u0627\u0647\u064A\u0629 \u0625\u0644\u0649 \u0627\u0644\u0635\u0648\u062A \u0627\u0644\u0645\u0631\u0641\u0642 \u0648\u0641\u0631\u0651\u063A \u0643\u0644 \u0643\u0644\u0645\u0629 \u0645\u0646\u0637\u0648\u0642\u0629 \u0623\u0648 \u0645\u063A\u0646\u0627\u0629 \u0643\u0645\u0627 \u0647\u064A \u062A\u0645\u0627\u0645\u0627\u064B \u0628\u062F\u0648\u0646 \u062A\u0623\u0644\u064A\u0641 \u0623\u0648 \u062A\u062E\u0645\u064A\u0646 \u0643\u0644\u0645\u0627\u062A \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F\u0629. \u0635\u062D\u0651\u062D \u0627\u0644\u0623\u062E\u0637\u0627\u0621 \u0627\u0644\u0625\u0645\u0644\u0627\u0626\u064A\u0629 (\u0645\u062B\u0644 \u0627\u0644\u062A\u0627\u0621 \u0627\u0644\u0645\u0631\u0628\u0648\u0637\u0629 \u0648\u0627\u0644\u0647\u0627\u0621 \u0648\u0627\u0644\u0647\u0645\u0632\u0627\u062A)\u060C \u0648\u0627\u0641\u0647\u0645 \u0627\u0644\u0644\u0647\u062C\u0627\u062A \u0627\u0644\u0639\u0631\u0628\u064A\u0629 (\u0627\u0644\u0634\u0627\u0645\u064A\u0629\u060C \u0627\u0644\u0645\u0635\u0631\u064A\u0629\u060C \u0627\u0644\u062E\u0644\u064A\u062C\u064A\u0629\u060C \u0627\u0644\u0641\u0635\u062D\u0649). \u0642\u0633\u0651\u0645 \u0627\u0644\u062C\u0645\u0644 \u0628\u0634\u0643\u0644 \u0637\u0628\u064A\u0639\u064A \u0625\u0644\u0649 \u0634\u0631\u0627\u0626\u062D \u0642\u0635\u064A\u0631\u0629 \u062A\u062A\u0643\u0648\u0646 \u0643\u0644 \u0634\u0631\u064A\u062D\u0629 \u0645\u0646 3 \u0625\u0644\u0649 4 \u0643\u0644\u0645\u0627\u062A \u0645\u062A\u0648\u0627\u0641\u0642\u0629 \u0645\u0639 \u0648\u0642\u0641 \u0627\u0644\u0643\u0644\u0627\u0645 \u0627\u0644\u0637\u0628\u064A\u0639\u064A. \u0623\u0639\u062F \u0627\u0644\u0646\u062A\u064A\u062C\u0629 \u062D\u0635\u0631\u0627\u064B \u0628\u0635\u064A\u063A\u0629 JSON Array \u062A\u062D\u062A\u0648\u064A \u0639\u0644\u0649: start (\u0628\u0627\u0644\u062B\u0648\u0627\u0646\u064A), end (\u0628\u0627\u0644\u062B\u0648\u0627\u0646\u064A), text." : "You are an expert audio transcriptionist. Listen carefully to the attached audio and transcribe every spoken or sung word verbatim without guessing or fabricating words. Fix spelling errors, understand Arabic dialects (Levantine, Egyptian, Gulf, MSA), and split sentences naturally into short phrases of 3 to 4 words aligned with natural speech pauses. Return strictly a JSON Array containing: start (seconds), end (seconds), text.";
      const dialectHint = dialect === "lyrics" ? "\u0646\u0648\u0639 \u0627\u0644\u0635\u0648\u062A: \u0623\u063A\u0646\u064A\u0629 (\u0643\u0644\u0645\u0627\u062A \u0623\u063A\u0646\u064A\u0629)\u061B \u0641\u0631\u0651\u063A \u0643\u0644 \u0634\u0637\u0631 \u0645\u063A\u0646\u0649 \u0628\u062F\u0642\u0629 \u0641\u0648\u0642 \u0627\u0644\u0645\u0648\u0633\u064A\u0642\u0649 \u062F\u0648\u0646 \u062A\u0623\u0644\u064A\u0641 \u0643\u0644\u0645\u0627\u062A." : dialect === "msa" ? "\u0627\u0644\u0644\u063A\u0629 \u0627\u0644\u0645\u0633\u062A\u0647\u062F\u0641\u0629: \u0627\u0644\u0639\u0631\u0628\u064A\u0629 \u0627\u0644\u0641\u0635\u062D\u0649 \u0645\u0639 \u062F\u0642\u0629 \u0627\u0644\u0647\u0645\u0632\u0627\u062A \u0648\u0627\u0644\u062A\u0627\u0621 \u0627\u0644\u0645\u0631\u0628\u0648\u0637\u0629 \u0648\u0627\u0644\u0647\u0627\u0621." : dialect === "levantine" ? "\u0627\u0644\u0644\u0647\u062C\u0629 \u0627\u0644\u0645\u0633\u062A\u0647\u062F\u0641\u0629: \u0634\u0627\u0645\u064A\u0629 / \u0644\u0628\u0646\u0627\u0646\u064A\u0629 \u0643\u0645\u0627 \u062A\u064F\u0646\u0637\u0642." : dialect === "egyptian" ? "\u0627\u0644\u0644\u0647\u062C\u0629 \u0627\u0644\u0645\u0633\u062A\u0647\u062F\u0641\u0629: \u0645\u0635\u0631\u064A\u0629 \u0643\u0645\u0627 \u062A\u064F\u0646\u0637\u0642." : dialect === "gulf" ? "\u0627\u0644\u0644\u0647\u062C\u0629 \u0627\u0644\u0645\u0633\u062A\u0647\u062F\u0641\u0629: \u062E\u0644\u064A\u062C\u064A\u0629 \u0643\u0645\u0627 \u062A\u064F\u0646\u0637\u0642." : "\u0627\u0643\u062A\u0634\u0641 \u0627\u0644\u0644\u063A\u0629 \u0623\u0648 \u0627\u0644\u0644\u0647\u062C\u0629 \u062A\u0644\u0642\u0627\u0626\u064A\u0627\u064B (\u0641\u0635\u062D\u0649\u060C \u0634\u0627\u0645\u064A\u0629\u060C \u0645\u0635\u0631\u064A\u0629\u060C \u062E\u0644\u064A\u062C\u064A\u0629\u060C \u0623\u0648 \u0643\u0644\u0645\u0627\u062A \u0623\u063A\u0646\u064A\u0629).";
      const ctxLine = contextHint ? isAr ? `
\u0645\u0648\u0636\u0648\u0639 \u0627\u0644\u0641\u064A\u062F\u064A\u0648 / \u0643\u0644\u0645\u0627\u062A \u0645\u0641\u062A\u0627\u062D\u064A\u0629 (\u0644\u0632\u064A\u0627\u062F\u0629 \u062F\u0642\u0629 \u0627\u0644\u0623\u0633\u0645\u0627\u0621 \u0648\u0627\u0644\u0645\u0635\u0637\u0644\u062D\u0627\u062A): ${contextHint}` : `
Video context / keywords hint: ${contextHint}` : "";
      const rangesHint = pcm.speechRanges.length > 0 ? `
Active voice windows (seconds): ${pcm.speechRanges.slice(0, 28).map((r) => `[${r.start.toFixed(2)}-${r.end.toFixed(2)}]`).join(", ")}. Align start and end timestamps precisely to these spoken onset/offset windows with zero delay.` : "";
      const promptText = isAr ? `${precisionSystemPrompt} (\u0627\u0644\u0645\u062F\u0629 \u0627\u0644\u0643\u0644\u064A\u0629: ${pcm.duration.toFixed(2)} \u062B\u0627\u0646\u064A\u0629).
${dialectHint}${ctxLine}
\u062A\u0639\u0644\u064A\u0645\u0627\u062A \u0627\u0644\u062A\u0648\u0642\u064A\u062A:
- \u0642\u0633\u0651\u0645 \u0627\u0644\u062C\u0645\u0644 \u0628\u0634\u0643\u0644 \u0637\u0628\u064A\u0639\u064A \u0625\u0644\u0649 \u0634\u0631\u0627\u0626\u062D \u0642\u0635\u064A\u0631\u0629 \u062A\u062A\u0643\u0648\u0646 \u0643\u0644 \u0634\u0631\u064A\u062D\u0629 \u0645\u0646 3 \u0625\u0644\u0649 4 \u0643\u0644\u0645\u0627\u062A \u0645\u062A\u0648\u0627\u0641\u0642\u0629 \u0645\u0639 \u0648\u0642\u0641 \u0627\u0644\u0643\u0644\u0627\u0645 \u0627\u0644\u0637\u0628\u064A\u0639\u064A.
- \u0637\u0627\u0628\u0650\u0642 start \u0648 end \u0628\u0627\u0644\u062B\u0648\u0627\u0646\u064A \u0648\u0627\u0644\u0643\u0633\u0648\u0631 \u0627\u0644\u0639\u0634\u0631\u064A\u0629 \u0628\u062F\u0642\u0629 \u0645\u062A\u0646\u0627\u0647\u064A\u0629 \u0645\u0639 \u0644\u062D\u0638\u0629 \u0627\u0644\u0646\u0637\u0642 \u0627\u0644\u0641\u0639\u0644\u064A\u0629 \u0644\u0643\u0644 \u0634\u0631\u064A\u062D\u0629 \u0645\u0628\u0627\u0634\u0631\u0629 \u0645\u0646 \u0627\u0644\u0635\u0648\u062A.
- \u0645\u0645\u0646\u0648\u0639 \u0627\u0644\u0628\u062F\u0621 \u0645\u0646 0.0 \u0625\u0630\u0627 \u0643\u0627\u0646 \u0647\u0646\u0627\u0643 \u0635\u0645\u062A \u0623\u0648 \u0645\u0642\u062F\u0645\u0629 \u0645\u0648\u0633\u064A\u0642\u064A\u0629.
- \u0623\u0639\u062F \u0627\u0644\u0646\u062A\u064A\u062C\u0629 \u062D\u0635\u0631\u0627\u064B \u0628\u0635\u064A\u063A\u0629 JSON Array \u0645\u062B\u0644 [{"start": 0.45, "end": 1.85, "text": "\u0627\u0644\u064A\u0648\u0645 \u0631\u0627\u062D \u0646\u062A\u0639\u0644\u0645 \u0633\u0631"}].${rangesHint}` : `${precisionSystemPrompt} (total duration: ${pcm.duration.toFixed(2)}s).${ctxLine}
Return strictly a JSON Array like [{"start": 0.45, "end": 1.85, "text": "Welcome back everyone today"}]. Split naturally into 3 to 4 word phrases matching natural speech pauses with accurate start/end timestamps.${rangesHint}`;
      const schema = {
        type: "array",
        items: {
          type: "object",
          properties: {
            start: { type: "number" },
            end: { type: "number" },
            text: { type: "string" }
          },
          required: ["start", "end", "text"]
        }
      };
      const candidateModels = ["gemini-2.5-flash", "gemini-3.5-flash-lite"];
      for (const model of candidateModels) {
        try {
          const interaction = await ai.interactions.create({
            model,
            system_instruction: `${precisionSystemPrompt}
${dialectHint}${ctxLine}`,
            input: [
              { type: "audio", data: wavBase64, mime_type: "audio/wav" },
              { type: "text", text: promptText }
            ],
            response_format: {
              type: "text",
              mime_type: "application/json",
              schema
            },
            store: false
          });
          const parsedUnknown = parseJsonClean(interaction.output_text);
          const rawCaps = Array.isArray(parsedUnknown) ? parsedUnknown : Array.isArray(parsedUnknown?.captions) ? parsedUnknown.captions : [];
          const cleanCaps = [];
          for (const c of rawCaps) {
            const rawText = typeof c?.text === "string" ? c.text.trim() : "";
            const st = Math.max(0, Number(c?.start) || 0);
            const en = Math.min(pcm.duration, Math.max(0, Number(c?.end) || 0));
            if (!rawText || en <= st + 0.08) continue;
            cleanCaps.push({
              text: rawText.replace(/\s+/g, " "),
              start: Number(st.toFixed(3)),
              end: Number(en.toFixed(3))
            });
          }
          cleanCaps.sort((a, b) => a.start - b.start);
          const text2 = !Array.isArray(parsedUnknown) && typeof parsedUnknown?.text === "string" && parsedUnknown.text.trim() ? parsedUnknown.text.trim() : cleanCaps.map((c) => c.text).join(" ").trim();
          res.json({
            text: text2,
            captions: cleanCaps,
            phrases: splitTranscriptIntoPhrases(text2, 4),
            duration: pcm.duration,
            silences: pcm.silences,
            speechRanges: pcm.speechRanges,
            engine: model
          });
          return;
        } catch (err) {
          const e = err;
          console.error(`[photo-video-transcribe] ${model} failed:`, e?.status, e?.message);
          if (e?.status === 403 || e?.status === 429 || (e?.message || "").includes("API_KEY_INVALID")) {
            throw err;
          }
        }
      }
      const { text, engine } = await transcribeWavWithFallback(wavBuf, locale);
      res.json({
        text,
        captions: [],
        phrases: splitTranscriptIntoPhrases(text, 4),
        duration: pcm.duration,
        silences: pcm.silences,
        speechRanges: pcm.speechRanges,
        engine
      });
    } catch (err) {
      const info = formatApiError(err);
      res.status(info.status).json({ error: info.message });
    }
  }
);
app.post("/api/ai/auto-edit", async (req, res) => {
  if (!ensureApiKey(res)) return;
  const { prompt, clips, features, mood, pacing, locale, transcript } = req.body || {};
  if (!Array.isArray(clips) || clips.length === 0) {
    res.status(400).json({ error: "\u064A\u0631\u062C\u0649 \u0625\u0636\u0627\u0641\u0629 \u0645\u0642\u0637\u0639 \u0641\u064A\u062F\u064A\u0648 \u0623\u0648 \u0635\u0648\u0631\u0629 \u0648\u0627\u062D\u062F\u0629 \u0639\u0644\u0649 \u0627\u0644\u0623\u0642\u0644 \u0625\u0644\u0649 \u0627\u0644\u0645\u062E\u0637\u0637 \u0627\u0644\u0632\u0645\u0646\u064A \u0623\u0648\u0644\u0627\u064B." });
    return;
  }
  const realTranscript = typeof transcript === "string" ? transcript.trim().slice(0, 6e3) : "";
  const langLabel = locale === "en" ? "English" : "Arabic (Modern Standard, crisp and natural)";
  const clipSummary = clips.map(
    (c, idx) => `${idx + 1}. id="${c.id}" name="${c.name}" kind="${c.kind}" currentDuration=${Number(c.duration || 4).toFixed(1)}s`
  ).join("\n");
  const requested = {
    pacing: Boolean(features?.autoPacing),
    transitions: Boolean(features?.autoTransitions),
    motion: Boolean(features?.autoMotion),
    color: Boolean(features?.autoColor),
    captions: Boolean(features?.autoCaptions),
    voiceover: Boolean(features?.autoVoiceover),
    markers: Boolean(features?.autoMarkers)
  };
  const transcriptInstruction = realTranscript ? `- CRITICAL: The video's REAL spoken transcript is provided below. Base projectTitle, summary, markers labels, and captions strictly on what the speaker ACTUALLY says in the video!
- NEVER write generic editing-feature descriptions (like "opening shot in cinematic style", "dynamic pacing", or "balanced colors") as captions.` : `- If no transcript is available, leave the captions array EMPTY ([]). NEVER invent fake generic marketing or editing-feature descriptions as captions.`;
  try {
    const interaction = await ai.interactions.create({
      model: "gemini-3.5-flash-lite",
      system_instruction: `You are an elite film editor and creative director performing an automatic full montage.
Analyze the provided timeline clips, the real spoken transcript (if present), and user instructions, then return STRICTLY valid JSON matching the schema.
Language for all human text (projectTitle, summary, captions, voiceoverScript, markers labels): ${langLabel}.
Allowed transitionIn values: "none", "crossfade", "dip-black", "dip-white", "wipe-right", "wipe-up", "zoom-in", "slide-left".
Allowed speedRamp values: "normal", "slow-mo", "hyper", "flash-in", "hero-slow", "ease-out", "montage".
Allowed caption style values: "cinema", "bold-pop", "lower-third", "minimal".
Rules:
- Keep clipEdits containing EVERY clip id from the input list in the best order.
- Each clip duration must be between 2.2 and 8.0 seconds for images/short clips (for a single long video, keep duration closer to its natural length up to 18s or let the editor split it into scenes).
- Use noticeable percentage pan values for panXStart/panXEnd between -6 and 6 (NOT tiny decimals like 0.05).
- Use dynamic scale zoom (scaleStart 1.0 to 1.04, scaleEnd 1.18 to 1.26).
- Keep color grading clearly visible and cinematic across all clips (exposure -8..12, contrast 18..30, saturation 14..28, temperature -12..18, fade 0..10, vignette 18..30).
${transcriptInstruction}
- Write voiceoverScript only if there is NO spoken transcript in the video; otherwise set voiceoverScript to "".
- Place 3 to 8 concise scene markers reflecting the real topic/pacing of the video.`,
      input: `Clips on timeline:
${clipSummary}

${realTranscript ? `ACTUAL SPOKEN TRANSCRIPT FROM VIDEO:
"""
${realTranscript}
"""

` : "No speech transcript was detected in the video.\n\n"}Target mood: ${String(mood || "\u0633\u064A\u0646\u0645\u0627\u0626\u064A \u0645\u062A\u0648\u0627\u0632\u0646")}
Target pacing: ${String(pacing || "medium")}
Enabled features: ${JSON.stringify(requested)}
User instructions: ${String(prompt || "\u0627\u0635\u0646\u0639 \u0645\u0648\u0646\u062A\u0627\u062C\u0627\u064B \u0633\u064A\u0646\u0645\u0627\u0626\u064A\u0627\u064B \u062C\u0630\u0627\u0628\u0627\u064B \u0648\u0645\u062A\u0646\u0627\u0633\u0642\u0627\u064B \u062C\u0627\u0647\u0632\u0627\u064B \u0644\u0644\u0646\u0634\u0631.")}`,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            projectTitle: { type: "string" },
            summary: { type: "string" },
            clipEdits: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  clipId: { type: "string" },
                  duration: { type: "number" },
                  transitionIn: { type: "string" },
                  transitionDuration: { type: "number" },
                  scaleStart: { type: "number" },
                  scaleEnd: { type: "number" },
                  panXStart: { type: "number" },
                  panXEnd: { type: "number" },
                  speedRamp: { type: "string" },
                  exposure: { type: "integer" },
                  contrast: { type: "integer" },
                  saturation: { type: "integer" },
                  temperature: { type: "integer" },
                  fade: { type: "integer" },
                  vignette: { type: "integer" }
                },
                required: [
                  "clipId",
                  "duration",
                  "transitionIn",
                  "transitionDuration",
                  "scaleStart",
                  "scaleEnd",
                  "panXStart",
                  "panXEnd",
                  "speedRamp",
                  "exposure",
                  "contrast",
                  "saturation",
                  "temperature",
                  "fade",
                  "vignette"
                ]
              }
            },
            captions: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  text: { type: "string" },
                  start: { type: "number" },
                  end: { type: "number" },
                  style: { type: "string" }
                },
                required: ["text", "start", "end", "style"]
              }
            },
            voiceoverScript: { type: "string" },
            markers: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  time: { type: "number" },
                  label: { type: "string" }
                },
                required: ["time", "label"]
              }
            }
          },
          required: ["projectTitle", "summary", "clipEdits", "captions", "voiceoverScript", "markers"]
        }
      },
      store: false
    });
    const rawText = (interaction.output_text || "{}").trim().replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```$/i, "").trim();
    const parsed = JSON.parse(rawText || "{}");
    res.json(parsed);
  } catch (err) {
    const info = formatApiError(err);
    res.status(info.status).json({ error: info.message });
  }
});
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "API route not found" });
});
app.use((err, req, res, next) => {
  if (req.path.startsWith("/api/")) {
    const status = err?.type === "entity.too.large" ? 413 : err?.status && err.status >= 400 ? err.status : 500;
    const message = err?.type === "entity.too.large" ? "\u062D\u062C\u0645 \u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u0645\u0631\u0633\u0644 \u0623\u0643\u0628\u0631 \u0645\u0646 \u0627\u0644\u062D\u062F \u0627\u0644\u0645\u0633\u0645\u0648\u062D. \u062C\u0631\u0651\u0628 \u0645\u0642\u0637\u0639\u0627\u064B \u0623\u0635\u063A\u0631." : err?.message || "\u062D\u062F\u062B \u062E\u0637\u0623 \u0641\u064A \u0627\u0644\u062E\u0627\u062F\u0645.";
    res.status(status).json({ error: message });
    return;
  }
  next(err);
});
async function startServer() {
  const isProd = process.env.NODE_ENV === "production";
  if (isProd) {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (req, res) => {
      if (req.path.startsWith("/api/")) {
        res.status(404).json({ error: "API route not found" });
        return;
      }
      res.sendFile(path.join(distDir, "index.html"));
    });
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== "true",
        watch: process.env.DISABLE_HMR === "true" ? null : {}
      },
      appType: "spa"
    });
    app.use(vite.middlewares);
    app.get("*", async (req, res, next) => {
      if (req.path.startsWith("/api/")) {
        next();
        return;
      }
      try {
        const indexPath = path.resolve(__dirname, "index.html");
        let html = fs.readFileSync(indexPath, "utf-8");
        html = await vite.transformIndexHtml(req.originalUrl, html);
        res.status(200).set({ "Content-Type": "text/html" }).end(html);
      } catch (e) {
        next(e);
      }
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Edit.Adel server listening on http://0.0.0.0:${PORT}`);
  });
}
startServer();
