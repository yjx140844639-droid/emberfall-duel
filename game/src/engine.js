// Game state and rules for Emberfall Duel. Pure logic, no DOM.
import { CARD_POOL, buildDeck, BEATS } from './cards.js';

let uidCounter = 1;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeSide(name, hero, rng) {
  return {
    name, hero, life: 30, maxLife: 30, energy: 0, maxEnergy: 0,
    hand: [], deck: buildDeck(rng), board: [], fatigue: 0,
  };
}

export function newGame(seed = Date.now()) {
  const rng = mulberry32(seed);
  const state = {
    rng, turn: 0, phase: 'title', winner: null,
    player: makeSide('You', 'Warden of the Vale', rng),
    enemy: makeSide('Vex', 'The Ashen Rival', rng),
    selectedHand: -1, selectedBoard: -1, pendingSpell: -1,
    suitsPlayedThisTurn: [], resonanceCount: 0,
    banner: '', log: [], lastFx: null,
  };
  for (let i = 0; i < 4; i++) { drawCard(state, state.player); drawCard(state, state.enemy); }
  return state;
}

export function drawCard(state, side) {
  if (side.deck.length === 0) {
    side.fatigue += 1;
    side.life -= side.fatigue;
    log(state, `${side.name} is out of cards and takes ${side.fatigue} fatigue damage.`);
    checkWinner(state);
    return null;
  }
  const card = side.deck.pop();
  if (side.hand.length < 8) side.hand.push(card);
  return card;
}

export function log(state, text) {
  state.log.unshift(text);
  state.log = state.log.slice(0, 6);
}

export function startPlayerTurn(state) {
  state.turn += 1;
  const p = state.player;
  p.maxEnergy = Math.min(8, p.maxEnergy + 1);
  p.energy = p.maxEnergy;
  p.board.forEach((c) => { c.ready = true; });
  state.suitsPlayedThisTurn = [];
  state.selectedHand = -1; state.selectedBoard = -1; state.pendingSpell = -1;
  if (state.turn > 1) drawCard(state, p);
  state.phase = 'player';
  state.banner = `Turn ${state.turn} — your move`;
}

function summon(side, def) {
  const creature = {
    uid: uidCounter++, def, atk: def.atk, hp: def.hp, maxHp: def.hp,
    ready: !!def.rush, justPlayed: true,
  };
  side.board.push(creature);
  return creature;
}

function applyResonance(state, side, def) {
  if (state.suitsPlayedThisTurn.includes(def.suit)) {
    state.resonanceCount += 1;
    side.board.forEach((c) => { c.atk += 1; });
    state.banner = `RESONANCE! Two ${def.suit} cards — your creatures gain +1 attack`;
    log(state, `Resonance! ${side.name}'s creatures gain +1 attack.`);
    state.lastFx = { type: 'resonance', suit: def.suit };
    return true;
  }
  state.suitsPlayedThisTurn.push(def.suit);
  return false;
}

// Returns {ok, needsTarget} — spells that need a target set state.pendingSpell.
export function playCard(state, side, handIndex) {
  const def = side.hand[handIndex];
  if (!def || def.cost > side.energy) return { ok: false };
  if (def.kind === 'creature' && side.board.length >= 4) return { ok: false };
  if (def.kind === 'spell' && (def.spell.type === 'damage' || def.spell.type === 'buff')) {
    if (side === state.player) { state.pendingSpell = handIndex; return { ok: true, needsTarget: true }; }
  }
  side.energy -= def.cost;
  side.hand.splice(handIndex, 1);
  if (def.kind === 'creature') {
    summon(side, def);
    log(state, `${side.name} played ${def.name} (${def.atk}/${def.hp}).`);
  } else {
    castSpell(state, side, def, null);
  }
  applyResonance(state, side, def);
  checkWinner(state);
  return { ok: true };
}

export function castPendingSpell(state, target) {
  const side = state.player;
  const def = side.hand[state.pendingSpell];
  if (!def) return false;
  side.energy -= def.cost;
  side.hand.splice(state.pendingSpell, 1);
  state.pendingSpell = -1;
  castSpell(state, side, def, target);
  applyResonance(state, side, def);
  checkWinner(state);
  return true;
}

function castSpell(state, side, def, target) {
  const foe = side === state.player ? state.enemy : state.player;
  const s = def.spell;
  if (s.type === 'damage') {
    if (target && target.creature) damageCreature(state, foe, target.creature, s.amount);
    else foe.life -= s.amount;
    log(state, `${side.name} cast ${def.name} for ${s.amount}.`);
    state.lastFx = { type: 'bolt', amount: s.amount };
  } else if (s.type === 'heal') {
    side.life = Math.min(side.maxLife, side.life + s.amount);
    if (s.draw) drawCard(state, side);
    log(state, `${side.name} cast ${def.name} and recovered ${s.amount} life.`);
  } else if (s.type === 'buff') {
    const c = target && target.creature ? target.creature : side.board[0];
    if (c) { c.atk += s.atk; c.hp += s.hp; c.maxHp += s.hp; }
    log(state, `${side.name} cast ${def.name}.`);
  } else if (s.type === 'aoe') {
    [...foe.board].forEach((c) => damageCreature(state, foe, c, s.amount));
    log(state, `${side.name} cast ${def.name} — lightning everywhere!`);
    state.lastFx = { type: 'aoe', amount: s.amount };
  }
}

export function elementalBonus(attackerDef, defenderDef) {
  if (!defenderDef) return 0;
  if (attackerDef.stormBonus) return 1;
  return BEATS[attackerDef.suit] === defenderDef.suit ? 1 : 0;
}

export function damageCreature(state, owner, creature, amount) {
  creature.hp -= amount;
  creature.hurt = true;
  if (creature.hp <= 0) {
    owner.board = owner.board.filter((c) => c.uid !== creature.uid);
    log(state, `${creature.def.name} is destroyed.`);
  }
}

// target: {creature} or {hero:true}
export function attack(state, side, attacker, target) {
  const foe = side === state.player ? state.enemy : state.player;
  if (!attacker.ready) return false;
  const guards = foe.board.filter((c) => c.def.guard);
  if (guards.length && !(target.creature && target.creature.def.guard)) {
    state.banner = 'A Guard creature blocks the way!';
    return false;
  }
  attacker.ready = false;
  attacker.justPlayed = false;
  if (target.hero) {
    foe.life -= attacker.atk;
    state.lastFx = { type: 'face', amount: attacker.atk, by: attacker.def.name };
    log(state, `${attacker.def.name} hits ${foe.name} for ${attacker.atk}.`);
  } else {
    const defender = target.creature;
    const bonus = elementalBonus(attacker.def, defender.def);
    const backBonus = elementalBonus(defender.def, attacker.def);
    log(state, `${attacker.def.name} attacks ${defender.def.name}${bonus ? ' — elemental advantage +1!' : ''}`);
    state.lastFx = { type: 'clash', amount: attacker.atk + bonus, by: attacker.def.name, on: defender.def.name };
    damageCreature(state, foe, defender, attacker.atk + bonus);
    if (side.board.includes(attacker)) damageCreature(state, side, attacker, defender.atk + backBonus);
  }
  checkWinner(state);
  return true;
}

export function checkWinner(state) {
  if (state.winner) return;
  if (state.enemy.life <= 0) { state.winner = 'player'; state.phase = 'over'; }
  else if (state.player.life <= 0) { state.winner = 'enemy'; state.phase = 'over'; }
}

export function endPlayerTurn(state) {
  state.phase = 'enemy';
  state.selectedHand = -1; state.selectedBoard = -1; state.pendingSpell = -1;
  state.banner = 'Vex is thinking…';
}

// Deterministic showcase states for screenshots (?shot=...).
export function showcaseState(kind) {
  const state = newGame(20261218);
  const byId = (id) => CARD_POOL.find((c) => c.id === id);
  const put = (side, id, atk, hp, ready = true) => {
    const def = byId(id);
    const c = summon(side, def);
    if (atk) c.atk = atk;
    if (hp) { c.hp = hp; c.maxHp = Math.max(c.maxHp, hp); }
    c.ready = ready; c.justPlayed = false;
    return c;
  };
  state.phase = 'player';
  state.turn = 6;
  state.player.life = 24; state.enemy.life = 19;
  state.player.energy = 4; state.player.maxEnergy = 6;
  state.player.hand = ['ash-phoenix', 'ember-bolt', 'healing-rain', 'thorn-cub'].map(byId);
  state.enemy.hand = ['magma-brute', 'chain-lightning', 'tide-sprite', 'spark-fox', 'wild-growth'].map(byId);
  put(state.player, 'briar-knight', 4, 5);
  put(state.player, 'spark-fox', 3, 2);
  put(state.player, 'tide-sprite', 1, 3);
  put(state.enemy, 'magma-brute', 5, 3);
  put(state.enemy, 'reef-guardian', 2, 6);
  put(state.enemy, 'thorn-cub', 3, 2);
  state.log = ['Resonance! Your creatures gain +1 attack.', 'Spark Fox attacks Thorn Cub — elemental advantage +1!', 'Vex played Magma Brute (5/4).'];
  if (kind === 'title') { state.phase = 'title'; }
  if (kind === 'battle') { state.banner = 'Turn 6 — your move. Ember beats Thorn!'; }
  if (kind === 'combo') {
    state.banner = 'RESONANCE! Two Ember cards — your creatures gain +1 attack';
    state.lastFx = { type: 'resonance', suit: 'ember' };
    state.enemy.life = 11;
    put(state.player, 'cinder-imp', 3, 1);
  }
  if (kind === 'win') {
    state.phase = 'over'; state.winner = 'player'; state.enemy.life = 0; state.player.life = 17;
  }
  if (kind === 'loss') {
    state.phase = 'over'; state.winner = 'enemy'; state.player.life = 0; state.enemy.life = 9;
  }
  return state;
}
