// main.js — input, the turn sequence (you → Keeper → clash), particles,
// and deterministic staged scenes for screenshots (?shot=table|title|win|loss).

import { newGame, canPlay, playCard, keeperMove, clash, checkEnd } from './engine.js';
import { makeCard } from './cards.js';
import { render, W, H, LANE_X, BOARD_W, BOARD_H, YOU_Y, HAND_W, HAND_H, HAND_Y, handX, END_TURN, PLAY_BTN } from './render.js';
import { sfx, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let g = newGame();
let keeperTimer = 0;
let clashTimer = 0;

function burst(x, y, color, n = 16) {
  for (let i = 0; i < n; i++) {
    const ang = Math.random() * Math.PI * 2;
    const sp = 40 + Math.random() * 130;
    g.particles.push({
      x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 40,
      r: 2 + Math.random() * 3.5, color, born: g.clock,
    });
  }
}

function floater(lane, side, text) {
  g.floaters.push({
    x: LANE_X[lane],
    y: side === 'keeper' ? 96 : 500,
    text,
    color: side === 'keeper' ? '#ffd94d' : '#ff8a5c',
    born: g.clock,
  });
}

function startDuel() {
  const seed = 20261218 + Math.floor(Math.random() * 100000);
  g = newGame(seed);
  g.phase = 'play';
  sfx.play();
}

function endTurn() {
  if (g.phase !== 'play') return;
  g.selected = -1;
  g.phase = 'keeper';
  keeperTimer = 0.65;
  sfx.select();
}

function resolveClash() {
  g.phase = 'clash';
  const events = clash(g);
  sfx.clash();
  for (const ev of events) {
    burst(LANE_X[ev.lane], 290, ev.side === 'keeper' ? '#ffd94d' : '#ff7a3c', 18);
    if (ev.text !== 'draw') floater(ev.lane, ev.side, ev.text);
  }
  if (g.phase === 'over') {
    if (g.winner === 'you') { sfx.win(); burst(640, 300, '#ffd94d', 60); } else sfx.lose();
  } else {
    clashTimer = 0.9;
    g.phase = 'clashwait';
  }
}

function tryPlay(handIndex, lane) {
  if (!canPlay(g, handIndex, lane)) { sfx.select(); return; }
  const card = playCard(g, g.you, g.keeper, handIndex, lane, 'You');
  g.selected = -1;
  sfx.play();
  if (card.suit === 0) sfx.burn();
  if (card.suit === 1) sfx.draw();
  if (card.suit === 3) sfx.heal();
  burst(LANE_X[lane], YOU_Y + 66, '#ffd94d', 10);
  if (g.phase === 'over' && g.winner === 'you') sfx.win();
}

function pointerPos(ev) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (ev.clientX - rect.left) * (W / rect.width),
    y: (ev.clientY - rect.top) * (H / rect.height),
  };
}

canvas.addEventListener('pointerdown', (ev) => {
  const { x, y } = pointerPos(ev);
  if (g.phase === 'title') {
    if (x >= PLAY_BTN.x && x <= PLAY_BTN.x + PLAY_BTN.w && y >= PLAY_BTN.y + 52 && y <= PLAY_BTN.y + 116) startDuel();
    return;
  }
  if (g.phase === 'over') {
    if (x >= PLAY_BTN.x && x <= PLAY_BTN.x + PLAY_BTN.w && y >= PLAY_BTN.y && y <= PLAY_BTN.y + PLAY_BTN.h) startDuel();
    return;
  }
  if (g.phase !== 'play') return;
  if (x >= END_TURN.x && x <= END_TURN.x + END_TURN.w && y >= END_TURN.y && y <= END_TURN.y + END_TURN.h) {
    endTurn();
    return;
  }
  // hand card?
  const n = g.you.hand.length;
  for (let i = n - 1; i >= 0; i--) {
    const cx = handX(i, n), cy = HAND_Y + HAND_H / 2 - 40 - (i === g.selected ? 34 : 0);
    if (Math.abs(x - cx) <= HAND_W / 2 && Math.abs(y - cy) <= HAND_H / 2) {
      g.selected = g.selected === i ? -1 : i;
      sfx.select();
      return;
    }
  }
  // lane slot?
  if (g.selected >= 0) {
    for (let lane = 0; lane < 3; lane++) {
      const cy = YOU_Y + BOARD_H / 2 - 26;
      if (Math.abs(x - LANE_X[lane]) <= BOARD_W / 2 + 24 && Math.abs(y - cy) <= BOARD_H / 2 + 10) {
        tryPlay(g.selected, lane);
        return;
      }
    }
  }
});

window.addEventListener('keydown', (ev) => {
  const key = ev.key.toLowerCase();
  if (key === 'm') { toggleMute(); return; }
  if (g.phase === 'title' || g.phase === 'over') {
    if (key === 'enter' || key === ' ') startDuel();
    return;
  }
  if (g.phase !== 'play') return;
  if (key === 'enter') { endTurn(); return; }
  if (key >= '1' && key <= '7') {
    const i = Number(key) - 1;
    if (i < g.you.hand.length) { g.selected = i; sfx.select(); }
    return;
  }
  const lane = { q: 0, w: 1, e: 2 }[key];
  if (lane != null && g.selected >= 0) tryPlay(g.selected, lane);
});

// --- deterministic staged scenes for screenshots ---
function stage(shot) {
  g = newGame(424242);
  g.clock = 10;
  if (shot === 'title') { g.phase = 'title'; return; }
  g.phase = 'play';
  g.round = 5;
  g.you.life = 14;
  g.keeper.life = 11;
  g.you.energy = 3;
  g.keeper.board = [makeCard(0, 4), makeCard(2, 3), makeCard(1, 2)];
  g.you.board = [makeCard(3, 3), makeCard(0, 3), null];
  g.you.hand = [makeCard(1, 5), makeCard(2, 4), makeCard(3, 2), makeCard(0, 2), makeCard(1, 3)];
  g.keeper.hand = [makeCard(0, 1), makeCard(1, 1), makeCard(2, 1), makeCard(3, 1)];
  g.you.board.forEach((c) => { if (c) c.born = 0; });
  g.keeper.board.forEach((c) => { if (c) c.born = 0; });
  g.selected = 1;
  g.log = [
    'Keeper plays Phoenix Herald (6) to West Lantern.',
    'You play Magma Golem (5) to Middle Tide.',
    '  Ember burns the rival lantern for 1.',
    'Round 5: energy 5. Your move.',
    'Elder Treant waits in your hand — Thorn holds +2.',
  ];
  if (shot === 'win' || shot === 'loss') {
    g.selected = -1;
    g.you.played = 17;
    g.you.damageDealt = shot === 'win' ? 23 : 12;
    g.you.life = shot === 'win' ? 9 : 0;
    g.keeper.life = shot === 'win' ? 0 : 7;
    g.winner = shot === 'win' ? 'you' : 'keeper';
    g.phase = 'over';
  }
}

const shot = new URLSearchParams(location.search).get('shot');
// Hooks for the screenshot capture tool: stage the final frame on demand.
window.__frameCount = 0;
window.__stageFinal = () => { if (shot) stage(shot); render(ctx, g); };
if (shot) stage(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) {
    g.clock += dt;
    for (const p of g.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 190 * dt; }
    g.particles = g.particles.filter((p) => g.clock - p.born < 0.9);
    g.floaters = g.floaters.filter((f) => g.clock - f.born < 1.4);
    if (g.phase === 'keeper') {
      keeperTimer -= dt;
      if (keeperTimer <= 0) {
        const card = keeperMove(g);
        if (card) {
          sfx.play();
          burst(LANE_X[g.keeper.board.indexOf(card)], 184, '#ff8a5c', 10);
          keeperTimer = 0.62;
          if (g.phase === 'over') sfx.lose();
        } else if (g.phase !== 'over') {
          resolveClash();
        }
      }
    } else if (g.phase === 'clashwait') {
      clashTimer -= dt;
      if (clashTimer <= 0) g.phase = 'play';
    }
    checkEnd(g);
  }
  render(ctx, g);
  window.__frameCount++;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
