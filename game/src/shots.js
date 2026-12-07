import { activate, createState, selectItem } from './state.js';

export function shotState(search) {
  const shot = new URLSearchParams(search).get('shot');
  if (!['start', 'play', 'end'].includes(shot)) return null;
  const state = createState(0);
  if (shot !== 'start') {
    activate(state, 'telescope');
    activate(state, 'tomas');
    activate(state, 'drawer');
    selectItem(state, 'oil');
    activate(state, 'lamp');
    activate(state, 'lamp');
  }
  if (shot === 'end') {
    selectItem(state, 'key');
    activate(state, 'chest');
    activate(state, 'chest', 84000);
  }
  return { state, time: 2.35 };
}
