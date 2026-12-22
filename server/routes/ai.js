const { asyncRouter } = require("../utils/asyncRouter");

const router = asyncRouter();
const { pool } = require("../db");
const { requireAuth, requireRole } = require("../middleware/authz");
const { endActiveSessionForPatient } = require("./patient");
const { LANG_NAMES, DEFAULT_LANG, isSupportedLang } = require("../utils/languages");

const { GoogleGenerativeAI } = require("@google/generative-ai");

const genAI = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY);
const MODEL_NAME = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const ENV_SYSTEM_PROMPT = (process.env.GEMINI_SYSTEM_PROMPT || "").trim();

// The exact sentence the AI must use to end the intake, per language, plus a
// diacritic-insensitive "signature" used to detect that ending in the reply.
const CLOSING = {
  en: {
    sentence:
      "Thank you for answering my questions. It's time for you to see the doctor now.",
    signature: "time for you to see the doctor",
  },
  es: {
    sentence:
      "Gracias por responder a mis preguntas. Ahora es el momento de que vea al médico.",
    signature: "es el momento de que vea al medico",
  },
  fr: {
    sentence:
      "Merci d'avoir répondu à mes questions. C'est maintenant le moment de voir le médecin.",
    signature: "le moment de voir le medecin",
  },
};

// lowercase, strip accents/punctuation → stable matching across languages
function normalizeForMatch(s) {
  return String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// True when the reply is a final handoff in ANY supported language
function isClosingReply(reply) {
  const n = normalizeForMatch(reply);
  const hasClosing = Object.values(CLOSING).some((c) =>
    n.includes(c.signature)
  );
  return hasClosing && !String(reply).includes("?");
}

async function resolveLang(req) {
  const fromBody = req.body?.lang;
  if (isSupportedLang(fromBody)) return fromBody;
  try {
    const { rows } = await pool.query(
      `SELECT language FROM care_ai.users WHERE id = $1`,
      [req.user.sub]
    );
    if (isSupportedLang(rows[0]?.language)) return rows[0].language;
  } catch {
    /* fall through to default */
  }
  return DEFAULT_LANG;
}

async function getOwnedSession(patientUserId, sessionId) {
  const { rows } = await pool.query(
    `SELECT id, status
       FROM care_ai.chat_sessions
      WHERE id = $1 AND patient_id = $2`,
    [sessionId, patientUserId]
  );
  return rows[0] || null;
}

function computeAge(dob) {
  if (!dob) return null;
  const [year, month, day] = String(dob).split("-").map(Number);
  if (!year || !month || !day) return null;
  const now = new Date();
  let age = now.getFullYear() - year;
  const m = now.getMonth() + 1 - month;
  if (m < 0 || (m === 0 && now.getDate() < day)) age--;
  return age;
}
function normSex(s) {
  if (!s) return "unknown";
  const t = String(s).trim().toLowerCase();
  if (["m", "male", "man"].includes(t)) return "male";
  if (["f", "female", "woman"].includes(t)) return "female";
  return t || "unknown";
}

async function fetchPatientContext(userId) {
  const baseQ = `
    SELECT u.email, u.display_name, u.display_name AS full_name, p.date_of_birth AS date_of_birth, p.sex, u.created_at
      FROM care_ai.users u
      JOIN care_ai.patients p ON p.user_id = u.id
     WHERE u.id = $1
  `;
  const profQ = `
    SELECT data, updated_at, source_session_id
      FROM care_ai.patient_profiles
     WHERE patient_id = $1
     LIMIT 1
  `;

  const [{ rows: baseRows }] = await Promise.all([pool.query(baseQ, [userId])]);
  const base = baseRows[0] || {};

  let profile = null;
  try {
    const { rows } = await pool.query(profQ, [userId]);
    profile = rows[0] || null;
  } catch {
    profile = null;
  }

  const name = base.full_name || base.display_name || base.email || "";
  const sex = normSex(base.sex);
  const age = computeAge(base.date_of_birth);

  const ai = (profile && profile.data) || {};
  const ctx = {
    name,
    sex,
    age,
    dob: base.date_of_birth || null,
    email: base.email || null,
    ai_profile: {
      chronic_conditions: ai.chronic_conditions || null,
      past_surgical_history: ai.past_surgical_history || null,
      medications: ai.medications || null,
      allergies: ai.allergies || null,
      social_history: ai.social_history || null,
      family_history: ai.family_history || null,
      substance_use: ai.substance_use || null,
      other_notes: ai.other_notes || null,
      source_session_id: profile?.source_session_id || null,
      updated_at: profile?.updated_at || null,
    },
  };

  const lines = [];
  lines.push(`Patient: ${name || "—"}`);
  if (sex && sex !== "unknown") lines.push(`Sex: ${sex}`);
  if (age != null) lines.push(`Age: ${age}`);
  if (ctx.dob) lines.push(`DOB: ${ctx.dob}`);
  const pushList = (label, v) => {
    if (!v) return;
    if (Array.isArray(v)) {
      if (v.length) lines.push(`${label}: ${v.join(", ")}`);
    } else if (typeof v === "string" && v.trim()) {
      lines.push(`${label}: ${v}`);
    }
  };
  pushList("Chronic conditions", ctx.ai_profile.chronic_conditions);
  pushList("Past surgical history", ctx.ai_profile.past_surgical_history);
  pushList("Medications", ctx.ai_profile.medications);
  pushList("Allergies", ctx.ai_profile.allergies);
  pushList("Social history", ctx.ai_profile.social_history);
  pushList("Family history", ctx.ai_profile.family_history);
  pushList("Substance use", ctx.ai_profile.substance_use);
  pushList("Other notes", ctx.ai_profile.other_notes);

  const textBlock =
    `PATIENT CONTEXT (from profile/EHR)\n` +
    lines.map((l) => `• ${l}`).join("\n");

  return { ctx, textBlock };
}

// Fallbacks must end with "?" so a fully-stripped reply never trips auto-end
const STRIP_FALLBACK = {
  en: "Thanks for the information. Could you tell me a bit more about your symptoms?",
  es: "Gracias por la información. ¿Podría contarme un poco más sobre sus síntomas?",
  fr: "Merci pour ces informations. Pourriez-vous m'en dire un peu plus sur vos symptômes ?",
};

// French advice, matched against normalizeForMatch() text (no accents or
// punctuation). "vous prenez" repeats what the patient takes, so it is allowed.
const FR_RECOMMENDER =
  /\b(recommand\w*|conseill\w*|sugger\w*|devriez|devrez|devez|faut|faudra\w*|envisage\w*|(?<!vous )prenez|prendre|utilise[rz]|commence[rz]|prescri\w*|posologie|besoin)\b/;
const FR_TARGETS =
  /\b(radio(graphie)?s?|echographies?|scanners?|irm|imagerie|tomodensitometrie|antibiotiques?|antivira(l|ux)|(cortico)?steroides?|corticoides?|cortisone|ibuprofene|naproxene|acetaminophene|paracetamol|amoxicilline|aspirine|analgesiques?|antidouleurs?|anti inflammatoires?|doses?|mg)\b/;

function stripAdvice(markdown = "", lang = "en") {
  const lines = String(markdown).split("\n");
  const cleaned = [];

  for (let raw of lines) {
    const line = raw.trim();
    const lower = line.toLowerCase().replace(/\s+:/g, ":"); // French puts a space before colons
    const plain = normalizeForMatch(line);

    if (!line) {
      cleaned.push(raw);
      continue;
    }

    const bannedHeadings = [
      "**possible tests",
      "**imaging to discuss",
      "**medication considerations",
      "imaging:",
      "imaging to discuss:",
      "**pruebas posibles",
      "**pruebas a considerar",
      "**consideraciones sobre medicamentos",
      "imágenes:",
      "pruebas de imagen:",
      "**examens possibles",
      "**examens à envisager",
      "**imagerie à envisager",
      "**considérations médicamenteuses",
      "imagerie:",
      "imagerie à envisager:",
    ];
    if (bannedHeadings.some((h) => lower.startsWith(h))) continue;

    const hasRecommender =
      /(recommend|suggest|should|consider|start|begin|take|use|get|need|prescrib|dose|recomiend|suger|deber|considere?|tome|use|necesit|recet|dosis)\b/i.test(
        line
      ) && !line.endsWith("?");

    const targets =
      /(x-?ray|ct\b|mri\b|ultrasound|scan|imaging|antibiotic|antivir|steroid|ibuprofen|naproxen|acetaminophen|paracetamol|amoxicillin|dose|mg\b|radiograf|ecograf|tomograf|resonancia|antibiótic|antibiotic|esteroide|analg[eé]sic)/i.test(
        line
      );

    if (hasRecommender && targets) continue;
    if (!line.endsWith("?") && FR_RECOMMENDER.test(plain) && FR_TARGETS.test(plain))
      continue;

    cleaned.push(raw);
  }

  const out = cleaned.join("\n").trim();
  return out.length ? out : STRIP_FALLBACK[lang] || STRIP_FALLBACK.en;
}

router.post(
  "/patient/chat/:sessionId/reply",
  requireAuth,
  requireRole("patient"),
  async (req, res) => {
    try {
      const sessionId = Number(req.params.sessionId);
      const { userText, kickoff } = req.body || {};
      const lang = await resolveLang(req);
      const langName = LANG_NAMES[lang];

      if (!sessionId) {
        return res.status(400).json({ error: "Missing sessionId" });
      }
      if (!kickoff && (!userText || !String(userText).trim())) {
        return res.status(400).json({ error: "Missing userText" });
      }

      const owned = await getOwnedSession(req.user.sub, sessionId);
      if (!owned) return res.status(404).json({ error: "Session not found" });
      if (owned.status && owned.status !== "active") {
        return res.status(400).json({ error: "Session is not active" });
      }

      const { rows: historyRows } = await pool.query(
        `SELECT sender, content
           FROM care_ai.chat_messages
          WHERE session_id = $1
          ORDER BY created_at ASC
          LIMIT 40`,
        [sessionId]
      );

      const history = historyRows
        .filter((m) => m.sender === "patient" || m.sender === "ai")
        .map((m) => ({
          role: m.sender === "patient" ? "user" : "model",
          parts: [{ text: m.content }],
        }));

      const { ctx, textBlock } = await fetchPatientContext(req.user.sub);

      const demographicRules = [];
      if (ctx.sex && ctx.sex !== "unknown") {
        demographicRules.push(
          "Do NOT ask for the patient's sex/gender; it's already known."
        );
      }
      if (ctx.age != null || ctx.dob) {
        demographicRules.push(
          "Do NOT ask for age or date of birth; acknowledge implicitly if needed."
        );
      }
      if (ctx.sex === "male") {
        demographicRules.push(
          "Do NOT ask about pregnancy, last menstrual period, or OB/GYN-specific questions."
        );
      } else if (ctx.sex === "female") {
        if (ctx.age != null && (ctx.age < 12 || ctx.age > 55)) {
          demographicRules.push(
            "Do NOT ask about pregnancy/LMP (age range not applicable)."
          );
        } else {
          demographicRules.push(
            "Pregnancy/LMP may be asked ONLY if clearly relevant to the chief complaint; otherwise avoid."
          );
        }
      } else {
        demographicRules.push(
          "Ask about pregnancy/LMP only if clearly relevant; otherwise avoid."
        );
      }

      demographicRules.push(
        "If medications/allergies or chronic conditions are already listed in context, do not re-ask for long lists; instead briefly confirm changes only if relevant (e.g., 'Any changes to your medications since last time?')."
      );

      const dynamicSystem = [
        ENV_SYSTEM_PROMPT || "",
        "",
        textBlock,
        "",
        "INTERACTION RULES:",
        "- Use the patient context above to avoid repeating known facts.",
        "- Ask only for missing or unclear information related to the chief concern.",
        "- Do NOT prescribe medications or order imaging; limit to symptom clarification and triage.",
        "- Keep questions concise and one at a time.",
        ...demographicRules.map((r) => `- ${r}`),
        "",
        `LANGUAGE: Conduct the ENTIRE conversation in ${langName}. Every message to the patient MUST be written in ${langName}, regardless of the language the patient writes in.${
          lang === "fr" ? ' Always address the patient formally, with "vous".' : ""
        }`,
        `ENDING: When (and only when) you are ready to end the intake, your final message MUST be exactly this sentence in ${langName} and nothing else: "${CLOSING[lang].sentence}"`,
        kickoff
          ? `\nKICKOFF BEHAVIOR: Greet the patient briefly in ${langName} (use their name if provided) and ask only ONE short question to elicit the chief concern. Do not give advice.`
          : "",
      ]
        .filter(Boolean)
        .join("\n");

      const model = genAI.getGenerativeModel({
        model: MODEL_NAME,
        systemInstruction: dynamicSystem,
      });

      const historyForChat = [
        {
          role: "user",
          parts: [{ text: `SYSTEM CONTEXT:\n${dynamicSystem}` }],
        },
        ...history,
      ];

      const chat = model.startChat({ history: historyForChat });

      const finalUserText = kickoff
        ? "Begin the intake now. (One short chief-concern question only.)"
        : String(userText);

      const result = await chat.sendMessage(finalUserText);

      const rawReply =
        result?.response?.text?.() ||
        result?.response?.candidates?.[0]?.content?.parts?.[0]?.text ||
        "(no response)";

      const reply = stripAdvice(rawReply, lang);
      const autoEnd = isClosingReply(reply);

      const { rows: saved } = await pool.query(
        `INSERT INTO care_ai.chat_messages (session_id, sender, content)
         VALUES ($1, 'ai', $2)
         RETURNING id, session_id, sender, content, created_at`,
        [sessionId, reply]
      );

      if (autoEnd) {
        try {
          // Ends the session and kicks off summary + profile extraction
          await endActiveSessionForPatient(req.user.sub, sessionId);
        } catch (e) {
          console.error("[auto-end] failed for session", sessionId, e?.message || e);
        }
      }

      return res.status(201).json({ ...saved[0], auto_end: autoEnd });
    } catch (err) {
      console.error("AI reply error:", err);
      return res.status(500).json({ error: "AI reply failed" });
    }
  }
);

module.exports = router;
