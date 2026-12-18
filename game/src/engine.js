// engine.js — the duel itself: three lantern lanes, energy, suit powers,
// lane clashes, and the Keeper AI whose intent you can read and counter.
//
// A round: you play cards into your three lanes (paying energy), press
// End Turn, the Keeper answers into its lanes, then every lane clashes.
// The stronger card stays; the excess power burns the losing lantern.
// An unopposed card strikes the rival lantern for its full power.
// Two cards of one suit on your board align (+1 each) — combos matter.

import { makeDeck, seededRng } from './cards.js';

export const LANES = ['West Lantern', 'Middle Tide', 'East Lantern'];
export const MAX_ROUND = 9;

export function newGame(seed = 20261218) {
  const rng = seededRng(seed);
  const mk = (life) => ({
    life, maxLife: 24, energy: 0, deck: makeDeck(rng), hand: [], board: [null, null, null],
    discard: [], played: 0, damageDealt: 0,
  });
  const g = {
    rng,
    you: mk(20),
    keeper: mk(22), // the Keeper starts brighter: you move first
    round: 1,
    phase: 'title', // title | play | keeper | clash | over
    selected: -1,
    log: ['The Keeper lights the ninth lantern. Your move.'],
    floaters: [],   // {x,y,text,color,born}
    particles: [],
    winner: null,
    clock: 0,
  };
  draw(g, g.you, 5);
  draw(g, g.keeper, 5);
  startRound(g);
  return g;
}

export function energyForRound(round) {
  return Math.min(7, 3 + Math.floor((round - 1) / 2));
}

function startRound(g) {
  g.you.energy = energyForRound(g.round);
  g.keeper.energy = energyForRound(g.round);
  g.selected = -1;
}

export function draw(g, side, n) {
  for (let i = 0; i < n; i++) {
    if (!side.deck.length) {
      side.deck = side.discard.splice(0);
      for (let j = side.deck.length - 1; j > 0; j--) {
        const k = Math.floor(g.rng() * (j + 1));
        [side.deck[j], side.deck[k]] = [side.deck[k], side.deck[j]];
      }
    }
    if (side.deck.length && side.hand.length < 7) side.hand.push(side.deck.pop());
  }
}

// Clash strength: printed power, +2 for Thorn holding its lane,
// +1 when a second card of the same suit stands on the same board.
export function strength(side, lane) {
  const card = side.board[lane];
  if (!card) return 0;
  let s = card.power;
  if (card.suit === 2) s += 2;
  const kin = side.board.filter((c) => c && c.suit === card.suit).length;
  if (kin >= 2) s += 1;
  return s;
}

function log(g, line) {
  g.log.push(line);
  if (g.log.length > 6) g.log.shift();
}

export function canPlay(g, handIndex, lane) {
  const card = g.you.hand[handIndex];
  return g.phase === 'play' && card && !g.you.board[lane] && card.cost <= g.you.energy;
}

// Play a card for either side; suit powers fire immediately.
export function playCard(g, side, rival, handIndex, lane, who) {
  const card = side.hand.splice(handIndex, 1)[0];
  side.energy -= card.cost;
  card.born = g.clock;
  side.board[lane] = card;
  side.played++;
  log(g, `${who} plays ${card.name} (${card.power}) to ${LANES[lane]}.`);
  if (card.suit === 0) { rival.life -= 1; side.damageDealt += 1; log(g, '  Ember burns the rival lantern for 1.'); }
  if (card.suit === 1) { draw(g, side, 1); log(g, '  Tide draws a card.'); }
  if (card.suit === 3) { side.life = Math.min(side.maxLife, side.life + 2); log(g, '  Star mends the lantern for 2.'); }
  checkEnd(g);
  return card;
}

export function checkEnd(g) {
  if (g.phase === 'over') return true;
  if (g.keeper.life <= 0 && g.you.life > 0) return finish(g, 'you');
  if (g.you.life <= 0 && g.keeper.life > 0) return finish(g, 'keeper');
  if (g.you.life <= 0 && g.keeper.life <= 0) return finish(g, g.you.life >= g.keeper.life ? 'you' : 'keeper');
  return false;
}

function finish(g, winner) {
  g.phase = 'over';
  g.winner = winner;
  log(g, winner === 'you' ? 'The ninth lantern is yours.' : 'Your lantern gutters out.');
  return true;
}

// The Keeper reads your lanes and counters the strongest threat first,
// prefers finishing a lane it can win, and holds cheap cards for combos.
export function keeperMove(g) {
  const k = g.keeper;
  let best = null;
  for (let i = 0; i < k.hand.length; i++) {
    const card = k.hand[i];
    if (card.cost > k.energy) continue;
    for (let lane = 0; lane < 3; lane++) {
      if (k.board[lane]) continue;
      const threat = strength(g.you, lane);
      let score = card.power * 2 - card.cost;
      if (threat > 0 && card.power + (card.suit === 2 ? 2 : 0) > threat) score += 9; // wins the lane
      if (threat === 0) score += 4;                                                    // free strike
      if (card.suit === 0 && g.you.life <= 3) score += 12;                             // burn for lethal
      if (k.board.some((c) => c && c.suit === card.suit)) score += 3;                  // suit combo
      if (!best || score > best.score) best = { i, lane, score };
    }
  }
  if (!best) return null;
  return playCard(g, k, g.you, best.i, best.lane, 'Keeper');
}

// Resolve all three lanes at once; returns the events for animation.
export function clash(g) {
  const events = [];
  for (let lane = 0; lane < 3; lane++) {
    const a = g.you.board[lane];
    const b = g.keeper.board[lane];
    if (!a && !b) continue;
    const sa = strength(g.you, lane);
    const sb = strength(g.keeper, lane);
    if (a && !b) {
      g.keeper.life -= sa; g.you.damageDealt += sa;
      events.push({ lane, text: `-${sa}`, side: 'keeper' });
      log(g, `${a.name} strikes unopposed for ${sa}.`);
    } else if (b && !a) {
      g.you.life -= sb; g.keeper.damageDealt += sb;
      events.push({ lane, text: `-${sb}`, side: 'you' });
      log(g, `${b.name} strikes unopposed for ${sb}.`);
    } else if (sa > sb) {
      g.keeper.life -= sa - sb; g.you.damageDealt += sa - sb;
      g.keeper.discard.push(b); g.keeper.board[lane] = null;
      events.push({ lane, text: `-${sa - sb}`, side: 'keeper' });
      log(g, `${a.name} breaks ${b.name} in ${LANES[lane]}.`);
    } else if (sb > sa) {
      g.you.life -= sb - sa; g.keeper.damageDealt += sb - sa;
      g.you.discard.push(a); g.you.board[lane] = null;
      events.push({ lane, text: `-${sb - sa}`, side: 'you' });
      log(g, `${b.name} breaks ${a.name} in ${LANES[lane]}.`);
    } else {
      g.you.discard.push(a); g.keeper.discard.push(b);
      g.you.board[lane] = null; g.keeper.board[lane] = null;
      events.push({ lane, text: 'draw', side: 'both' });
      log(g, `${LANES[lane]}: both cards fall.`);
    }
  }
  if (checkEnd(g)) return events;
  if (g.round >= MAX_ROUND) {
    finish(g, g.you.life >= g.keeper.life ? 'you' : 'keeper');
    return events;
  }
  g.round++;
  draw(g, g.you, 2);
  draw(g, g.keeper, 2);
  startRound(g);
  g.phase = 'play';
  log(g, `Round ${g.round}: energy ${energyForRound(g.round)}. Your move.`);
  return events;
}
