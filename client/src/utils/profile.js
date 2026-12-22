export function toList(value) {
  if (value === null || value === undefined) return [];
  return (Array.isArray(value) ? value : [value])
    .map((v) => (typeof v === "string" ? v.trim() : JSON.stringify(v)))
    .filter(Boolean);
}

// "No known allergies" and the like are findings, but not warnings
const NEGATIVE = /^(no|none|nil|nka|nkda|denies|sin|ninguna?|niega|aucune?|non|pas|sans|nie)\b/i;

export function hasAllergyWarning(allergies) {
  return allergies.some((a) => !NEGATIVE.test(a));
}
