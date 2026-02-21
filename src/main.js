import { StartScene } from './scenes/StartScene.js';
import { GameScene } from './scenes/GameScene.js';
import { ResultScene } from './scenes/ResultScene.js';

const config = {
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#d8b55f',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: 450,
    height: 800,
  },
  scene: [StartScene, GameScene, ResultScene],
};

// Phaser necesita un contenedor con tamaño; CSS ya lo estira al 100%.
const game = new Phaser.Game(config);

// Puente entre HTML (botones táctiles) y Phaser.
// Los eventos se re-emiten al Scene activo.
const controlsEl = document.getElementById('controls');

function emitAction(action) {
  const scene = game.scene.getScenes(true)[0];
  if (scene) {
    scene.events.emit('ui-action', action);
  }
}

function emitActionDown(action) {
  const scene = game.scene.getScenes(true)[0];
  if (scene) {
    scene.events.emit('ui-action-down', action);
  }
}

function emitActionUp(action) {
  const scene = game.scene.getScenes(true)[0];
  if (scene) {
    scene.events.emit('ui-action-up', action);
  }
}

function pressFeedback(button, pressed) {
  if (!button) return;
  button.classList.toggle('is-pressed', pressed);
}

controlsEl.addEventListener('pointerdown', (e) => {
  const button = e.target.closest('button[data-action]');
  if (!button) return;
  const action = button.dataset.action;
  pressFeedback(button, true);
  emitActionDown(action);
  emitAction(action);
});

controlsEl.addEventListener('pointerup', (e) => {
  const button = e.target.closest('button[data-action]');
  if (!button) return;
  const action = button.dataset.action;
  pressFeedback(button, false);
  emitActionUp(action);
});

controlsEl.addEventListener('pointercancel', (e) => {
  const button = e.target.closest('button[data-action]');
  if (!button) return;
  const action = button.dataset.action;
  pressFeedback(button, false);
  emitActionUp(action);
});

// Soporte teclado (PC)
window.addEventListener('keydown', (e) => {
  // Evita scroll en flechas/espacio
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', ' ', 'Spacebar'].includes(e.key)) {
    e.preventDefault();
  }

  let action = null;
  if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') action = 'left';
  if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') action = 'right';
  if (e.key === ' ' || e.code === 'Space') action = 'clap';
  if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'g') action = 'turn';

  if (action) {
    const button = controlsEl.querySelector(`button[data-action="${action}"]`);
    pressFeedback(button, true);
    emitActionDown(action);
    emitAction(action);
  }
});

window.addEventListener('keyup', (e) => {
  let action = null;
  if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') action = 'left';
  if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') action = 'right';
  if (e.key === ' ' || e.code === 'Space') action = 'clap';
  if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'g') action = 'turn';

  if (action) {
    const button = controlsEl.querySelector(`button[data-action="${action}"]`);
    pressFeedback(button, false);
    emitActionUp(action);
  }
});
