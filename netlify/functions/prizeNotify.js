export async function handler(event) {
  const corsHeaders = {
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'POST, OPTIONS',
    'access-control-allow-headers': 'content-type',
  };

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers: corsHeaders, body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers: corsHeaders, body: 'Method Not Allowed' };
  }

  let payload;
  try {
    payload = JSON.parse(event.body || '{}');
  } catch {
    return { statusCode: 400, headers: corsHeaders, body: 'Invalid JSON' };
  }

  if (payload?.type !== 'feria2026_prize') {
    return { statusCode: 400, headers: corsHeaders, body: 'Invalid payload type' };
  }

  const resendApiKey = process.env.RESEND_API_KEY;
  const to = process.env.PRIZE_NOTIFY_TO || 'bravomatic19@gmail.com';
  const from = process.env.PRIZE_NOTIFY_FROM || 'Feria 2026 <onboarding@resend.dev>';

  const playerName = String(payload.playerName || '').trim() || '(Sin nombre)';
  const prizeName = String(payload.prizeName || '').trim() || '(Sin premio)';
  const prizeId = String(payload.prizeId || '').trim() || '(sin id)';
  const claimedAt = payload.claimedAt ? new Date(payload.claimedAt).toISOString() : new Date().toISOString();

  const ip =
    event.headers?.['x-nf-client-connection-ip'] ||
    event.headers?.['x-forwarded-for'] ||
    event.headers?.['client-ip'] ||
    '';
  const ua = event.headers?.['user-agent'] || '';

  const subject = `Feria 2026 – Premio ganado: ${prizeName}`;
  const text = [
    'Se ha ganado un premio en el nivel secreto.',
    '',
    `Jugador/a: ${playerName}`,
    `Premio: ${prizeName}`,
    `Prize ID: ${prizeId}`,
    `Fecha: ${claimedAt}`,
    ip ? `IP: ${ip}` : null,
    ua ? `User-Agent: ${ua}` : null,
  ]
    .filter(Boolean)
    .join('\n');

  // Modo demo ("invéntatelo"): si no hay API key, dejamos la info en logs
  // y devolvemos 200 para que el juego no falle.
  if (!resendApiKey) {
    console.log('[prizeNotify] DEMO (no RESEND_API_KEY). Would send email:');
    console.log({ to, from, subject, text });
    return { statusCode: 200, headers: corsHeaders, body: 'logged (demo)' };
  }

  try {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${resendApiKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ from, to, subject, text }),
    });

    if (!resp.ok) {
      const detail = await resp.text().catch(() => '');
      return {
        statusCode: 502,
        headers: corsHeaders,
        body: `Resend error (${resp.status}): ${detail}`,
      };
    }

    return { statusCode: 200, headers: corsHeaders, body: 'ok' };
  } catch (e) {
    return {
      statusCode: 500,
      headers: corsHeaders,
      body: `Send failed: ${e?.message || String(e)}`,
    };
  }
}
