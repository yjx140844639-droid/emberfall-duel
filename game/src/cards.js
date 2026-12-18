// Card pool for Emberfall Duel: four elemental suits, told apart by colour and shape.
export const SUITS = {
  ember: { name: 'Ember', glyph: '▲', colour: '#ff5a36', dark: '#7a1d0c' },
  tide: { name: 'Tide', glyph: '●', colour: '#2ea8ff', dark: '#0b3d66' },
  thorn: { name: 'Thorn', glyph: '◆', colour: '#43d17c', dark: '#0e4d2a' },
  storm: { name: 'Storm', glyph: '★', colour: '#ffc93c', dark: '#6b4a00' },
};

// Ember beats Thorn, Thorn beats Tide, Tide beats Ember, Storm beats all for +1.
export const BEATS = { ember: 'thorn', thorn: 'tide', tide: 'ember', storm: null };

export const CARD_POOL = [
  { id: 'cinder-imp', name: 'Cinder Imp', suit: 'ember', cost: 1, kind: 'creature', atk: 2, hp: 1, text: 'Rush. Strikes the turn it lands.', rush: true },
  { id: 'magma-brute', name: 'Magma Brute', suit: 'ember', cost: 4, kind: 'creature', atk: 5, hp: 4, text: 'A walking furnace with opinions.' },
  { id: 'ash-phoenix', name: 'Ash Phoenix', suit: 'ember', cost: 5, kind: 'creature', atk: 4, hp: 5, text: 'Rush. Born again in every screenshot.', rush: true },
  { id: 'ember-bolt', name: 'Ember Bolt', suit: 'ember', cost: 2, kind: 'spell', text: 'Deal 3 damage to any creature or hero.', spell: { type: 'damage', amount: 3 } },
  { id: 'tide-sprite', name: 'Tide Sprite', suit: 'tide', cost: 1, kind: 'creature', atk: 1, hp: 3, text: 'Small, wet, extremely persistent.' },
  { id: 'reef-guardian', name: 'Reef Guardian', suit: 'tide', cost: 3, kind: 'creature', atk: 2, hp: 6, text: 'Guard. Enemies must attack this first.', guard: true },
  { id: 'abyss-whale', name: 'Abyss Whale', suit: 'tide', cost: 5, kind: 'creature', atk: 6, hp: 7, text: 'The tide, but with teeth.' },
  { id: 'healing-rain', name: 'Healing Rain', suit: 'tide', cost: 2, kind: 'spell', text: 'Restore 6 life to your hero. Draw a card.', spell: { type: 'heal', amount: 6, draw: 1 } },
  { id: 'thorn-cub', name: 'Thorn Cub', suit: 'thorn', cost: 2, kind: 'creature', atk: 3, hp: 2, text: 'Cute. Do not pet.' },
  { id: 'briar-knight', name: 'Briar Knight', suit: 'thorn', cost: 3, kind: 'creature', atk: 3, hp: 5, text: 'Guard. Armour made of hedges.', guard: true },
  { id: 'elder-treant', name: 'Elder Treant', suit: 'thorn', cost: 5, kind: 'creature', atk: 5, hp: 8, text: 'Older than the arena. Angrier, too.' },
  { id: 'wild-growth', name: 'Wild Growth', suit: 'thorn', cost: 2, kind: 'spell', text: 'Give a friendly creature +2/+2.', spell: { type: 'buff', atk: 2, hp: 2 } },
  { id: 'spark-fox', name: 'Spark Fox', suit: 'storm', cost: 2, kind: 'creature', atk: 3, hp: 2, text: 'Rush. Gone before the thunder.', rush: true },
  { id: 'tempest-djinn', name: 'Tempest Djinn', suit: 'storm', cost: 4, kind: 'creature', atk: 4, hp: 4, text: 'Deals +1 damage to every suit.', stormBonus: true },
  { id: 'sky-serpent', name: 'Sky Serpent', suit: 'storm', cost: 5, kind: 'creature', atk: 7, hp: 5, text: 'Rush. The sky files a complaint.', rush: true },
  { id: 'chain-lightning', name: 'Chain Lightning', suit: 'storm', cost: 3, kind: 'spell', text: 'Deal 2 damage to ALL enemy creatures.', spell: { type: 'aoe', amount: 2 } },
];

export function buildDeck(rng) {
  const deck = [];
  for (const def of CARD_POOL) { deck.push(def); deck.push(def); }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck.slice(0, 26);
}
