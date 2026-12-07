export const WIDTH = 1200;
export const HEIGHT = 648;
export const SIGNAL = 'N–E–L';
// N (-.), E (.), L (.-..) in Morse units, with six units of dark between repeats.
export const SIGNAL_PATTERN = [[0, 3], [4, 5], [8, 9], [12, 13], [14, 17], [18, 19], [20, 21]];

export const ITEMS = {
  key: { name: 'Brass Key', hint: 'A key with a salt-stained bow.' },
  oil: { name: 'Oil Flask', hint: 'A stoppered flask from the desk.' },
};

export const LINES = {
  opening: ['Mara', 'I came for the keeper’s unsent letter. If the tower is abandoned, who swept the stairs?'],
  signal: ['Mara', `One ship still out in this. Her signal is ${SIGNAL}. I’d better remember it.`],
  signalAgain: ['Mara', `There it is again through the rain. ${SIGNAL}.`],
  stranger: ['Old Tomas', 'I used to know every ship by her lights. Is there anyone out there tonight?'],
  request: ['Old Tomas', 'The Nell. I wrote to her captain the night the lamp went out. Would you light it for me? There’s oil in the drawer.'],
  oilWaiting: ['Old Tomas', 'The bottom drawer sticks in wet weather. Give it a good pull.'],
  filledWaiting: ['Old Tomas', 'The wick should still be good. My hands can’t strike a match anymore.'],
  remembered: ['Old Tomas', 'I left the key in the lamp base. I always thought I’d be back before dark.'],
  drawer: ['Mara', 'A half-full flask. There’s a pencilled note on it. “Trim the wick before dawn.”'],
  drawerEmpty: ['Mara', 'Just a ring in the dust where the flask used to sit.'],
  dry: ['Mara', 'The wick is bone dry. It needs oil before I strike a match.'],
  filled: ['Mara', 'The wick is drinking it up. Now to strike a match.'],
  lit: ['Mara', `The brass shade is casting letters on the wall. ${SIGNAL} — the same as the ship! There’s a key in the base.`],
  lampAgain: ['Mara', `The letters still hold on the wall. ${SIGNAL}.`],
  chest: ['Mara', 'Three letter wheels and a keyhole. I need both to open it.'],
  wheels: ['Mara', 'The key fits. The letter wheels have to line up before it will turn.'],
  unlocked: ['Mara', `I set the wheels to ${SIGNAL} and turn the key. There’s one dry envelope inside.`],
  letter: ['Old Tomas', 'You read it towards the window. Look, Mara. She’s answering.'],
  oilExtra: ['Mara', 'There’s enough oil in the lamp to last the night.'],
  oilWrong: ['Mara', 'I’d better save what’s left of the oil for a wick.'],
  keyWrong: ['Mara', 'This key’s cut for the chest.'],
  keyAlready: ['Mara', 'The chest is open. The envelope is still inside.'],
};
