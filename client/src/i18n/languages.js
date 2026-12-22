export const LANGUAGES = [
  { code: "en", name: "English", locale: "en-US" },
  { code: "es", name: "Español", locale: "es-ES" },
  { code: "fr", name: "Français", locale: "fr-FR" },
];

// "fr-CA" -> the French entry; anything unsupported -> English
export function findLanguage(lng) {
  const base = String(lng || "").toLowerCase().split("-")[0];
  return LANGUAGES.find(({ code }) => code === base) || LANGUAGES[0];
}
