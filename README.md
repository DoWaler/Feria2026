# Sevillanas de Feria (Invitación 2026)

Mini juego rítmico (tipo DDR/Guitar Hero) hecho con **HTML + CSS + JavaScript** y **Phaser 3** (CDN, sin instalación).

## Cómo abrir

- Opción rápida: abre `index.html` en el navegador.
- Recomendado (móvil/PC en red local): levanta un servidor estático:

```bash
cd Feria2026
python3 -m http.server 8080
```

Luego abre `http://localhost:8080`.

## Personalización

- Textos / WhatsApp / parámetros del nivel: `src/settings.js`
- Notas (timestamps): `src/chart.js` (`buildChart()` devuelve un array editable)

### Música de fondo (sevillana)

Por motivos de licencia/copyright, el proyecto no incluye audio.

1) Mete tu archivo en `assets/` (por ejemplo `assets/sevillana.mp3`)
2) Actívalo en `src/settings.js`:

```js
export const BGM_URL = 'assets/sevillana.mp3'
```

## Controles

- Móvil: botones táctiles inferiores
- PC: ⬅️ / ➡️, **Espacio** (Palmas), **↑** o `G` (Giro)

## Notificación de premio por email (opcional)

Cuando alguien gana el premio del nivel secreto, el juego puede mandarte un email.

Está implementado con una Netlify Function: `/.netlify/functions/prizeNotify`.

### Configuración (Netlify)

1) Despliega el proyecto en Netlify.
2) En **Site settings → Environment variables**, añade:

- `RESEND_API_KEY`: tu API key de Resend
- `PRIZE_NOTIFY_TO`: `bravomatic19@gmail.com`
- `PRIZE_NOTIFY_FROM`: un remitente válido en Resend (por ejemplo `Feria 2026 <tu@tudominio.com>`)

Si no pones `RESEND_API_KEY`, la function no enviará email: lo dejará en los **logs** (modo demo) y el juego seguirá funcionando.

### Probar en local

Necesitas Netlify CLI:

```bash
npm i -g netlify-cli
netlify dev
```

Eso levanta el sitio y las functions en local.

En local, el modo demo se ve en la consola de `netlify dev`.
