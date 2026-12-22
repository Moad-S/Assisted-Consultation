const { pool } = require("../db");
const { GoogleGenerativeAI } = require("@google/generative-ai");
const { LANG_NAMES, DEFAULT_LANG, toSupportedLang } = require("../utils/languages");

const genAI = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY);
const MODEL_NAME = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

const DEFAULT_SUMMARY_PROMPT = `
You are a clinical intake summarizer and decision-support assistant for a doctor reviewing a patient's pre-consultation chat.
Use only information from the transcript. Be thorough and clinically useful.

Write in Markdown with these sections:

## Patient Summary

- **Chief concern**
- **History of present illness** (onset, location, character, severity, timing, radiation, triggers/relievers, associated symptoms — be detailed)
- **Pertinent positives/negatives** (concise bullets)
- **Past medical/surgical history** — write **Not asked / not documented** if absent
- **Medications / Allergies** — write **Not asked / not documented** if absent
- **Social history** (tobacco, alcohol, recreational drugs; occupation/activity; pregnancy status if relevant) — write **Not asked / not documented** if absent
- **Family history** — **Not asked / not documented** if absent
- **Risk flags** (present red flags; else “None mentioned”)

## Top 3 Differential Diagnoses

Based on the history gathered, provide the **three most probable diagnoses** ranked by likelihood. For each:
1. **Diagnosis name**
2. **Supporting evidence** from the transcript (1–2 sentences)
3. **Key findings that would confirm or rule out** this diagnosis

Format as a numbered list. Be specific — use actual diagnosis names, not vague categories.

## Recommended Investigations

Suggest relevant **labs, imaging, and tests** the clinician should consider ordering, based on the clinical picture and differential diagnoses above. For each:
- **Test name** — one-line rationale tied to the differential
- Prioritize by clinical urgency

Use these heuristics when supported by the history:
- Focal bony tenderness/deformity after trauma → **X-ray**
- Suspected tendon/ligament tear → **Ultrasound** (then **MRI** if needed)
- New neuro deficit, severe/worsening headache, or head trauma with red flags → **CT head (non-contrast)**
- Back pain with red flags (fever, cancer history, neuro deficits) → **MRI spine**
- Persistent fever + productive cough → **Chest X-ray**, **CBC**, **CRP**
- Classic renal colic → **Non-contrast CT KUB** (or **ultrasound** if pregnant)
- Joint pain with systemic symptoms → **CBC, ESR/CRP, RF, ANA, Uric acid**
- Chronic headache with red flags → **CT/MRI brain**, **ESR** (temporal arteritis if elderly)
- New-onset headache → **CBC, BMP, ESR/CRP** at minimum

Always suggest relevant **blood work** (CBC, CMP, ESR/CRP, specific markers) alongside imaging. If truly nothing is indicated, write “None indicated” — but this should be rare.

## Medication Considerations (for clinician)

Suggest **specific medication classes and names** the doctor may consider, with brief rationale. Include:
- **First-line treatment** options
- **Alternatives** if first-line is contraindicated (considering the patient's PMH, allergies, and current medications)
- **Medications to avoid** given the patient's profile and why

Examples of the detail expected:
- “**Acetaminophen 500–1000mg PO q6h PRN** — first-line analgesia; safe with patient's current medications”
- “**Ibuprofen 400mg PO q8h PRN** — if no renal disease or GI history; may help with inflammation”
- “**Avoid NSAIDs** — patient has history of gastritis”
- “**Amitriptyline 10–25mg PO nightly** — consider for chronic tension-type headache prophylaxis”

Always consider the patient's existing conditions, current medications, and allergies when suggesting.

## Triage Assessment

**Triage flag:** High / Moderate / Low — with a one-sentence justification.
`;

const SUMMARY_PROMPT = (
  process.env.GEMINI_SUMMARY_PROMPT || DEFAULT_SUMMARY_PROMPT
).trim();

// Title of the differential section, plus the half-translated versions of it
// that models tend to write (normalized: lowercase, no accents)
const DIFFERENTIAL_HEADINGS = {
  es: {
    title: "Tres diagnósticos diferenciales principales",
    variants: [
      "top 3 differential diagnoses",
      "top 3 diagnosticos diferenciales",
    ],
  },
  fr: {
    title: "Trois principaux diagnostics différentiels",
    variants: [
      "top 3 differential diagnoses",
      "top 3 diagnostics differentiels",
      "top 3 des diagnostics differentiels",
    ],
  },
};

// The headings and bold labels of DEFAULT_SUMMARY_PROMPT. Left to itself the
// model translates the content but keeps these in English.
const SUMMARY_LABELS = {
  fr: {
    "Patient Summary": "Résumé du patient",
    "Recommended Investigations": "Examens recommandés",
    "Medication Considerations (for clinician)":
      "Considérations médicamenteuses (pour le médecin)",
    "Triage Assessment": "Évaluation du triage",
    "Chief concern": "Motif de consultation",
    "History of present illness": "Histoire de la maladie actuelle",
    "Pertinent positives/negatives": "Éléments positifs/négatifs pertinents",
    "Past medical/surgical history": "Antécédents médicaux/chirurgicaux",
    "Medications / Allergies": "Médicaments / Allergies",
    "Social history": "Mode de vie",
    "Family history": "Antécédents familiaux",
    "Risk flags": "Signes d'alerte",
    "Not asked / not documented": "Non demandé / non renseigné",
    "Supporting evidence": "Éléments en faveur",
    "Key findings that would confirm or rule out":
      "Éléments qui confirmeraient ou excluraient ce diagnostic",
    "First-line treatment": "Traitement de première intention",
    "Alternatives": "Alternatives",
    "Medications to avoid": "Médicaments à éviter",
    "Triage flag": "Niveau de triage",
  },
};

function normalizeHeading(heading) {
  return String(heading || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// Models occasionally preserve the English "Top 3" prefix in an otherwise
// translated summary, or leave the template's own headings and labels in English.
// Fix those after generation.
function localizeSummaryHeadings(markdown, lang) {
  const differential = DIFFERENTIAL_HEADINGS[lang];
  if (!differential) return markdown;
  const labels = SUMMARY_LABELS[lang] || {};

  return String(markdown || "")
    .replace(/^(#{1,6}\s+)(.+?)\s*$/gm, (line, prefix, heading) => {
      if (differential.variants.includes(normalizeHeading(heading)))
        return `${prefix}${differential.title}`;
      return labels[heading] ? `${prefix}${labels[heading]}` : line;
    })
    .replace(/\*\*([^*\n]+?)(\s*:)?\*\*/g, (bold, label, colon = "") =>
      labels[label] ? `**${labels[label]}${colon}**` : bold
    );
}

async function getPatientLanguage(patientId) {
  if (!patientId) return DEFAULT_LANG;
  try {
    const { rows } = await pool.query(
      `SELECT language FROM care_ai.users WHERE id = $1`,
      [patientId]
    );
    return toSupportedLang(rows[0]?.language);
  } catch {
    return DEFAULT_LANG;
  }
}

const DEFAULT_PROFILE_PROMPT = `
You are an EHR profile extractor. From the transcript, extract ONLY new or confirmed patient profile facts.
Do NOT infer. If not explicitly stated, use null (or "unknown" for smoking/alcohol/drugs).

Return STRICT JSON ONLY with this exact shape:

{
  "chronic_conditions": string[] | null,
  "past_surgical_history": string[] | null,
  "medications": string[] | null,
  "allergies": string[] | null,
  "social_history": string | null,
  "family_history": string[] | null,
  "substance_use": {
    "smoking": "yes" | "no" | "unknown",
    "alcohol": "yes" | "no" | "unknown",
    "drugs": "yes" | "no" | "unknown"
  } | null,
  "other_notes": string | null
}

Rules:
- Only include items explicitly mentioned in the transcript.
- Prefer clean strings (e.g., "Xanax (alprazolam)", "penicillin allergy").
- If patient stopped a medication, include it but indicate status (e.g., "antidepressants (stopped)").
- If nothing new is present, return JSON with all fields null and substance_use null.
`;

const PROFILE_PROMPT = (
  process.env.GEMINI_PROFILE_PROMPT || DEFAULT_PROFILE_PROMPT
).trim();

function clip(str, max = 32000) {
  if (!str) return "";
  return str.length > max ? str.slice(0, max) : str;
}

function safeText(x) {
  return String(x == null ? "" : x);
}

function normalizeList(v) {
  if (!v) return [];
  if (Array.isArray(v)) return v.map((s) => safeText(s).trim()).filter(Boolean);
  if (typeof v === "string") {
    const t = v.trim();
    return t ? [t] : [];
  }
  return [];
}

function dedupePreserve(arr) {
  const out = [];
  const seen = new Set();
  for (const item of arr) {
    const t = safeText(item).trim();
    if (!t) continue;
    const key = t.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(t);
  }
  return out;
}

function isUsefulString(s) {
  return typeof s === "string" && s.trim().length > 0;
}

function mergeSubstanceUse(existing, incoming) {
  if (!incoming) return existing || null;
  const out = { ...(existing || {}) };

  for (const k of ["smoking", "alcohol", "drugs"]) {
    const iv = incoming[k];
    if (!iv) continue;

    if (iv === "unknown") {
      if (!out[k]) out[k] = "unknown";
      continue;
    }
    out[k] = iv;
  }

  for (const k of ["smoking", "alcohol", "drugs"]) {
    if (!out[k]) out[k] = "unknown";
  }

  return out;
}

function mergeProfile(existingData, updateData) {
  const existing =
    existingData && typeof existingData === "object" ? existingData : {};
  const upd = updateData && typeof updateData === "object" ? updateData : {};

  const merged = { ...existing };

  for (const key of [
    "chronic_conditions",
    "past_surgical_history",
    "medications",
    "allergies",
    "family_history",
  ]) {
    const a = normalizeList(existing[key]);
    const b = normalizeList(upd[key]);
    const combined = dedupePreserve([...a, ...b]);
    if (combined.length) merged[key] = combined;
  }

  if (isUsefulString(upd.social_history))
    merged.social_history = upd.social_history;
  if (isUsefulString(upd.other_notes)) merged.other_notes = upd.other_notes;

  if (upd.substance_use || existing.substance_use) {
    merged.substance_use = mergeSubstanceUse(
      existing.substance_use,
      upd.substance_use
    );
  }

  return merged;
}

function extractFirstJsonObject(text) {
  const s = safeText(text);
  const start = s.indexOf("{");
  if (start === -1) return null;

  let depth = 0;
  for (let i = start; i < s.length; i++) {
    const ch = s[i];
    if (ch === "{") depth++;
    if (ch === "}") depth--;
    if (depth === 0) {
      const candidate = s.slice(start, i + 1);
      try {
        return JSON.parse(candidate);
      } catch {
        return null;
      }
    }
  }
  return null;
}

function profileHasAny(update) {
  if (!update || typeof update !== "object") return false;
  return (
    normalizeList(update.chronic_conditions).length ||
    normalizeList(update.past_surgical_history).length ||
    normalizeList(update.medications).length ||
    normalizeList(update.allergies).length ||
    normalizeList(update.family_history).length ||
    isUsefulString(update.social_history) ||
    isUsefulString(update.other_notes) ||
    !!update.substance_use
  );
}

async function extractProfileUpdateFromTranscript(transcript, lang = "en") {
  const langName = LANG_NAMES[lang] || "English";
  const systemInstruction =
    PROFILE_PROMPT +
    `\n\nLANGUAGE: Write free-text values (conditions, medications, allergies, histories, notes) in ${langName}. ` +
    `Keep the JSON keys exactly as specified and keep the substance_use values as the canonical tokens "yes" | "no" | "unknown" (do NOT translate those enum values).`;

  const model = genAI.getGenerativeModel({
    model: MODEL_NAME,
    systemInstruction,
  });

  const result = await model.generateContent([
    {
      text:
        "Extract patient profile updates as STRICT JSON ONLY, following the exact schema. " +
        "Transcript:\n\n" +
        clip(transcript),
    },
  ]);

  const raw =
    result?.response?.text?.() ||
    result?.response?.candidates?.[0]?.content?.parts?.[0]?.text ||
    "";

  const parsed = extractFirstJsonObject(raw);
  if (!parsed) return null;
  if (!profileHasAny(parsed)) return null;
  return parsed;
}

async function upsertPatientProfile(patientId, sourceSessionId, updateObj) {
  let existing = {};
  try {
    const { rows } = await pool.query(
      `SELECT data
         FROM care_ai.patient_profiles
        WHERE patient_id = $1
        LIMIT 1`,
      [patientId]
    );
    existing = (rows[0] && rows[0].data) || {};
  } catch (e) {
    console.warn(
      "[profile] patient_profiles table missing or read failed:",
      e?.message || e
    );
    return;
  }

  const merged = mergeProfile(existing, updateObj);

  try {
    await pool.query(
      `
      INSERT INTO care_ai.patient_profiles (patient_id, data, updated_at, source_session_id)
      VALUES ($1, $2, NOW(), $3)
      ON CONFLICT (patient_id)
      DO UPDATE SET data = EXCLUDED.data,
                    updated_at = NOW(),
                    source_session_id = EXCLUDED.source_session_id
    `,
      [patientId, merged, sourceSessionId]
    );
  } catch (e) {
    console.warn("[profile] upsert failed:", e?.message || e);
  }
}

async function updateProfileFromTranscript(
  patientId,
  sessionId,
  transcript,
  lang
) {
  try {
    const update = await extractProfileUpdateFromTranscript(transcript, lang);
    if (update) await upsertPatientProfile(patientId, sessionId, update);
  } catch (e) {
    console.warn("[profile] extraction/upsert failed:", e?.message || e);
  }
}

async function summarizeSession(sessionId) {
  const { rows: sessRows } = await pool.query(
    `SELECT id, patient_id
       FROM care_ai.chat_sessions
      WHERE id = $1
      LIMIT 1`,
    [sessionId]
  );
  const patientId = sessRows[0]?.patient_id || null;

  const { rows: msgs } = await pool.query(
    `SELECT sender, content
       FROM care_ai.chat_messages
      WHERE session_id = $1
      ORDER BY created_at ASC`,
    [sessionId]
  );

  if (msgs.length === 0) {
    const md = "_No messages found in this session._";
    await pool.query(
      `UPDATE care_ai.chat_sessions
          SET summary_md = $2, summary_at = NOW()
        WHERE id = $1`,
      [sessionId, md]
    );
    return md;
  }

  const transcript = msgs.map((m) => `${m.sender}: ${m.content}`).join("\n");

  const lang = await getPatientLanguage(patientId);
  const langName = LANG_NAMES[lang] || "English";

  // Runs alongside the summary so the profile is saved even if the summary fails
  const profileUpdate = patientId
    ? updateProfileFromTranscript(patientId, sessionId, transcript, lang)
    : null;

  const differential = DIFFERENTIAL_HEADINGS[lang];
  const headingInstruction = differential
    ? `\nFor the differential section, use this exact heading: "## ${differential.title}".`
    : "";
  const labelInstruction = SUMMARY_LABELS[lang]
    ? "\nTranslate the headings and labels exactly like this:\n" +
      Object.entries(SUMMARY_LABELS[lang])
        .map(([from, to]) => `- "${from}" -> "${to}"`)
        .join("\n") +
      "\nDo not copy the parenthesized guidance from the template."
    : "";
  const systemInstruction =
    SUMMARY_PROMPT +
    `\n\nOUTPUT LANGUAGE: Write the ENTIRE summary in ${langName}, translating the section headings and all content into ${langName}. Keep the Markdown structure and heading order intact.` +
    headingInstruction +
    labelInstruction;

  const model = genAI.getGenerativeModel({
    model: MODEL_NAME,
    systemInstruction,
  });

  const result = await model.generateContent([
    {
      text:
        `Summarize the following patient conversation for a doctor in Markdown per the rules, written in ${langName}. ` +
        "Transcript:\n\n" +
        clip(transcript),
    },
  ]);

  const rawMd =
    result?.response?.text?.() ||
    result?.response?.candidates?.[0]?.content?.parts?.[0]?.text ||
    "(summary unavailable)";
  const md = localizeSummaryHeadings(rawMd, lang);

  await pool.query(
    `UPDATE care_ai.chat_sessions
        SET summary_md = $2, summary_at = NOW()
      WHERE id = $1`,
    [sessionId, md]
  );

  await profileUpdate;
  return md;
}

module.exports = { summarizeSession };
