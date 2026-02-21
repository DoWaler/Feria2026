import { BGM_URL, OLE_URL } from '../settings.js';
import { ensureAudioUnlocked } from '../audio.js';
import { ensurePlayerName } from '../player.js';

export class StartScene extends Phaser.Scene {
  constructor() {
    super('Start');
  }

  preload() {
    // Precarga opcional de música de fondo
    if (BGM_URL) {
      this.load.audio('bgm', BGM_URL);
    }

    // Precarga opcional de SFX de olé
    if (OLE_URL) {
      this.load.audio('ole', OLE_URL);
    }
  }

  create() {
    const { width, height } = this.scale;

    // Por si venimos de otra escena
    document.getElementById('game')?.classList.remove('bg-feria');

    // Fondo feria: albero + bandas rojas + detalles
    const bg = this.add.graphics();
    bg.fillStyle(0xd8b55f, 1);
    bg.fillRect(0, 0, width, height);

    bg.fillStyle(0xb0172a, 1);
    bg.fillRect(0, 0, width, 120);
    bg.fillStyle(0x7f0f1f, 1);
    bg.fillRect(0, height - 160, width, 160);

    // Farolillos sencillos
    const lights = this.add.graphics();
    lights.lineStyle(3, 0x111111, 0.18);
    lights.beginPath();
    lights.moveTo(30, 110);
    lights.lineTo(width - 30, 110);
    lights.strokePath();
    const count = 8;
    const step = (width - 60) / (count - 1);
    for (let i = 0; i < count; i++) {
      const cx = 30 + i * step;
      const cy = 124 + (i % 2 === 0 ? 8 : 12);
      lights.fillStyle(0xffffff, 0.45);
      lights.fillCircle(cx, cy, 7);
      lights.fillStyle(0xd8b55f, 0.28);
      lights.fillCircle(cx, cy, 10);
    }

    this.add
      .text(width / 2, 170, 'Sevillanas de Feria', {
        fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, Arial',
        fontSize: '40px',
        color: '#111',
        fontStyle: '700',
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, 230, 'Invitación Feria de Abril 2026', {
        fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, Arial',
        fontSize: '18px',
        color: '#111',
      })
      .setOrigin(0.5);

    const cardG = this.add.graphics();
    cardG.fillStyle(0xffffff, 0.22);
    cardG.fillRoundedRect(30, 270, width - 60, 200, 22);
    cardG.lineStyle(2, 0xffffff, 0.25);
    cardG.strokeRoundedRect(30, 270, width - 60, 200, 22);

    this.add
      .text(
        width / 2,
        330,
        '4 movimientos · 35 segundos\nPulsa abajo al ritmo',
        {
          fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, Arial',
          fontSize: '18px',
          color: '#111',
          align: 'center',
          lineSpacing: 8,
        },
      )
      .setOrigin(0.5);

    const button = this.add
      .rectangle(width / 2, height - 260, width - 80, 76, 0xb0172a, 1)
      .setStrokeStyle(2, 0xffffff, 0.25)
      .setInteractive({ useHandCursor: true });

    const label = this.add
      .text(width / 2, height - 260, 'Empezar a bailar', {
        fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, Arial',
        fontSize: '24px',
        color: '#fff',
        fontStyle: '700',
      })
      .setOrigin(0.5);

    const hint = this.add
      .text(width / 2, height - 195, 'Móvil: toca botones · PC: ⬅️ ➡️ Espacio ↑', {
        fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, Arial',
        fontSize: '14px',
        color: '#111',
        alpha: 0.85,
      })
      .setOrigin(0.5);

    const start = () => {
      const playerName = ensurePlayerName();
      if (!playerName) return;

      // Intenta desbloquear audio dentro del gesto del usuario (iOS friendly)
      ensureAudioUnlocked().catch(() => {
        // ignore
      });

      // Importante: desbloquear también el audio de Phaser (música de fondo)
      try {
        if (this.sound?.locked) {
          this.sound.unlock();
        }
        // En algunos iOS el contexto puede quedar en 'suspended'
        const ctx = this.sound?.context;
        if (ctx && ctx.state === 'suspended') {
          ctx.resume().catch(() => {
            // ignore
          });
        }
      } catch {
        // ignore
      }

      this.cameras.main.flash(200, 255, 255, 255);
      this.scene.start('Game', { playerName });
    };

    button.on('pointerdown', start);

    // También desde UI bridge
    this.events.on('ui-action', () => start());

    // Evita que el Scene mantenga listeners si se destruye
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off('ui-action');
    });
  }
}
