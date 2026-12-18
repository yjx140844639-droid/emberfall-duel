// DOM rendering for Emberfall Duel: title, table, cards, win/loss screens.
import { SUITS } from './cards.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function suitBadge(def) {
  const suit = SUITS[def.suit];
  return `<span class="suit-badge" style="background:${suit.colour}">${suit.glyph}</span>`;
}

export function cardHtml(def, opts = {}) {
  const suit = SUITS[def.suit];
  const stats = def.kind === 'creature'
    ? `<div class="card-stats"><span class="atk">⚔ ${opts.atk ?? def.atk}</span><span class="hp">♥ ${opts.hp ?? def.hp}</span></div>`
    : `<div class="card-stats spell-label">✦ SPELL</div>`;
  return `
  <div class="card ${opts.classes || ''}" data-action="${opts.action || ''}" data-index="${opts.index ?? ''}" data-uid="${opts.uid ?? ''}"
       style="--suit:${suit.colour};--suit-dark:${suit.dark}">
    <div class="card-top"><span class="cost">${def.cost}</span>${suitBadge(def)}<span class="suit-name">${suit.name}</span></div>
    <div class="card-art">${suit.glyph}</div>
    <div class="card-name">${esc(def.name)}</div>
    <div class="card-text">${esc(def.text)}</div>
    ${stats}
    ${opts.badge ? `<div class="card-badge">${opts.badge}</div>` : ''}
  </div>`;
}

function heroHtml(side, who, state) {
  const pct = Math.max(0, Math.round((side.life / side.maxLife) * 100));
  const targetable = who === 'enemy' && state.phase === 'player' && (state.selectedBoard >= 0 || state.pendingSpell >= 0);
  return `
  <div class="hero ${who} ${targetable ? 'targetable' : ''}" data-action="hero" data-who="${who}">
    <div class="hero-face">${who === 'enemy' ? '♞' : '♜'}</div>
    <div class="hero-info">
      <div class="hero-name">${esc(side.name)} <span class="hero-title">${esc(side.hero)}</span></div>
      <div class="life-bar"><div class="life-fill" style="width:${pct}%"></div></div>
    </div>
    <div class="life-total">♥ ${side.life}</div>
    <div class="deck-count">🂠 ${side.deck.length}</div>
  </div>`;
}

function boardHtml(state, side, who) {
  const cards = side.board.map((c, i) => {
    const classes = [
      'on-board',
      c.ready && who === 'player' && state.phase === 'player' ? 'ready' : '',
      who === 'player' && state.selectedBoard === i ? 'selected' : '',
      c.hurt ? 'hurt' : '',
      c.def.guard ? 'guard' : '',
    ].join(' ');
    return cardHtml(c.def, {
      atk: c.atk, hp: c.hp, classes, uid: c.uid, index: i,
      action: who === 'player' ? 'board-card' : 'enemy-card',
      badge: c.def.guard ? '🛡 GUARD' : (c.ready && who === 'player' ? 'READY' : ''),
    });
  }).join('');
  return `<div class="board ${who}-board">${cards || '<div class="empty-board">no creatures</div>'}</div>`;
}

function handHtml(state) {
  return state.player.hand.map((def, i) => {
    const affordable = def.cost <= state.player.energy && state.phase === 'player';
    return cardHtml(def, {
      index: i, action: 'hand-card',
      classes: `in-hand ${affordable ? 'affordable' : 'dim'} ${state.selectedHand === i || state.pendingSpell === i ? 'selected' : ''}`,
      badge: `${i + 1}`,
    });
  }).join('');
}

function enemyHandHtml(state) {
  return state.enemy.hand.map(() => '<div class="card-back">▲●◆★</div>').join('');
}

export function renderApp(root, state) {
  if (state.phase === 'title') {
    root.innerHTML = `
    <div class="screen title-screen">
      <div class="title-suits"><span style="color:#ff5a36">▲</span><span style="color:#2ea8ff">●</span><span style="color:#43d17c">◆</span><span style="color:#ffc93c">★</span></div>
      <h1 class="game-title">EMBERFALL<br>DUEL</h1>
      <p class="tagline">Four elements. One table. Outplay Vex, the Ashen Rival.</p>
      <div class="title-cards">
        ${cardHtml({ name: 'Ash Phoenix', suit: 'ember', cost: 5, kind: 'creature', atk: 4, hp: 5, text: 'Rush. Born again in every screenshot.' }, { classes: 'showcase tilt-left' })}
        ${cardHtml({ name: 'Abyss Whale', suit: 'tide', cost: 5, kind: 'creature', atk: 6, hp: 7, text: 'The tide, but with teeth.' }, { classes: 'showcase' })}
        ${cardHtml({ name: 'Sky Serpent', suit: 'storm', cost: 5, kind: 'creature', atk: 7, hp: 5, text: 'Rush. The sky files a complaint.' }, { classes: 'showcase tilt-right' })}
      </div>
      <button class="big-button" data-action="start">⚔ &nbsp;START DUEL</button>
      <p class="howto">Click a card to play it · click a READY creature, then a target, to attack<br>
      Ember ▲ beats Thorn ◆ · Thorn ◆ beats Tide ● · Tide ● beats Ember ▲ · Storm ★ hits all for +1<br>
      Play two cards of one suit in a turn for <b>RESONANCE</b>: your creatures gain +1 attack. Keys 1–8 play cards, Enter ends turn.</p>
    </div>`;
    return;
  }

  if (state.phase === 'over') {
    const won = state.winner === 'player';
    root.innerHTML = `
    <div class="screen end-screen ${won ? 'won' : 'lost'}">
      <div class="end-glyph">${won ? '♛' : '☠'}</div>
      <h1 class="end-title">${won ? 'VICTORY!' : 'DEFEAT'}</h1>
      <p class="tagline">${won
        ? `Vex crumbles to ash. You stand at ♥ ${state.player.life} after ${state.turn} turns.`
        : `The Ashen Rival prevails at ♥ ${state.enemy.life}. The vale remembers your stand.`}</p>
      <div class="end-board">
        ${boardHtml(state, state.player, 'player')}
      </div>
      <button class="big-button" data-action="restart">↻ &nbsp;DUEL AGAIN</button>
    </div>`;
    return;
  }

  const energyPips = '◆'.repeat(state.player.energy) + '◇'.repeat(Math.max(0, state.player.maxEnergy - state.player.energy));
  root.innerHTML = `
  <div class="screen table-screen">
    <div class="top-row">
      ${heroHtml(state.enemy, 'enemy', state)}
      <div class="enemy-hand">${enemyHandHtml(state)}</div>
    </div>
    ${boardHtml(state, state.enemy, 'enemy')}
    <div class="banner">${esc(state.banner || '')}</div>
    ${boardHtml(state, state.player, 'player')}
    <div class="bottom-row">
      ${heroHtml(state.player, 'player', state)}
      <div class="energy" title="Energy">⚡ ${state.player.energy}/${state.player.maxEnergy} <span class="pips">${energyPips}</span></div>
      <button class="end-turn" data-action="end-turn" ${state.phase !== 'player' ? 'disabled' : ''}>END TURN ▸</button>
    </div>
    <div class="hand">${handHtml(state)}</div>
    <div class="log">${state.log.map((l) => `<div>${esc(l)}</div>`).join('')}</div>
    <div class="hint">${state.pendingSpell >= 0 ? 'Choose a target for your spell — click a creature or the enemy hero.'
      : state.selectedBoard >= 0 ? 'Choose a target — click an enemy creature or Vex himself.'
      : 'Click a glowing card to play it · click a READY creature to attack · Enter ends turn'}</div>
  </div>`;
}
