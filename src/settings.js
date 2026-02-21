// ==========================
// Personalización rápida
// ==========================

export const EVENT_TITLE = 'Feria de Abril 2026';
export const GAME_TITLE = 'Sevillanas de Feria';

// Texto final (siempre positivo)
export const INVITE_TEXT = 'Estás oficialmente invitado/a a la Feria de Abril 2026';

// Mensaje para WhatsApp (editable)
export const WHATSAPP_MESSAGE =
  '¡Olé! Confirmo asistencia a la Feria de Abril 2026. ¿Dónde y a qué hora quedamos?';

export const WHATSAPP_URL = `https://wa.me/?text=${encodeURIComponent(WHATSAPP_MESSAGE)}`;

// Endpoint opcional para notificarte cuando alguien gane un premio.
// Implementado como Netlify Function en /netlify/functions/prizeNotify.js
// Si NO lo quieres, ponlo a ''
export const PRIZE_NOTIFY_ENDPOINT = '/.netlify/functions/prizeNotify';

// ==========================
// Easter egg (nivel secreto)
// ==========================

// Segmento de la misma sevillana:
// - Al activar el nivel secreto: el audio arranca en 0:55
// - El juego empieza en 1:02 (cuenta atrás entre medias)
// - Termina en 1:40
export const EASTER_AUDIO_START_S = 55;
export const EASTER_GAME_START_S = 62;
export const EASTER_END_S = 100;

// Placeholder (me dices el premio real luego)
export const EASTER_PRIZE_NAME = 'Premio sorpresa';

// ==========================
// Parámetros del nivel
// ==========================

// Duración aproximada de la primera sevillana (en segundos)
export const LEVEL_DURATION_S = 35;

// Conteo previo antes de empezar el juego (segundos)
export const COUNTDOWN_S = 5;

// BPM constante para “sensación” de compás (el chart usa timestamps igualmente)
export const BPM = 120;

// Ventanas de acierto (en milisegundos) — permisivo y sin game over
export const HIT_WINDOWS_MS = {
  perfect: 140,
  good: 260,
  late: 380,
};

// Velocidad visual de caída (pixels por segundo)
export const NOTE_SPEED_PX_S = 780;

// Separación mínima de notas del mismo carril (ms) para evitar “doble hit” raro
export const MIN_LANE_GAP_MS = 120;

// ==========================
// Música de fondo (opcional)
// ==========================
// Por defecto no se carga música para evitar 404.
// Para activarla:
// 1) coloca un archivo en /assets (ej. assets/sevillana.mp3)
// 2) pon aquí la ruta relativa.
export const BGM_URL = 'assets/A la Puerta de Toledo.mp3';
export const BGM_VOLUME = 0.35;
export const BGM_LOOP = true;

// Sincronía: el chart está en ms desde inicio de canción.
// Ajusta este offset si notas que las notas van adelantadas/atrasadas respecto a la música.
// Valores típicos: entre -300 y +300.
export const BGM_OFFSET_MS = 0;

// SFX "¡Olé!" (opcional). Si está definido, se usa este audio en vez del sintetizado.
export const OLE_URL = 'assets/banderillero-ole.mp3';
export const OLE_VOLUME = 0.55;

// Dispara el olé al encadenar MÁS de 5 Perfect seguidos (6+).
export const PERFECT_STREAK_FOR_OLE = 6;
