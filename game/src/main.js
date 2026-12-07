import { ITEMS } from './config.js';
import { createAudio } from './audio.js';
import { bindInput } from './input.js';
import { createRenderer } from './render.js';
import { shotState } from './shots.js';
import { activate, createState, selectItem } from './state.js';

export function startGame() {
  const find = selector => document.querySelector(selector);
  let shot = shotState(location.search);
  let state = shot?.state ?? createState();
  let started = !shot;
  let clock = performance.now();
  let animation = 0;
  const scene = find('.scene');
  const speaker = find('#speaker');
  const line = find('#line');
  const ending = find('#ending');
  const playAgain = find('#again');
  const hint = find('#hint');
  const hintToggle = find('#hint-toggle');
  const mute = find('#mute');
  const slots = { key: find('#slot-key'), oil: find('#slot-oil') };
  const audio = createAudio();
  const icons = Object.fromEntries(Object.entries(slots).map(([id, button]) => [id, button.querySelector('.item-art')]));
  const render = createRenderer(find('#room'), icons);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const input = bindInput(scene, find('#target-label'), () => state, target => {
    begin();
    audio.play(activate(state, target));
    sync();
    if (state.ended) playAgain.focus({ preventScroll: true });
  }, toggleHint);

  function begin() {
    audio.unlock();
    if (started) return;
    if (shot && !state.ended) state.startedAt = Date.now();
    shot = null;
    started = true;
    clock = performance.now();
    if (!animation) animation = requestAnimationFrame(tick);
  }

  function toggleHint() {
    begin();
    state.hint = !state.hint;
    audio.play('click');
    sync();
  }

  function sync() {
    const [who, words] = state.line;
    if (speaker.textContent !== who) speaker.textContent = who;
    if (line.textContent !== words) line.textContent = words;
    find('.dialogue').classList.toggle('spirit', who === 'Old Tomas');
    ending.hidden = !state.ended;
    if (state.ended) {
      const minutes = Math.floor(state.seconds / 60);
      const seconds = String(state.seconds % 60).padStart(2, '0');
      find('#elapsed').textContent = `Play time ${minutes}:${seconds}`;
    }
    hint.hidden = !state.hint;
    hintToggle.setAttribute('aria-expanded', String(state.hint));
    for (const [id, button] of Object.entries(slots)) {
      const held = state.inventory[id];
      button.disabled = !held || state.ended;
      button.classList.toggle('held', held);
      button.querySelector('.item-name').textContent = held ? ITEMS[id].name : 'Empty slot';
      button.setAttribute('aria-pressed', String(state.selected === id));
      button.title = held ? ITEMS[id].hint : '';
    }
    scene.classList.toggle('using-item', Boolean(state.selected));
    find('#inventory-status').textContent = state.selected ? `Using ${ITEMS[state.selected].name}` : 'Inventory';
    input.sync();
  }

  function tick(now) {
    const time = reducedMotion.matches ? 2.35 : (now - clock) / 1000;
    render(state, time, input.active());
    animation = requestAnimationFrame(tick);
  }

  for (const [id, button] of Object.entries(slots)) {
    button.addEventListener('click', () => {
      begin();
      selectItem(state, id);
      audio.play('click');
      sync();
    });
  }
  hintToggle.addEventListener('click', toggleHint);
  mute.addEventListener('click', () => {
    const muted = audio.toggleMute();
    begin();
    mute.setAttribute('aria-pressed', String(muted));
    mute.querySelector('.sound-state').textContent = muted ? 'Off' : 'On';
  });
  playAgain.addEventListener('click', () => {
    begin();
    state = createState();
    clock = performance.now();
    sync();
    input.focusFirst();
  });
  window.addEventListener('pointerdown', event => {
    if (!event.target.closest('#mute')) audio.unlock();
  }, { passive: true });
  window.addEventListener('keydown', event => {
    if (!event.target.closest?.('#mute')) audio.unlock();
    if (event.key === 'Escape' && state.selected) {
      state.selected = null;
      sync();
    }
  });

  sync();
  if (shot) render(state, shot.time, null);
  else tick(clock);
}
