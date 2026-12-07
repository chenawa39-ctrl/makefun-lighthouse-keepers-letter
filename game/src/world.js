import { LINES } from './config.js';

export const HOTSPOTS = [
  { id: 'telescope', name: 'Brass Telescope', x: 526, y: 294, w: 184, h: 167, mark: [685, 310], outline: [[527,347],[653,292],[706,304],[694,338],[633,362],[639,451],[549,458],[562,383],[530,383]] },
  { id: 'chest', name: 'Locked Sea Chest', x: 590, y: 467, w: 217, h: 124, mark: [789, 483], outline: [[590,506],[608,480],[752,466],[804,493],[802,561],[762,590],[593,574]] },
  { id: 'lamp', name: 'Oil Lamp', x: 924, y: 316, w: 103, h: 124, mark: [1010, 343], outline: [[950,319],[988,317],[996,343],[1024,378],[1006,397],[1007,434],[931,438],[925,418],[943,394],[927,377],[948,343]] },
  { id: 'drawer', name: 'Desk Drawer', x: 847, y: 458, w: 180, h: 39, mark: [1009, 476] },
  { id: 'tomas', name: 'Old Tomas', unseen: 'Pale Figure', x: 753, y: 231, w: 131, h: 191, mark: [862, 273] },
];

export function tomasLine(state) {
  if (!state.signalSeen) return LINES.stranger;
  if (state.lamp === 'lit') return LINES.remembered;
  if (state.lamp === 'filled') return LINES.filledWaiting;
  if (state.asked) return LINES.oilWaiting;
  return LINES.request;
}

export function hotspotName(spot, state) {
  if (spot.id === 'tomas' && !state.met) return spot.unseen;
  if (spot.id === 'chest' && state.chestOpen) return state.ended ? 'Open Sea Chest' : 'Read the Letter';
  return spot.name;
}
