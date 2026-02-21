import { INVITE_TEXT, WHATSAPP_MESSAGE } from '../settings.js';
import { PRIZES, getPrizeById } from '../prizes.js';

export class ResultScene extends Phaser.Scene {
  constructor() {
    super('Result');

    this.playerName = null;

    this.prizeModal = null;
    this.isPrizeModalOpen = false;
  }

  preload() {
    // Premios (imágenes) para el nivel secreto.
    for (const p of PRIZES) {
      if (!this.textures.exists(p.imageKey)) {
        this.load.image(p.imageKey, p.imageUrl);
      }
    }
  }

  pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  getScoreContext({ total, perfect, good, late }) {
    const points = perfect * 3 + good * 2 + late * 1;
    const maxPoints = Math.max(1, total * 3);
    const pct = points / maxPoints;
    return { points, maxPoints, pct };
  }

  buildResultRoastText({ total, perfect, good, late, miss }) {
    const { pct } = this.getScoreContext({ total, perfect, good, late });

    const TOP = [
      'Illo, para ya, que va a pensá la gente que tú sabe bailá.',
      'Eso no e normal, ¿tú has ensayao o qué?',
      'A ti te han parío en una caseta, ¿no?',
      'Con ese compá te dejan entrá en cualquier lao.',
      'Ojú… esto ya e presumí.',
    ];

    const BUENO = [
      'No ha sío perfecto, pero no te quita nadie lo bailao.',
      'Ahí hay arte… escondío, pero hay.',
      'Eso con dos copas más sale del tirón.',
      'No e de concurso, pero pa la Feria sobra.',
      'Tú llega a la caseta y ya se verá.',
    ];

    const REGULERO = [
      'Mira, bailá bailá… regularcito, ¿eh?',
      'Eso no e compá, eso e entusiasmo.',
      'Las palmas te las salta, pero la intención e buena.',
      'Menos baile y más rebujito, que ahí e donde tú brillas.',
      'Tú no marques más palmas, tú sonríe.',
    ];

    const CAOTICO = [
      'Illo… ¿tú estabas mirando la pantalla o el techo?',
      'Esto ha sío valiente, pero compá… poco.',
      'Tú en la Feria mejor da palmas por dentro.',
      'Bailá no bailas, pero ánimo no te falta.',
      'Si esto fuera un tablao, ya habrían apagao las luces.',
    ];

    // Umbrales alineados con el “siempre positivo”: vacile, pero con cariño.
    if (pct >= 0.86) return this.pick(TOP);
    if (pct >= 0.68) return this.pick(BUENO);
    if (pct >= 0.48) return this.pick(REGULERO);

    // Si ha habido muy pocos fallos, suavizamos el caótico.
    if (miss <= 1) return this.pick(REGULERO);
    return this.pick(CAOTICO);
  }

  buildWhatsappText({ total, perfect, good, late, miss }) {
    const { points, maxPoints, pct } = this.getScoreContext({ total, perfect, good, late });

    const NIVELAZO = [
      'Illo, eso no e bailá, eso e arte. Apúntame a la Feria ya.',
      'Niña/o, eso ha sío mu grande… yo ahí tengo que estar.',
      'Con ese compá no se puede faltá. Yo voy fijo.',
      'Eso con un rebujito entra solo, ya te digo yo que sí.',
      'Ole tú, que eso no lo hace cualquiera. Feria confirmá.',
    ];

    const BUENO = [
      'No ha sío perfecto, pero tiene su aquel. Yo voy.',
      'Eso en la Feria, con música y gente, se ve distinto.',
      'No e de tablao, pero pa la caseta vale de sobra.',
      'Con dos palmás más y un rebujito, esto sale solo.',
      'Illo, yo voy, que allí se me quita la vergüenza.',
    ];

    const REGULERO = [
      'Mira, bailá no bailo… pero yo a la Feria voy.',
      'De compá voy justito, pero de ganas voy sobrao.',
      'Eso con una copa en la mano mejora seguro.',
      'Yo no bailo, pero animo, y eso también cuenta.',
      'Tú no te preocupes, que allí se arregla tó.',
    ];

    const CAOTICO = [
      'Esto ha sío un desastre, pero yo me planto allí igual.',
      'No bailo ni pa atrás, pero en la Feria no falto.',
      'Si hay caseta y rebujito, lo demás me da igual.',
      'Yo voy a la Feria a lo que voy, y tú ya sabe.',
      'De baile regular, de ambiente el primero.',
    ];

    const SUELTAS = [
      'Eso allí, con albero, suena distinto.',
      'Lo importante e llegá… y no sabé cuándo irse.',
      'La Feria no se baila, la Feria se vive.',
      'Eso en la caseta se ve mejor.',
      'Illo, eso no se piensa mucho.',
    ];

    let tierLabel = 'REGULERO – Más arte que compás';
    let tierPhrases = REGULERO;
    if (pct >= 0.86) {
      tierLabel = 'NIVELAZO – Feriante de verdad';
      tierPhrases = NIVELAZO;
    } else if (pct >= 0.68) {
      tierLabel = 'BUENO – Con gracia, aunque regular';
      tierPhrases = BUENO;
    } else if (pct >= 0.48) {
      tierLabel = 'REGULERO – Más arte que compás';
      tierPhrases = REGULERO;
    } else {
      tierLabel = 'CAÓTICO – El que no debe marcar palmas';
      tierPhrases = CAOTICO;
    }

    const lines = [
      this.playerName ? `Soy ${this.playerName}.` : null,
      `Soy un "${tierLabel}".`,
      this.pick(tierPhrases),
      `Puntos: ${points}/${maxPoints}.`,
      `Perfect: ${perfect} · Bien: ${good} · Tarde: ${late} · Fallo: ${miss}.`,
    ];

    // A veces añadimos una frase suelta como coletilla
    if (Math.random() < 0.55) {
      lines.push(this.pick(SUELTAS));
    }

    // Si venimos del nivel secreto, lo dejamos por escrito.
    if (this.easterEgg?.played) {
      if (this.easterEgg.won) {
        const origin = typeof window !== 'undefined' ? window.location.origin : '';
        const prizeUrl = this.easterEgg.prizeImageUrl ? `${origin}/${this.easterEgg.prizeImageUrl}` : null;
        lines.push(
          `He hecho el easter egg y he ganado el premio: ${this.easterEgg.prizeName}` +
            (prizeUrl ? ` (${prizeUrl})` : '.')
        );
      } else {
        lines.push('He hecho el easter egg (pero el premio se me ha escapao).');
      }
    }

    // Remate final editable desde settings
    lines.push(WHATSAPP_MESSAGE);

    return lines.filter(Boolean).join('\n');
  }

  init(data) {
    this.summary = data?.summary ?? null;
    this.easterEgg = data?.easterEgg ?? null;
    this.playerName = typeof data?.playerName === 'string' ? data.playerName : null;
  }

  create() {
    const { width, height } = this.scale;

    document.getElementById('game')?.classList.remove('bg-feria');

    const bg = this.add.graphics();
    bg.fillStyle(0xd8b55f, 1);
    bg.fillRect(0, 0, width, height);
    bg.fillStyle(0xb0172a, 1);
    bg.fillRect(0, 0, width, 120);

    // Farolillos
    const lights = this.add.graphics();
    lights.lineStyle(3, 0x111111, 0.18);
    lights.beginPath();
    lights.moveTo(30, 130);
    lights.lineTo(width - 30, 130);
    lights.strokePath();
    const count = 8;
    const step = (width - 60) / (count - 1);
    for (let i = 0; i < count; i++) {
      const cx = 30 + i * step;
      const cy = 144 + (i % 2 === 0 ? 8 : 12);
      lights.fillStyle(0xffffff, 0.45);
      lights.fillCircle(cx, cy, 7);
      lights.fillStyle(0xd8b55f, 0.28);
      lights.fillCircle(cx, cy, 10);
    }

    const total = this.summary?.total ?? 0;
    const perfect = this.summary?.perfect ?? 0;
    const good = this.summary?.good ?? 0;
    const late = this.summary?.late ?? 0;
    const miss = this.summary?.miss ?? 0;

    const { points, maxPoints, pct } = this.getScoreContext({ total, perfect, good, late });

    // Botón de nivel secreto (solo si ha sido "experto" en el nivel normal)
    const unlockSecret = !this.easterEgg?.played && (pct >= 0.92 || miss === 0);
    const retrySecret = Boolean(this.easterEgg?.played && !this.easterEgg?.won);

    const roastText = this.buildResultRoastText({ total, perfect, good, late, miss });

    const whatsappText = this.buildWhatsappText({ total, perfect, good, late, miss });
    const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(whatsappText)}`;

    // Siempre positivo: elige un título gracioso según aciertos, pero sin “castigar”.
    const accuracy = total > 0 ? (perfect + good + late) / total : 1;

    let title = '¡Olé, qué compás!';
    if (accuracy > 0.86) title = '¡Arte puro!';
    else if (accuracy > 0.72) title = '¡Qué salero!';
    else if (accuracy > 0.58) title = '¡Con duende!';

    this.add
      .text(width / 2, 170, title, {
        fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, Arial',
        fontSize: '40px',
        color: '#111',
        fontStyle: '700',
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, 212, `“${roastText}”`, {
        fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, Arial',
        fontSize: '16px',
        color: '#111',
        align: 'center',
        wordWrap: { width: width - 80 },
        lineSpacing: 8,
      })
      .setOrigin(0.5)
      .setAlpha(0.88);

    this.add
      .text(width / 2, 270, INVITE_TEXT, {
        fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, Arial',
        fontSize: '22px',
        color: '#111',
        align: 'center',
        wordWrap: { width: width - 60 },
        lineSpacing: 10,
      })
      .setOrigin(0.5);

    const prizeLine = this.easterEgg?.played
      ? this.easterEgg.won
        ? `Premio: (pulsa para revelarlo)` + (this.easterEgg.alreadyClaimed ? ' (ya reclamado en este móvil)' : '')
        : 'Nivel secreto: sin premio'
      : null;

    const cardG = this.add.graphics();
    cardG.fillStyle(0xffffff, 0.22);
    const cardY = unlockSecret ? 305 : 330;
    const cardH = unlockSecret ? 130 : 210;
    cardG.fillRoundedRect(30, cardY, width - 60, cardH, 22);
    cardG.lineStyle(2, 0xffffff, 0.25);
    cardG.strokeRoundedRect(30, cardY, width - 60, cardH, 22);

    const statsBaseY = unlockSecret ? cardY + cardH / 2 + 5 : 400;

    this.add
      .text(
        width / 2,
        statsBaseY,
        [
          prizeLine,
          `Puntos: ${points}/${maxPoints}`,
          `Perfect: ${perfect}   Bien: ${good}`,
          `Tarde: ${late}   Fallo: ${miss}`,
        ]
          .filter(Boolean)
          .join('\n'),
        {
          fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, Arial',
          fontSize: '18px',
          color: '#111',
          align: 'center',
          lineSpacing: 10,
        },
      )
      .setOrigin(0.5);

    // Botón para abrir “ventanita” con el premio (solo si hay premio)
    const prizeForModal = this.easterEgg?.prizeId ? getPrizeById(this.easterEgg.prizeId) : null;
    const showPrizeButton = Boolean(
      this.easterEgg?.played && this.easterEgg.won && prizeForModal && this.textures.exists(prizeForModal.imageKey),
    );

    if (showPrizeButton) {
      const prizeBtnY = height - 350;
      const prizeBtn = this.add
        .rectangle(width / 2, prizeBtnY, width - 110, 58, 0xffffff, 0.22)
        .setStrokeStyle(2, 0xffffff, 0.22)
        .setInteractive({ useHandCursor: true });

      const prizeBtnLabel = this.add
        .text(width / 2, prizeBtnY, '🎁 Pulsar para ver el premio', {
          fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, Arial',
          fontSize: '16px',
          color: '#111',
          fontStyle: '900',
        })
        .setOrigin(0.5)
        .setAlpha(0.92);

      const openPrizeModal = () => {
        if (this.isPrizeModalOpen) return;
        this.isPrizeModalOpen = true;

        const overlay = this.add
          .rectangle(width / 2, height / 2, width, height, 0x000000, 0.55)
          .setInteractive();

        const panelW = Math.min(width - 70, 360);
        const panelH = 360;
        const panelX = width / 2 - panelW / 2;
        const panelY = height / 2 - panelH / 2;

        const panelG = this.add.graphics();
        panelG.fillStyle(0xffffff, 0.92);
        panelG.fillRoundedRect(panelX, panelY, panelW, panelH, 22);
        panelG.lineStyle(2, 0xffffff, 0.25);
        panelG.strokeRoundedRect(panelX, panelY, panelW, panelH, 22);

        const title = this.add
          .text(width / 2, panelY + 34, 'Tu premio', {
            fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, Arial',
            fontSize: '22px',
            color: '#111',
            fontStyle: '900',
          })
          .setOrigin(0.5);

        const img = this.add.image(width / 2, panelY + 160, prizeForModal.imageKey);
        // Mantener proporción y encajar dentro del panel
        const maxSize = 170;
        const scale = maxSize / Math.max(1, img.width, img.height);
        img.setScale(scale).setAlpha(0.98);

        const name = this.add
          .text(width / 2, panelY + 265, prizeForModal.name, {
            fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, Arial',
            fontSize: '18px',
            color: '#111',
            fontStyle: '800',
          })
          .setOrigin(0.5);

        const closeBtnY = panelY + panelH - 44;
        const closeBtn = this.add
          .rectangle(width / 2, closeBtnY, Math.min(panelW - 60, 240), 46, 0xb0172a, 1)
          .setStrokeStyle(2, 0xffffff, 0.25)
          .setInteractive({ useHandCursor: true });

        const closeLbl = this.add
          .text(width / 2, closeBtnY, 'Cerrar', {
            fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, Arial',
            fontSize: '18px',
            color: '#fff',
            fontStyle: '800',
          })
          .setOrigin(0.5);

        const closePrizeModal = () => {
          if (!this.isPrizeModalOpen) return;
          this.isPrizeModalOpen = false;
          this.prizeModal?.destroy(true);
          this.prizeModal = null;
        };

        overlay.on('pointerdown', closePrizeModal);
        closeBtn.on('pointerdown', closePrizeModal);

        this.prizeModal = this.add.container(0, 0, [overlay, panelG, title, img, name, closeBtn, closeLbl]);
        this.prizeModal.setDepth(9999);
      };

      prizeBtn.on('pointerdown', openPrizeModal);
      prizeBtnLabel.on('pointerdown', openPrizeModal);
    }

    if (unlockSecret) {
      const secretBtnY = 472;
      this.add
        .text(width / 2, secretBtnY - 44, 'Recompensa desbloqueada', {
          fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, Arial',
          fontSize: '14px',
          color: '#111',
          fontStyle: '900',
        })
        .setOrigin(0.5)
        .setAlpha(0.9);

      const secretBtn = this.add
        .rectangle(width / 2, secretBtnY, width - 90, 64, 0xb0172a, 1)
        .setStrokeStyle(3, 0xffffff, 0.28)
        .setInteractive({ useHandCursor: true });

      const secretLabel = this.add
        .text(width / 2, secretBtnY, '🎁 Nivel secreto (premio)', {
          fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, Arial',
          fontSize: '18px',
          color: '#fff',
          fontStyle: '900',
        })
        .setOrigin(0.5)
        .setAlpha(0.98);

      this.tweens.add({
        targets: [secretBtn, secretLabel],
        scale: { from: 1, to: 1.03 },
        duration: 620,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });

      secretBtn.on('pointerdown', () => {
        this.cameras.main.flash(180, 255, 255, 255);
        this.scene.start('Game', { variant: 'secret', playerName: this.playerName });
      });
    }

    if (retrySecret) {
      const retryBtnY = height - 350;
      const retryBtn = this.add
        .rectangle(width / 2, retryBtnY, width - 110, 58, 0xb0172a, 1)
        .setStrokeStyle(2, 0xffffff, 0.25)
        .setInteractive({ useHandCursor: true });

      this.add
        .text(width / 2, retryBtnY, '🔁 Reintentar nivel secreto', {
          fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, Arial',
          fontSize: '16px',
          color: '#fff',
          fontStyle: '900',
        })
        .setOrigin(0.5)
        .setAlpha(0.98);

      retryBtn.on('pointerdown', () => {
        this.cameras.main.flash(180, 255, 255, 255);
        this.scene.start('Game', { variant: 'secret', playerName: this.playerName });
      });
    }

    const button = this.add
      .rectangle(width / 2, height - 260, width - 80, 76, 0xb0172a, 1)
      .setStrokeStyle(2, 0xffffff, 0.25)
      .setInteractive({ useHandCursor: true });

    this.add
      .text(width / 2, height - 260, 'Confirmar asistencia', {
        fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, Arial',
        fontSize: '22px',
        color: '#fff',
        fontStyle: '700',
      })
      .setOrigin(0.5);

    const sub = this.add
      .text(width / 2, height - 195, 'Abre WhatsApp con un mensaje listo ✨', {
        fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, Arial',
        fontSize: '14px',
        color: '#111',
        alpha: 0.85,
      })
      .setOrigin(0.5);

    button.on('pointerdown', () => {
      if (this.isPrizeModalOpen) return;
      window.location.href = whatsappUrl;
    });

    // Repetir o volver a inicio con cualquier toque
    this.input.on('pointerdown', () => {
      // no-op: evitamos que cualquier toque “salte” el botón
    });

    this.events.on('ui-action', () => {
      // “ui-action” aquí lo usamos como confirmación rápida
      if (this.isPrizeModalOpen) return;
      window.location.href = whatsappUrl;
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off('ui-action');
      this.prizeModal?.destroy(true);
      this.prizeModal = null;
      this.isPrizeModalOpen = false;
    });
  }
}
