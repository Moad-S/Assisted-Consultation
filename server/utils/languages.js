// Languages the app supports. The AI chat (routes/ai.js), summaries
// (ai/summarizer.js) and doctor notes (routes/doctor.js) also keep their own
// per-language text, so a new language needs entries there too.
const LANG_NAMES = { en: "English", es: "Spanish", fr: "French" };
const SUPPORTED_LANGS = Object.keys(LANG_NAMES);
const DEFAULT_LANG = "en";

const isSupportedLang = (lang) => SUPPORTED_LANGS.includes(lang);
const toSupportedLang = (lang) => (isSupportedLang(lang) ? lang : DEFAULT_LANG);

module.exports = {
  LANG_NAMES,
  SUPPORTED_LANGS,
  DEFAULT_LANG,
  isSupportedLang,
  toSupportedLang,
};
