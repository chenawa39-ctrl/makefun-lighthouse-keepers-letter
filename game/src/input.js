import { HEIGHT, WIDTH } from './config.js';
import { HOTSPOTS, hotspotName } from './world.js';

export function bindInput(scene, label, getState, onActivate, onHint) {
  const layer = scene.querySelector('.hit-layer');
  const controls = new Map();
  let hovered = null;
  let focused = null;

  function showLabel() {
    const id = hovered ?? focused;
    label.hidden = !id;
    if (!id) return;
    const spot = HOTSPOTS.find(entry => entry.id === id);
    label.textContent = hotspotName(spot, getState());
    label.style.left = `${spot.mark[0] / WIDTH * 100}%`;
    label.style.top = `${(spot.mark[1] - 17) / HEIGHT * 100}%`;
  }

  for (const spot of HOTSPOTS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'hotspot';
    button.style.left = `${spot.x / WIDTH * 100}%`;
    button.style.width = `${spot.w / WIDTH * 100}%`;
    button.addEventListener('pointerenter', () => { hovered = spot.id; showLabel(); });
    button.addEventListener('pointerleave', () => { hovered = null; showLabel(); });
    button.addEventListener('focus', () => { focused = spot.id; showLabel(); });
    button.addEventListener('blur', () => { focused = null; showLabel(); });
    button.addEventListener('click', () => onActivate(spot.id));
    layer.append(button);
    controls.set(spot.id, button);
  }

  window.addEventListener('keydown', event => {
    if (event.key.toLowerCase() !== 'i' || event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
    event.preventDefault();
    onHint();
  });

  function sync() {
    const state = getState();
    for (const spot of HOTSPOTS) {
      const button = controls.get(spot.id);
      const extra = spot.id === 'chest' && state.chestOpen ? 38 : 0;
      button.style.top = `${(spot.y - extra) / HEIGHT * 100}%`;
      button.style.height = `${(spot.h + extra) / HEIGHT * 100}%`;
      button.disabled = state.ended;
      button.setAttribute('aria-label', hotspotName(spot, state));
    }
    if (state.ended) { hovered = null; focused = null; }
    showLabel();
  }

  return {
    sync,
    active: () => hovered ?? focused,
    focusFirst: () => controls.get(HOTSPOTS[0].id).focus({ preventScroll: true }),
  };
}
