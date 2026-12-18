// Emberfall Duel entry point: input wiring and turn flow.
import { newGame, showcaseState, startPlayerTurn, playCard, castPendingSpell, attack, endPlayerTurn } from './engine.js';
import { runEnemyTurn } from './ai.js';
import { renderApp } from './render.js';

const root = document.getElementById('app');
const shot = new URLSearchParams(location.search).get('shot');
let state = shot ? showcaseState(shot) : newGame();

function render() { renderApp(root, state); }

function startDuel() {
  state = newGame();
  startPlayerTurn(state);
  state.banner = 'Turn 1 — play a card, Warden!';
  render();
}

function finishEnemyTurn() {
  if (state.winner) { render(); return; }
  startPlayerTurn(state);
  render();
}

root.addEventListener('click', (event) => {
  const el = event.target.closest('[data-action]');
  if (!el) return;
  const action = el.dataset.action;

  if (action === 'start' || action === 'restart') { startDuel(); return; }
  if (state.phase !== 'player' || shot) return;

  if (action === 'end-turn') {
    endPlayerTurn(state);
    render();
    runEnemyTurn(state, render, finishEnemyTurn);
    return;
  }

  if (action === 'hand-card') {
    const index = Number(el.dataset.index);
    const result = playCard(state, state.player, index);
    if (!result.ok) state.banner = 'Not enough energy — or the board is full (max 4).';
    else if (result.needsTarget) state.banner = 'Choose a target for your spell.';
    render();
    return;
  }

  if (action === 'board-card') {
    const index = Number(el.dataset.index);
    const creature = state.player.board[index];
    if (state.pendingSpell >= 0) {
      castPendingSpell(state, { creature });
    } else if (creature && creature.ready) {
      state.selectedBoard = state.selectedBoard === index ? -1 : index;
      state.banner = `${creature.def.name} ready — pick a target!`;
    } else {
      state.banner = 'That creature cannot attack yet.';
    }
    render();
    return;
  }

  if (action === 'enemy-card') {
    const creature = state.enemy.board[Number(el.dataset.index)];
    if (state.pendingSpell >= 0) castPendingSpell(state, { creature });
    else if (state.selectedBoard >= 0) {
      const attacker = state.player.board[state.selectedBoard];
      if (attacker && attack(state, state.player, attacker, { creature })) state.selectedBoard = -1;
    }
    render();
    return;
  }

  if (action === 'hero' && el.dataset.who === 'enemy') {
    if (state.pendingSpell >= 0) castPendingSpell(state, { hero: true });
    else if (state.selectedBoard >= 0) {
      const attacker = state.player.board[state.selectedBoard];
      if (attacker && attack(state, state.player, attacker, { hero: true })) state.selectedBoard = -1;
    }
    render();
  }
});

document.addEventListener('keydown', (event) => {
  if (state.phase === 'title' && (event.key === 'Enter' || event.key === ' ')) { startDuel(); return; }
  if (state.phase === 'over' && event.key === 'Enter') { startDuel(); return; }
  if (state.phase !== 'player' || shot) return;
  if (event.key === 'Enter') {
    endPlayerTurn(state);
    render();
    runEnemyTurn(state, render, finishEnemyTurn);
  } else if (/^[1-8]$/.test(event.key)) {
    const index = Number(event.key) - 1;
    if (index < state.player.hand.length) {
      const result = playCard(state, state.player, index);
      if (!result.ok) state.banner = 'Not enough energy — or the board is full (max 4).';
      render();
    }
  } else if (event.key === 'Escape') {
    state.selectedBoard = -1;
    state.pendingSpell = -1;
    render();
  }
});

render();
