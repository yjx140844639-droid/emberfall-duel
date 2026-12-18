// Vex, the Ashen Rival: a readable AI opponent. It plays its biggest
// affordable cards, removes threats it can kill, and otherwise goes face.
import { playCard, attack, drawCard, log, elementalBonus } from './engine.js';

export function runEnemyTurn(state, render, done) {
  const foe = state.enemy;
  foe.maxEnergy = Math.min(8, foe.maxEnergy + 1);
  foe.energy = foe.maxEnergy;
  foe.board.forEach((c) => { c.ready = true; });
  state.suitsPlayedThisTurn = [];
  drawCard(state, foe);
  render();

  const steps = [];
  steps.push(() => playAffordableCards(state));
  steps.push(() => castRemoval(state));
  steps.push(() => attackWithBoard(state));

  let i = 0;
  const next = () => {
    if (state.winner || i >= steps.length) { done(); return; }
    steps[i++]();
    render();
    setTimeout(next, 650);
  };
  setTimeout(next, 650);
}

function playAffordableCards(state) {
  const foe = state.enemy;
  let played = true;
  while (played) {
    played = false;
    const options = foe.hand
      .map((def, index) => ({ def, index }))
      .filter(({ def }) => def.cost <= foe.energy && def.kind === 'creature' && foe.board.length < 4)
      .sort((a, b) => b.def.cost - a.def.cost);
    if (options.length) {
      playCard(state, foe, options[0].index);
      state.banner = `Vex plays ${options[0].def.name}!`;
      played = true;
    }
  }
}

function castRemoval(state) {
  const foe = state.enemy;
  const boltIndex = foe.hand.findIndex((d) => d.spell && d.spell.type === 'damage' && d.cost <= foe.energy);
  if (boltIndex === -1) return;
  const threat = [...state.player.board].sort((a, b) => b.atk - a.atk)[0];
  if (threat && threat.hp <= 3 && threat.atk >= 3) {
    const def = foe.hand[boltIndex];
    foe.energy -= def.cost;
    foe.hand.splice(boltIndex, 1);
    threat.hp -= def.spell.amount;
    if (threat.hp <= 0) state.player.board = state.player.board.filter((c) => c.uid !== threat.uid);
    state.banner = `Vex bolts your ${threat.def.name}!`;
    log(state, `Vex cast ${def.name} on ${threat.def.name}.`);
  }
}

function attackWithBoard(state) {
  const foe = state.enemy;
  for (const creature of [...foe.board]) {
    if (state.winner) return;
    if (!creature.ready) continue;
    const guards = state.player.board.filter((c) => c.def.guard);
    if (guards.length) {
      attack(state, foe, creature, { creature: guards[0] });
      state.banner = `${creature.def.name} crashes into your Guard!`;
      continue;
    }
    const killable = state.player.board
      .filter((c) => c.hp <= creature.atk + elementalBonus(creature.def, c.def) && c.atk >= 3)
      .sort((a, b) => b.atk - a.atk)[0];
    if (killable && creature.hp > killable.atk) {
      attack(state, foe, creature, { creature: killable });
      state.banner = `${creature.def.name} trades into ${killable.def.name}!`;
    } else {
      attack(state, foe, creature, { hero: true });
      state.banner = `${creature.def.name} strikes you for ${creature.atk}!`;
    }
  }
}
