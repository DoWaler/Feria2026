const STORAGE_KEY = 'feria2026_playerName';

export function getPlayerName() {
  try {
    const v = window.localStorage.getItem(STORAGE_KEY);
    if (!v) return null;
    const name = String(v).trim();
    return name.length ? name : null;
  } catch {
    return null;
  }
}

export function setPlayerName(name) {
  const cleaned = String(name ?? '').trim().replace(/\s+/g, ' ');
  if (!cleaned) return null;
  try {
    window.localStorage.setItem(STORAGE_KEY, cleaned);
  } catch {
    // ignore
  }
  return cleaned;
}

export function ensurePlayerName() {
  const existing = getPlayerName();
  if (existing) return existing;

  // Minimal UX: prompt nativo. Se ejecuta dentro del gesto del usuario.
  // Si cancelan, devolvemos null y no arrancamos.
  const raw = window.prompt('¿Cómo te llamas? (para apuntarte el premio)');
  if (raw == null) return null;

  const saved = setPlayerName(raw);
  return saved;
}
