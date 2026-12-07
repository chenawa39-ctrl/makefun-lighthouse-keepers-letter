import { LINES } from './config.js';
import { tomasLine } from './world.js';

export function createState(now = Date.now()) {
  return {
    startedAt: now, seconds: 0, line: LINES.opening,
    signalSeen: false, met: false, asked: false, lamp: 'dry',
    inventory: { key: false, oil: false }, selected: null,
    chestOpen: false, ended: false, hint: false,
  };
}

function say(state, line, sound = 'click') {
  state.line = line;
  return sound;
}

function useItem(state, target) {
  const item = state.selected;
  state.selected = null;
  if (item === 'oil') {
    if (target !== 'lamp') return say(state, LINES.oilWrong);
    if (state.lamp !== 'dry') return say(state, LINES.oilExtra);
    state.lamp = 'filled';
    return say(state, LINES.filled);
  }

  if (target !== 'chest') return say(state, LINES.keyWrong);
  if (state.chestOpen) return say(state, LINES.keyAlready);
  if (!state.signalSeen) return say(state, LINES.wheels);
  state.chestOpen = true;
  return say(state, LINES.unlocked, 'chime');
}

export function activate(state, target, now = Date.now()) {
  if (state.ended) return;
  if (state.selected) return useItem(state, target);
  switch (target) {
    case 'telescope': {
      const line = state.signalSeen ? LINES.signalAgain : LINES.signal;
      state.signalSeen = true;
      return say(state, line, 'chime');
    }
    case 'tomas': {
      const line = tomasLine(state);
      state.met = true;
      state.asked ||= line === LINES.request;
      return say(state, line);
    }
    case 'drawer':
      if (state.inventory.oil) return say(state, LINES.drawerEmpty);
      state.inventory.oil = true;
      return say(state, LINES.drawer, 'chime');
    case 'lamp':
      if (state.lamp === 'dry') return say(state, LINES.dry);
      if (state.lamp === 'lit') return say(state, LINES.lampAgain);
      state.lamp = 'lit';
      state.inventory.key = true;
      return say(state, LINES.lit, 'whoosh');
    case 'chest':
      if (!state.chestOpen) return say(state, state.inventory.key ? LINES.wheels : LINES.chest);
      state.ended = true;
      state.seconds = Math.max(0, Math.floor((now - state.startedAt) / 1000));
      return say(state, LINES.letter, 'chime');
    default:
      return;
  }
}

export function selectItem(state, item) {
  if (state.ended || !state.inventory[item]) return;
  state.selected = state.selected === item ? null : item;
}
