import {
  BPM,
  BGM_LOOP,
  BGM_OFFSET_MS,
  BGM_VOLUME,
  BGM_URL,
  COUNTDOWN_S,
  EASTER_AUDIO_START_S,
  EASTER_END_S,
  EASTER_GAME_START_S,
  EASTER_PRIZE_NAME,
  HIT_WINDOWS_MS,
  LEVEL_DURATION_S,
  MIN_LANE_GAP_MS,
  NOTE_SPEED_PX_S,
  OLE_URL,
  OLE_VOLUME,
  PERFECT_STREAK_FOR_OLE,
} from '../settings.js';
import { buildChart } from '../chart.js';
import { buildSecretChart } from '../secretChart.js';
import { ensureAudioUnlocked, playClap, playOle } from '../audio.js';
import { PRIZES, getPrizeById } from '../prizes.js';
import { notifyPrizeWin } from '../notify.js';

const PRIZE_CLAIM_STORAGE_KEY = 'feria2026_prizeClaim';

const LANES = [
  { id: 'left', icon: '⬅️', label: 'Izq' },
  { id: 'right', icon: '➡️', label: 'Der' },
  { id: 'clap', icon: '👏', label: 'Palmas' },
  { id: 'turn', icon: '🔄', label: 'Giro' },
];

export class GameScene extends Phaser.Scene {
  constructor() {
    super('Game');

    this.variant = 'normal';
    this.easter = null;
    this.playerName = null;

    this.chart = [];
    this.noteSprites = [];
    this.spawnIndex = 0;

    this.startedAt = 0;
    this.songTimeMs = 0;

    this.hitLineY = 0;
    this.spawnY = -80;

    this.hitZone = null;
    this.hitZoneCore = null;
    this.hitTargets = new Map();

    this.stats = null;
    this.lastHitByLane = new Map();

    this.laneFlash = new Map();
    this.feedbackText = null;

    this.oleCooldownMs = 0;
    this.didFinale = false;

    this.bgm = null;

    this.isCountingDown = false;
    this.countdownEndsAt = 0;
    this.countdownText = null;
    this.countdownHintText = null;
    this.countdownPanel = null;
    this.countdownPrefix = 'Empieza en';

    this.perfectStreak = 0;
    this.olePlayedThisStreak = false;
  }

  init(data) {
    this.variant = data?.variant === 'secret' ? 'secret' : 'normal';
    this.playerName = typeof data?.playerName === 'string' ? data.playerName : null;
    if (this.variant === 'secret') {
      this.easter = {
        audioStartS: EASTER_AUDIO_START_S,
        gameStartS: EASTER_GAME_START_S,
        endS: EASTER_END_S,
      };
      this.countdownPrefix = 'Comienza en';
    } else {
      this.easter = null;
      this.countdownPrefix = 'Empieza en';
    }
  }

  remapSecretLane(tMs, laneId) {
    // Para que el easter egg no sea “igual”: cada ~8s barajamos parejas
    // (izq<->der) y (palmas<->giro). Mantiene los mismos tiempos del chart.
    const phase = this.easter ? Math.floor((tMs - this.easter.gameStartS * 1000) / 8000) : 0;
    if (phase % 2 === 0) return laneId;

    const map = {
      left: 'right',
      right: 'left',
      clap: 'turn',
      turn: 'clap',
    };
    return map[laneId] ?? laneId;
  }

  formatMMSS(totalSeconds) {
    const s = Math.max(0, Math.floor(totalSeconds));
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  }

  create() {
    const { width, height } = this.scale;

    document.getElementById('game')?.classList.add('bg-feria');

    // iOS/Safari: no hacer await aquí, para no perder el gesto del usuario
    ensureAudioUnlocked().catch(() => {
      // ignore
    });

    // Estado
    if (this.variant === 'secret') {
      this.chart = buildSecretChart().map((n) => ({ ...n, lane: this.remapSecretLane(n.t, n.lane) }));
    } else {
      this.chart = buildChart();
    }
    this.noteSprites = [];
    this.spawnIndex = 0;
    this.stats = { total: this.chart.length, perfect: 0, good: 0, late: 0, miss: 0 };
    this.lastHitByLane.clear();
    this.didFinale = false;

    this.perfectStreak = 0;
    this.olePlayedThisStreak = false;

    // Fondo feria
    const bg = this.add.graphics();
    // Base suave: deja que se vea la foto difuminada por CSS.
    bg.fillStyle(0xd8b55f, 0.55);
    bg.fillRect(0, 0, width, height);
    bg.fillStyle(0xb0172a, 0.85);
    bg.fillRect(0, 0, width, 100);

    // Modo secreto: look más “nocturno”/misterioso (sin cambiar la estructura)
    if (this.variant === 'secret') {
      const overlay = this.add.graphics();
      overlay.fillStyle(0x111111, 0.12);
      overlay.fillRect(0, 0, width, height);
      overlay.fillStyle(0x111111, 0.10);
      overlay.fillRect(0, 0, width, 110);
    }

    // Zona de impacto
    this.hitLineY = height - 210;

    // Layout carriles
    const lanesArea = {
      x: 24,
      y: 120,
      w: width - 48,
      h: height - 120 - 260,
    };

    // Textura sutil tipo azulejo (Sevilla)
    this.makeAzulejoTexture();
    this.add
      .tileSprite(
        lanesArea.x + lanesArea.w / 2,
        lanesArea.y + lanesArea.h / 2,
        lanesArea.w,
        lanesArea.h,
        'azulejo',
      )
      .setAlpha(0.11);

    // Marco principal (panel "feria")
    this.drawFeriaFrame(lanesArea);

    // Farolillos arriba
    this.drawFarolillos({ x: lanesArea.x, y: lanesArea.y - 14, w: lanesArea.w });

    const laneW = lanesArea.w / LANES.length;

    // Carriles
    for (let i = 0; i < LANES.length; i++) {
      const laneX = lanesArea.x + i * laneW;

      // Panel de carril con esquinas redondeadas
      const lanePanel = this.add.graphics();
      lanePanel.fillStyle(0xffffff, 0.14);
      lanePanel.fillRoundedRect(laneX + 5, lanesArea.y, laneW - 10, lanesArea.h, 18);
      lanePanel.lineStyle(2, 0xffffff, 0.18);
      lanePanel.strokeRoundedRect(laneX + 5, lanesArea.y, laneW - 10, lanesArea.h, 18);

      this.add
        .text(laneX + laneW / 2, lanesArea.y + 26, LANES[i].icon, {
          fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, Arial',
          fontSize: '24px',
        })
        .setOrigin(0.5);

      const flash = this.add
        .rectangle(laneX + laneW / 2, lanesArea.y + lanesArea.h / 2, laneW - 10, lanesArea.h, 0xffffff, 0)
        .setBlendMode(Phaser.BlendModes.ADD);

      this.laneFlash.set(LANES[i].id, flash);

      // Dianas en la línea de golpe (para que se entienda el punto exacto)
      const targetX = laneX + laneW / 2;
      const outer = this.add
        .circle(targetX, this.hitLineY, 18, 0xffffff, 0.08)
        .setStrokeStyle(3, 0xffffff, 0.38)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(40);

      const inner = this.add
        .circle(targetX, this.hitLineY, 11, 0xb0172a, 0.18)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(41);

      this.hitTargets.set(LANES[i].id, { outer, inner });
    }

    // Línea de impacto
    const hitLine = this.add.graphics();
    hitLine.lineStyle(4, 0x111111, 0.45);
    hitLine.beginPath();
    hitLine.moveTo(lanesArea.x, this.hitLineY);
    hitLine.lineTo(lanesArea.x + lanesArea.w, this.hitLineY);
    hitLine.strokePath();

    // Halo de impacto (más bonito)
    const glow = this.add.graphics();
    glow.fillStyle(0xffffff, 0.09);
    glow.fillRoundedRect(lanesArea.x, this.hitLineY - 10, lanesArea.w, 20, 12);

    // Banda visible de “zona de golpe” (pulsante) — mejora claridad del Perfect
    this.hitZone = this.add
      .rectangle(lanesArea.x + lanesArea.w / 2, this.hitLineY, lanesArea.w, 46, 0xffffff, 0.06)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(35);

    this.hitZoneCore = this.add
      .rectangle(lanesArea.x + lanesArea.w / 2, this.hitLineY, lanesArea.w, 6, 0xffffff, 0.14)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(36);

    this.tweens.add({
      targets: [this.hitZone, this.hitZoneCore],
      alpha: { from: 0.06, to: 0.14 },
      duration: 520,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // HUD
    const header = this.variant === 'secret' ? 'Nivel secreto · Premio si 0 fallos' : 'Primera sevillana';
    this.add
      .text(18, 18, header, {
        fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, Arial',
        fontSize: '18px',
        color: '#111',
      })
      .setAlpha(0.9);

    this.add
      .text(width - 18, 18, `${BPM} BPM`, {
        fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, Arial',
        fontSize: '14px',
        color: '#111',
      })
      .setOrigin(1, 0)
      .setAlpha(0.8);

    this.feedbackText = this.add
      .text(width / 2, this.hitLineY - 70, '', {
        fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, Arial',
        fontSize: '40px',
        color: '#111',
        fontStyle: '800',
      })
      .setOrigin(0.5)
      .setAlpha(0);

    // Textura de nota (generada)
    this.makeNoteTexture();

    // Inicio (fallback si no hay música)
    this.startedAt = this.time.now;

    // Música de fondo (opcional) — si existe, usaremos su tiempo como reloj maestro
    if (BGM_URL && this.cache.audio && this.cache.audio.exists('bgm')) {
      try {
        this.bgm = this.sound.add('bgm', { loop: BGM_LOOP, volume: BGM_VOLUME });
      } catch {
        this.bgm = null;
      }
    }

    // Conectar inputs desde UI bridge
    this.events.on('ui-action', (action) => {
      if (this.isCountingDown) return;
      this.handleAction(action);
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off('ui-action');
      document.getElementById('game')?.classList.remove('bg-feria');

      if (this.bgm) {
        try {
          this.bgm.stop();
          this.bgm.destroy();
        } catch {
          // ignore
        }
      }
    });

    this.input.on('pointerdown', () => {
      // no-op
    });

    // Conteo previo antes de comenzar
    const countdownS =
      this.variant === 'secret' ? Math.max(0, this.easter.gameStartS - this.easter.audioStartS) : COUNTDOWN_S;
    this.startCountdown(countdownS);

    if (this.variant === 'secret') {
      // En fallback sin música: simulamos que el reloj ya va en audioStart
      this.startedAt = this.time.now - this.easter.audioStartS * 1000;

      // El audio arranca al entrar en el nivel secreto (0:55)
      this.tryStartBgm(this.easter.audioStartS);

      // Terminar en 1:40 (desde el inicio del audio)
      const totalMs = (this.easter.endS - this.easter.audioStartS) * 1000;
      this.time.delayedCall(totalMs + 600, () => this.endLevel());
      this.time.delayedCall(totalMs + 450, () => this.cleanupRemainingAsMiss());
    } else {
      // Terminar tras conteo + duración
      const totalMs = (COUNTDOWN_S + LEVEL_DURATION_S) * 1000;
      this.time.delayedCall(totalMs + 600, () => {
        this.endLevel();
      });

      this.time.delayedCall(totalMs + 450, () => {
        this.cleanupRemainingAsMiss();
      });
    }

    this.oleCooldownMs = 0;
  }

  getSongTimeMs() {
    // Preferimos el tiempo real del audio si está disponible,
    // porque así el chart va “pegado” a la música incluso si hay pequeños tirones.
    let tMs = 0;

    if (this.bgm && this.bgm.isPlaying) {
      // Phaser expone `seek` (segundos desde inicio)
      tMs = this.bgm.seek * 1000;
    } else {
      // Fallback sin música
      tMs = this.time.now - this.startedAt;
    }

    tMs += BGM_OFFSET_MS;
    return Math.max(0, tMs);
  }

  tryStartBgm(seekS = 0) {
    if (!this.bgm) return false;
    if (this.bgm.isPlaying) return true;

    try {
      if (this.sound?.locked) {
        // Phaser suele desbloquearse con un gesto, pero por si acaso:
        this.sound.unlock();
      }
      const ctx = this.sound?.context;
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {
          // ignore
        });
      }
      if (seekS && seekS > 0) {
        return this.bgm.play({ seek: seekS });
      }
      return this.bgm.play();
    } catch {
      return false;
    }
  }

  startCountdown(countdownS = COUNTDOWN_S) {
    const { width } = this.scale;
    this.isCountingDown = true;
    this.countdownEndsAt = this.time.now + countdownS * 1000;

    // En el fallback sin música:
    // - normal: t=0 empezará cuando acabe el conteo
    // - secreto: mantenemos el reloj absoluto (audioStart)
    if (this.variant !== 'secret') {
      this.startedAt = this.countdownEndsAt;
    }

    // Nivel secreto: panel de fondo para que se lea siempre.
    if (this.variant === 'secret') {
      this.countdownPanel?.destroy();
      const panel = this.add.graphics();
      panel.fillStyle(0xffffff, 0.18);
      panel.fillRoundedRect(width / 2 - 170, this.hitLineY - 168, 340, 96, 18);
      panel.lineStyle(2, 0xffffff, 0.18);
      panel.strokeRoundedRect(width / 2 - 170, this.hitLineY - 168, 340, 96, 18);
      panel.setDepth(999);
      this.countdownPanel = panel;
    }

    this.countdownText = this.add
      .text(width / 2, this.hitLineY - 140, `${this.countdownPrefix} ${Math.ceil(countdownS)}`, {
        fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, Arial',
        fontSize: '42px',
        color: '#111',
        fontStyle: '900',
      })
      .setOrigin(0.5)
      .setAlpha(0.95)
      .setDepth(1000);

    // Nivel secreto: deja claro que la música ya suena y cuánto falta.
    if (this.variant === 'secret') {
      const waitS = Math.ceil(countdownS);
      this.countdownHintText = this.add
        .text(width / 2, this.hitLineY - 98, `Música sonando… empieza en ${this.formatMMSS(waitS)}`, {
          fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, Arial',
          fontSize: '16px',
          color: '#111',
          align: 'center',
        })
        .setOrigin(0.5)
        .setAlpha(0.9)
        .setDepth(1000);
    }
  }

  startGameplayNow() {
    this.isCountingDown = false;

    if (this.countdownText) {
      this.tweens.add({
        targets: this.countdownText,
        alpha: 0,
        y: this.countdownText.y - 30,
        duration: 220,
        ease: 'Quad.easeOut',
        onComplete: () => {
          this.countdownText?.destroy();
          this.countdownText = null;
        },
      });
    }

    if (this.countdownHintText) {
      this.tweens.add({
        targets: this.countdownHintText,
        alpha: 0,
        y: this.countdownHintText.y - 18,
        duration: 180,
        ease: 'Quad.easeOut',
        onComplete: () => {
          this.countdownHintText?.destroy();
          this.countdownHintText = null;
        },
      });
    }

    if (this.countdownPanel) {
      this.tweens.add({
        targets: this.countdownPanel,
        alpha: 0,
        duration: 160,
        ease: 'Quad.easeOut',
        onComplete: () => {
          this.countdownPanel?.destroy();
          this.countdownPanel = null;
        },
      });
    }

    // Para fallback sin música
    if (this.variant !== 'secret') {
      this.startedAt = this.time.now;
    }

    // Arrancar BGM justo al comenzar el nivel (solo normal)
    if (this.variant !== 'secret') {
      this.tryStartBgm();
    }

    // Si sigue bloqueado, arranca con el primer toque dentro del juego
    if (this.bgm && this.sound?.locked) {
      this.input.once('pointerdown', () => {
        if (this.variant === 'secret') this.tryStartBgm(this.easter.audioStartS);
        else this.tryStartBgm();
      });
    }

    this.cameras.main.flash(120, 255, 255, 255);
  }

  makeNoteTexture() {
    // Creamos una textura simple de “ficha” circular.
    const g = this.make.graphics({ x: 0, y: 0, add: false });
    g.fillStyle(0xffffff, 1);
    g.fillCircle(24, 24, 24);
    g.fillStyle(0xb0172a, 1);
    g.fillCircle(24, 24, 18);
    g.generateTexture('note', 48, 48);
    g.destroy();
  }

  makeAzulejoTexture() {
    if (this.textures.exists('azulejo')) return;
    const size = 64;
    const canvasTexture = this.textures.createCanvas('azulejo', size, size);
    const ctx = canvasTexture.getContext();

    // Fondo transparente
    ctx.clearRect(0, 0, size, size);

    // Patrón simple tipo "rombos" usando solo blancos con alpha
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#ffffff';

    function diamond(cx, cy, r) {
      ctx.beginPath();
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx + r, cy);
      ctx.lineTo(cx, cy + r);
      ctx.lineTo(cx - r, cy);
      ctx.closePath();
      ctx.fill();
    }

    diamond(16, 16, 8);
    diamond(48, 16, 8);
    diamond(16, 48, 8);
    diamond(48, 48, 8);
    diamond(32, 32, 10);

    // Líneas finas
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, 32);
    ctx.lineTo(64, 32);
    ctx.moveTo(32, 0);
    ctx.lineTo(32, 64);
    ctx.stroke();

    canvasTexture.refresh();
  }

  drawFeriaFrame(lanesArea) {
    const g = this.add.graphics();
    // Panel principal
    g.fillStyle(0xffffff, 0.10);
    g.fillRoundedRect(lanesArea.x - 8, lanesArea.y - 18, lanesArea.w + 16, lanesArea.h + 36, 26);
    g.lineStyle(3, 0xffffff, 0.18);
    g.strokeRoundedRect(lanesArea.x - 8, lanesArea.y - 18, lanesArea.w + 16, lanesArea.h + 36, 26);

    // Banda superior tipo toldo (muy sutil)
    g.fillStyle(0xb0172a, 0.10);
    const stripeY = lanesArea.y - 18;
    const stripeH = 28;
    const stripeW = 18;
    for (let x = lanesArea.x - 8; x < lanesArea.x + lanesArea.w + 8; x += stripeW * 2) {
      g.fillRect(x, stripeY, stripeW, stripeH);
    }
  }

  drawFarolillos({ x, y, w }) {
    const g = this.add.graphics();
    const count = 9;
    const step = w / (count - 1);

    // Cable
    g.lineStyle(3, 0x111111, 0.18);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + w, y);
    g.strokePath();

    for (let i = 0; i < count; i++) {
      const cx = x + i * step;
      const cy = y + (i % 2 === 0 ? 10 : 14);
      // Luz cálida blanca / albero alternando
      const alpha = 0.42;
      g.fillStyle(0xffffff, alpha);
      g.fillCircle(cx, cy, 7);
      g.fillStyle(0xd8b55f, 0.32);
      g.fillCircle(cx, cy, 10);
    }
  }

  laneXCenter(laneId) {
    const { width } = this.scale;
    const lanesAreaX = 24;
    const lanesAreaW = width - 48;
    const laneW = lanesAreaW / LANES.length;

    const index = LANES.findIndex((l) => l.id === laneId);
    return lanesAreaX + index * laneW + laneW / 2;
  }

  update() {
    if (this.isCountingDown) {
      const remainingMs = this.countdownEndsAt - this.time.now;
      const remainingS = Math.max(0, Math.ceil(remainingMs / 1000));
      if (this.countdownText) {
        this.countdownText.setText(
          remainingS > 0 ? `${this.countdownPrefix} ${remainingS}` : this.variant === 'secret' ? '¡Ahora!' : '¡Ya!',
        );
      }
      if (this.countdownHintText) {
        this.countdownHintText.setText(
          remainingS > 0 ? `Música sonando… empieza en ${this.formatMMSS(remainingS)}` : '¡Vamo allá!',
        );
      }
      if (remainingMs <= 0) {
        this.startGameplayNow();
      }
      return;
    }

    // Tiempo de canción (ms desde inicio)
    this.songTimeMs = this.getSongTimeMs();

    // Nivel secreto: termina exacto al 1:40
    if (this.variant === 'secret' && this.songTimeMs >= this.easter.endS * 1000) {
      this.endLevel();
      return;
    }

    // Spawn de notas: cuando falte “lead” para llegar a la línea.
    // leadTime = distancia / velocidad.
    const leadTimeMs = ((this.hitLineY - this.spawnY) / NOTE_SPEED_PX_S) * 1000;

    while (
      this.spawnIndex < this.chart.length &&
      this.chart[this.spawnIndex].t <= this.songTimeMs + leadTimeMs
    ) {
      const note = this.chart[this.spawnIndex];
      this.spawnNote(note);
      this.spawnIndex++;
    }

    // Mover notas
    const dt = this.game.loop.delta / 1000;
    for (const s of this.noteSprites) {
      if (!s.active) continue;
      s.y += NOTE_SPEED_PX_S * dt;

      // Si se pasó de la ventana de acierto, cuenta como fallo.
      // Nota: en algunos móviles el reloj del audio (`seek`) puede ir a tirones;
      // por eso añadimos un criterio visual sencillo: si la nota ya pasó claramente
      // la línea de golpe y no se pulsó, es fallo.
      const passedByTime = this.songTimeMs - s.tMs > HIT_WINDOWS_MS.late;
      const passedByVisual = s.y > this.hitLineY + 44;
      if (!s.judged && (passedByTime || passedByVisual)) {
        s.judged = true;
        s.setAlpha(0.25);
        this.stats.miss++;
        this.flashLane(s.laneId);
        this.showFeedback('Fallo', s.laneId, 0.5);
      }

      // Limpieza visual
      if (s.y > this.scale.height + 80) {
        s.destroy();
        s.active = false;
      }
    }

    // Decaimiento flashes
    for (const [laneId, rect] of this.laneFlash.entries()) {
      if (rect.fillAlpha > 0) {
        rect.fillAlpha = Math.max(0, rect.fillAlpha - 0.06);
      }
    }

    // Remate final: efecto especial cerca del final
    const finaleAtMs =
      this.variant === 'secret' ? this.easter.endS * 1000 - 2500 : LEVEL_DURATION_S * 1000 - 2500;

    if (!this.didFinale && this.songTimeMs > finaleAtMs) {
      this.didFinale = true;
      this.finaleEffect();
    }
  }

  spawnNote(note) {
    const x = this.laneXCenter(note.lane);
    const y = this.spawnY;

    const sprite = this.add.image(x, y, 'note');
    sprite.setScale(0.9);
    sprite.setAlpha(0.95);
    sprite.setDepth(20);

    const icon = this.add
      .text(x, y, LANES.find((l) => l.id === note.lane)?.icon ?? '•', {
        fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, Arial',
        fontSize: '18px',
      })
      .setOrigin(0.5);
    icon.setDepth(21);

    // Unimos visualmente icono y sprite
    sprite.icon = icon;

    // Metadata
    sprite.tMs = note.t;
    sprite.laneId = note.lane;
    sprite.judged = false;

    // Seguir icono
    sprite.preUpdate = () => {
      if (sprite.icon) {
        sprite.icon.x = sprite.x;
        sprite.icon.y = sprite.y;
        sprite.icon.alpha = sprite.alpha;
      }
    };

    this.noteSprites.push(sprite);
  }

  handleAction(action) {
    // Acción inválida -> ignorar
    if (!LANES.some((l) => l.id === action)) return;

    // Anti “doble tap” demasiado rápido por carril
    const last = this.lastHitByLane.get(action) ?? -Infinity;
    if (this.songTimeMs - last < MIN_LANE_GAP_MS) return;
    this.lastHitByLane.set(action, this.songTimeMs);

    // Buscar la nota más cercana en ese carril, no juzgada.
    let best = null;
    let bestAbs = Infinity;

    for (const s of this.noteSprites) {
      if (!s.active || s.judged) continue;
      if (s.laneId !== action) continue;

      const diff = this.songTimeMs - s.tMs; // + si tarde
      const abs = Math.abs(diff);
      if (abs < bestAbs) {
        bestAbs = abs;
        best = { sprite: s, diff };
      }
    }

    if (!best) {
      // Sin nota en ese carril: pequeño feedback sin penalizar extra.
      this.showFeedback('Fallo', action, 0.35);
      this.perfectStreak = 0;
      this.olePlayedThisStreak = false;
      return;
    }

    // Juzgar con ventana permisiva
    const abs = Math.abs(best.diff);

    if (abs <= HIT_WINDOWS_MS.perfect) {
      this.applyHit(best.sprite, 'Perfect', action);
      this.stats.perfect++;
      this.perfectStreak++;
      this.maybePlayStreakOle();
    } else if (abs <= HIT_WINDOWS_MS.good) {
      this.applyHit(best.sprite, 'Bien', action);
      this.stats.good++;
      this.perfectStreak = 0;
      this.olePlayedThisStreak = false;
    } else if (abs <= HIT_WINDOWS_MS.late) {
      // “Tarde” si diff > 0, “Pronto” no existe en spec; mantenemos “Tarde”
      this.applyHit(best.sprite, 'Tarde', action);
      this.stats.late++;
      this.perfectStreak = 0;
      this.olePlayedThisStreak = false;
    } else {
      // Fuera de ventana
      this.showFeedback('Fallo', action, 0.5);
      this.stats.miss++;
      this.perfectStreak = 0;
      this.olePlayedThisStreak = false;
    }

    // Sonidos
    if (action === 'clap') playClap(0.38);
    // El olé aleatorio ya no es necesario: ahora se dispara por racha de Perfect.
  }

  maybePlayStreakOle() {
    if (this.olePlayedThisStreak) return;
    if (this.perfectStreak < PERFECT_STREAK_FOR_OLE) return;

    this.olePlayedThisStreak = true;
    this.playOleSfx();
    this.showBigOle();
  }

  playOleSfx() {
    // Si hay un audio de olé configurado y precargado, úsalo.
    if (OLE_URL && this.cache.audio && this.cache.audio.exists('ole')) {
      try {
        this.sound.play('ole', { volume: OLE_VOLUME });
        return;
      } catch {
        // fallback abajo
      }
    }
    // Fallback sintetizado
    playOle(0.18);
  }

  applyHit(sprite, label, laneId) {
    sprite.judged = true;

    // Efecto: “pop” y desvanecer
    this.tweens.add({
      targets: [sprite, sprite.icon].filter(Boolean),
      scale: { from: 0.95, to: 1.2 },
      alpha: { from: 1, to: 0 },
      duration: 140,
      ease: 'Quad.easeOut',
      onComplete: () => {
        if (sprite.icon) sprite.icon.destroy();
        sprite.destroy();
        sprite.active = false;
      },
    });

    this.flashLane(laneId);
    this.showFeedback(label, laneId, 1);
  }

  flashLane(laneId) {
    const rect = this.laneFlash.get(laneId);
    if (!rect) return;
    rect.fillAlpha = 0.22;

    const target = this.hitTargets.get(laneId);
    if (target?.outer) {
      target.outer.setAlpha(1);
      this.tweens.add({
        targets: [target.outer, target.inner].filter(Boolean),
        scale: { from: 1, to: 1.18 },
        alpha: { from: 0.95, to: 0.25 },
        duration: 180,
        ease: 'Quad.easeOut',
        onComplete: () => {
          try {
            target.outer.setScale(1);
            target.outer.setAlpha(1);
            if (target.inner) {
              target.inner.setScale(1);
              target.inner.setAlpha(1);
            }
          } catch {
            // ignore
          }
        },
      });
    }
  }

  showFeedback(text, laneId, strength = 1) {
    if (!this.feedbackText) return;

    const colors = {
      Perfect: '#111',
      Bien: '#111',
      Tarde: '#111',
      Fallo: '#111',
    };

    this.feedbackText.setText(text);
    this.feedbackText.setAlpha(1);

    // Pequeña animación “flotante”
    this.feedbackText.y = this.hitLineY - 70;
    this.feedbackText.setScale(0.95);

    this.tweens.killTweensOf(this.feedbackText);
    this.tweens.add({
      targets: this.feedbackText,
      y: this.hitLineY - 110,
      scale: 1.05,
      alpha: 0,
      duration: 520,
      ease: 'Quad.easeOut',
    });
  }

  showBigOle() {
    const { width } = this.scale;
    const t = this.add
      .text(width / 2, this.hitLineY - 160, '¡Olé!', {
        fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, Arial',
        fontSize: '54px',
        color: '#111',
        fontStyle: '900',
      })
      .setOrigin(0.5)
      .setAlpha(0);

    this.tweens.add({
      targets: t,
      alpha: { from: 0, to: 1 },
      scale: { from: 0.9, to: 1.1 },
      duration: 120,
      yoyo: true,
      hold: 120,
      onComplete: () => t.destroy(),
    });
  }

  finaleEffect() {
    // Efecto especial sencillo: flash + shake + texto
    this.cameras.main.flash(220, 255, 255, 255);
    this.cameras.main.shake(250, 0.008);

    const { width } = this.scale;
    const t = this.add
      .text(width / 2, 140, 'Remate final', {
        fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, Arial',
        fontSize: '26px',
        color: '#111',
        fontStyle: '800',
      })
      .setOrigin(0.5)
      .setAlpha(0);

    this.tweens.add({
      targets: t,
      alpha: { from: 0, to: 1 },
      y: { from: 150, to: 135 },
      duration: 240,
      yoyo: true,
      hold: 260,
      onComplete: () => t.destroy(),
    });
  }

  cleanupRemainingAsMiss() {
    for (const s of this.noteSprites) {
      if (!s.active || s.judged) continue;
      s.judged = true;
      this.stats.miss++;
      s.setAlpha(0.25);
    }

    this.perfectStreak = 0;
    this.olePlayedThisStreak = false;
  }

  endLevel() {
    // Asegura consistencia: cualquier nota pendiente cuenta como fallo antes de cerrar.
    this.cleanupRemainingAsMiss();

    if (this.variant === 'secret') {
      const total = this.stats.total || 0;
      // “100%” aquí significa sin fallos (puede haber Bien/Tarde).
      const won = total > 0 && (this.stats.miss ?? 0) === 0;

      let prize = null;
      let alreadyClaimed = false;

      if (won) {
        try {
          const raw = window.localStorage.getItem(PRIZE_CLAIM_STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw);
            const existing = getPrizeById(parsed?.prizeId);
            if (existing) {
              prize = existing;
              alreadyClaimed = true;
            }
          }
        } catch {
          // ignore
        }

        if (!prize) {
          const pick = PRIZES[Math.floor(Math.random() * PRIZES.length)] ?? null;
          if (pick) {
            prize = pick;
            const claim = {
              claimedAt: Date.now(),
              playerName: this.playerName ?? null,
              prizeId: prize.id,
            };

            try {
              window.localStorage.setItem(PRIZE_CLAIM_STORAGE_KEY, JSON.stringify(claim));
            } catch {
              // ignore
            }

            // Best-effort: notifica por endpoint si está configurado.
            notifyPrizeWin({
              type: 'feria2026_prize',
              playerName: this.playerName ?? null,
              prizeId: prize.id,
              prizeName: prize.name,
              claimedAt: claim.claimedAt,
            });
          }
        }
      }

      this.scene.start('Result', {
        summary: this.stats,
        playerName: this.playerName,
        easterEgg: {
          played: true,
          won,
          prizeName: prize?.name ?? EASTER_PRIZE_NAME,
          prizeId: prize?.id ?? null,
          prizeImageUrl: prize?.imageUrl ?? null,
          alreadyClaimed,
        },
      });
      return;
    }

    // Transición a resultado
    this.scene.start('Result', { summary: this.stats, playerName: this.playerName });
  }
}
