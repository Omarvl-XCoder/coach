const MEDICAL_RED_FLAGS: { pattern: RegExp; label: string }[] = [
  { pattern: /dolor\s+agudo|punzada|pinchazo|dolor\s+fuerte/i, label: "dolor agudo" },
  { pattern: /mareo|mareos|v[eé]rtigo|desmayo|visi[oó]n\s+borrosa/i, label: "mareo o vértigo" },
  { pattern: /dolor\s+de\s+pecho|opresi[oó]n\s+en\s+el\s+pecho|taquicardia|palpitaciones/i, label: "síntoma cardiovascular" },
  { pattern: /lesi[oó]n|desgarro|fractura|hernia|esguince|inflamaci[oó]n\s+severa/i, label: "posible lesión" },
  { pattern: /condici[oó]n\s+m[eé]dica|diagn[oó]stico|m[eé]dico\s+me\s+indic[oó]|hipertensi[oó]n|diabetes/i, label: "condición médica" },
];

export interface MedicalAlertResult {
  hasAlert: boolean;
  matchedTerms: string[];
  message: string | null;
}

export function detectMedicalAlert(notes: string): MedicalAlertResult {
  const clean = (notes || "").trim();
  if (!clean) {
    return { hasAlert: false, matchedTerms: [], message: null };
  }

  const matched = MEDICAL_RED_FLAGS.filter((f) => f.pattern.test(clean)).map(
    (f) => f.label
  );

  if (matched.length === 0) {
    return { hasAlert: false, matchedTerms: [], message: null };
  }

  return {
    hasAlert: true,
    matchedTerms: matched,
    message: `Aviso de salud: detectamos una posible alerta (${matched.join(", ")}). Te recomendamos consultar a un médico antes de continuar exigiendo cargas. Hemos pausado automáticamente los aumentos de carga en tu plan.`,
  };
}