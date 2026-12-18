// render.js — draws the whole table: felt, lanterns, both hands, the three
// lanes, suit legend, log and the title / victory / defeat screens.
// Cards are big and legible: cost gem top-left, power shield bottom-right,
// suit shape + colour band, name and power text on every face.

import { SUITS } from './cards.js';
import { LANES, MAX_ROUND, strength, energyForRound } from './engine.js';

export const W = 1280, H = 720;
export const LANE_X = [408, 640, 872];
export const BOARD_W = 132, BOARD_H = 184;
export const KEEPER_Y = 118, YOU_Y = 330;
export const HAND_Y = 548, HAND_W = 124, HAND_H = 172;
export const END_TURN = { x: 1072, y: 470, w: 176, h: 56 };
export const PLAY_BTN = { x: 490, y: 520, w: 300, h: 64 };

export function handX(i, n) {
  const gap = Math.min(138, 760 / Math.max(1, n));
  return 640 + (i - (n - 1) / 2) * gap;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function text(ctx, s, x, y, size, color, align = 'center', weight = '700') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

export function drawSuitShape(ctx, shape, x, y, r, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.translate(x, y);
  ctx.beginPath();
  if (shape === 'flame') {
    ctx.moveTo(0, -r);
    ctx.bezierCurveTo(r * 0.9, -r * 0.2, r * 0.7, r * 0.8, 0, r);
    ctx.bezierCurveTo(-r * 0.7, r * 0.8, -r * 0.9, -r * 0.2, 0, -r);
    ctx.fill();
  } else if (shape === 'wave') {
    ctx.lineWidth = r * 0.42;
    ctx.lineCap = 'round';
    for (const dy of [-r * 0.45, r * 0.35]) {
      ctx.beginPath();
      ctx.moveTo(-r, dy);
      ctx.bezierCurveTo(-r * 0.4, dy - r * 0.7, r * 0.4, dy + r * 0.7, r, dy);
      ctx.stroke();
    }
  } else if (shape === 'thorn') {
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.55, r * 0.4);
    ctx.lineTo(r, r * 0.4);
    ctx.lineTo(r * 0.3, r);
    ctx.lineTo(-r * 0.3, r);
    ctx.lineTo(-r, r * 0.4);
    ctx.lineTo(-r * 0.55, r * 0.4);
    ctx.closePath();
    ctx.fill();
  } else {
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 ? r * 0.45 : r;
      const px = Math.cos(ang) * rad, py = Math.sin(ang) * rad;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawCardFace(ctx, card, cx, cy, w, h, opts = {}) {
  const suit = SUITS[card.suit];
  const x = cx - w / 2, y = cy - h / 2;
  ctx.save();
  if (opts.tilt) { ctx.translate(cx, cy); ctx.rotate(opts.tilt); ctx.translate(-cx, -cy); }
  ctx.shadowColor = 'rgba(0,0,0,.55)';
  ctx.shadowBlur = opts.selected ? 26 : 12;
  ctx.shadowOffsetY = 6;
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, '#fdf6e0');
  grad.addColorStop(1, '#eadfc0');
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.lineWidth = opts.selected ? 5 : 3;
  ctx.strokeStyle = opts.selected ? '#ffd94d' : suit.dark;
  ctx.stroke();
  // suit band
  rr(ctx, x + 6, y + 6, w - 12, h * 0.30, 8);
  const band = ctx.createLinearGradient(x, y, x, y + h * 0.36);
  band.addColorStop(0, suit.color);
  band.addColorStop(1, suit.dark);
  ctx.fillStyle = band;
  ctx.fill();
  drawSuitShape(ctx, suit.shape, cx, y + h * 0.21, h * 0.105, '#fff8e6');
  // cost gem
  ctx.beginPath();
  ctx.arc(x + 17, y + 17, 14, 0, Math.PI * 2);
  ctx.fillStyle = '#274b8f';
  ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#bcd6ff'; ctx.stroke();
  text(ctx, String(card.cost), x + 17, y + 18, 17, '#ffffff');
  // name
  text(ctx, card.name, cx, y + h * 0.46, w > 120 ? 16.5 : 15, '#2a2118');
  text(ctx, suit.name.toUpperCase(), cx, y + h * 0.565, 11, suit.dark, 'center', '700');
  // power text
  text(ctx, suit.power, cx, y + h * 0.68, 14.5, '#5a4632', 'center', 'italic 700');
  // power shield
  const sx = x + w - 22, sy = y + h - 24;
  ctx.beginPath();
  ctx.moveTo(sx, sy - 17);
  ctx.lineTo(sx + 15, sy - 10);
  ctx.lineTo(sx + 15, sy + 6);
  ctx.quadraticCurveTo(sx + 15, sy + 17, sx, sy + 21);
  ctx.quadraticCurveTo(sx - 15, sy + 17, sx - 15, sy + 6);
  ctx.lineTo(sx - 15, sy - 10);
  ctx.closePath();
  ctx.fillStyle = suit.dark;
  ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = suit.color; ctx.stroke();
  const shown = opts.strength != null && opts.strength !== card.power ? opts.strength : card.power;
  text(ctx, String(shown), sx, sy + 2, 18, '#ffffff');
  if (opts.dim) {
    rr(ctx, x, y, w, h, 12);
    ctx.fillStyle = 'rgba(10,16,28,.45)';
    ctx.fill();
  }
  ctx.restore();
}

function drawCardBack(ctx, cx, cy, w, h, tilt = 0) {
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(tilt);
  ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 5;
  rr(ctx, -w / 2, -h / 2, w, h, 10);
  const grad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  grad.addColorStop(0, '#1d3a5f');
  grad.addColorStop(1, '#0d1f38');
  ctx.fillStyle = grad; ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.lineWidth = 3; ctx.strokeStyle = '#c9a24d'; ctx.stroke();
  rr(ctx, -w / 2 + 7, -h / 2 + 7, w - 14, h - 14, 7);
  ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(201,162,77,.6)'; ctx.stroke();
  drawSuitShape(ctx, 'star', 0, 0, h * 0.16, '#ffd94d');
  ctx.restore();
}

function lantern(ctx, x, y, r, lit, color = '#ffb84d') {
  ctx.save();
  if (lit) {
    const glow = ctx.createRadialGradient(x, y, 2, x, y, r * 3.2);
    glow.addColorStop(0, 'rgba(255,190,90,.55)');
    glow.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y, r * 3.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = '#3a2c18';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x, y - r * 2.4); ctx.lineTo(x, y - r); ctx.stroke();
  rr(ctx, x - r * 0.72, y - r, r * 1.44, r * 2, r * 0.5);
  ctx.fillStyle = lit ? color : '#33404f';
  ctx.fill();
  ctx.strokeStyle = '#241a0c'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - r * 0.72, y - r * 0.35); ctx.lineTo(x + r * 0.72, y - r * 0.35);
  ctx.moveTo(x - r * 0.72, y + r * 0.35); ctx.lineTo(x + r * 0.72, y + r * 0.35);
  ctx.stroke();
  ctx.restore();
}

function lifeBar(ctx, x, y, w, life, max, label) {
  text(ctx, label, x, y - 16, 15, '#f3e5c3', 'left');
  rr(ctx, x, y, w, 18, 9);
  ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fill();
  const frac = Math.max(0, Math.min(1, life / max));
  if (frac > 0) {
    rr(ctx, x + 2, y + 2, (w - 4) * frac, 14, 7);
    const grad = ctx.createLinearGradient(x, y, x + w, y);
    grad.addColorStop(0, life <= 6 ? '#e8452c' : '#ffb84d');
    grad.addColorStop(1, life <= 6 ? '#ff7a3c' : '#ffd94d');
    ctx.fillStyle = grad; ctx.fill();
  }
  ctx.lineWidth = 2; ctx.strokeStyle = '#c9a24d';
  rr(ctx, x, y, w, 18, 9); ctx.stroke();
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.85)'; ctx.shadowBlur = 4;
  text(ctx, `${Math.max(0, life)} / ${max}`, x + w / 2, y + 10, 14.5, '#ffffff');
  ctx.restore();
}

function background(ctx, clock) {
  const grad = ctx.createRadialGradient(640, 360, 120, 640, 360, 820);
  grad.addColorStop(0, '#175263');
  grad.addColorStop(0.55, '#0e3547');
  grad.addColorStop(1, '#071a28');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // felt rings
  ctx.strokeStyle = 'rgba(201,162,77,.16)';
  for (const r of [150, 240, 330]) {
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(640, 330, r * 1.45, r * 0.72, 0, 0, Math.PI * 2); ctx.stroke();
  }
  // hanging lanterns, gently swaying
  for (let i = 0; i < 7; i++) {
    const x = 90 + i * 183;
    const sway = Math.sin(clock * 0.7 + i * 1.7) * 5;
    lantern(ctx, x + sway, 34 + (i % 2) * 12, 13, true, i % 2 ? '#ffb84d' : '#ff8a5c');
  }
}

function sidePanels(ctx, g) {
  // left: suit legend + how a round works
  rr(ctx, 18, 96, 232, 430, 14);
  ctx.fillStyle = 'rgba(6,22,34,.72)'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(201,162,77,.55)'; ctx.stroke();
  text(ctx, 'THE FOUR SUITS', 134, 122, 16, '#ffd94d');
  SUITS.forEach((suit, i) => {
    const y = 158 + i * 52;
    drawSuitShape(ctx, suit.shape, 48, y, 15, suit.color);
    text(ctx, suit.name, 72, y - 9, 16, '#fdf6e0', 'left');
    text(ctx, suit.power, 72, y + 12, 13.5, suit.color, 'left', 'italic 700');
  });
  ctx.strokeStyle = 'rgba(201,162,77,.35)';
  ctx.beginPath(); ctx.moveTo(34, 372); ctx.lineTo(234, 372); ctx.stroke();
  const lines = [
    'Play cards into lanes,',
    'then End Turn. The Keeper',
    'answers, lanes clash:',
    'stronger card stays, the',
    'excess burns the lantern.',
    'Same-suit pairs align +1.',
    'First lantern out loses;',
    `after round ${MAX_ROUND}, brighter wins.`,
  ];
  lines.forEach((s, i) => text(ctx, s, 134, 394 + i * 17.5, 13.5, '#cfe3ea', 'center', '400'));

  // right: log + decks
  rr(ctx, 1030, 96, 232, 340, 14);
  ctx.fillStyle = 'rgba(6,22,34,.72)'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(201,162,77,.55)'; ctx.stroke();
  text(ctx, 'THE DUEL', 1146, 122, 16, '#ffd94d');
  g.log.slice(-6).forEach((s, i) => {
    const words = s.split(' ');
    let line = '', yy = 152 + i * 40;
    for (const word of words) {
      if ((line + ' ' + word).length > 27) { text(ctx, line, 1046, yy, 13, '#cfe3ea', 'left', '400'); yy += 16; line = word; }
      else line = line ? line + ' ' + word : word;
    }
    text(ctx, line, 1046, yy, 13, '#cfe3ea', 'left', '400');
  });
  text(ctx, `Your deck ${g.you.deck.length} · Keeper deck ${g.keeper.deck.length}`, 1146, 414, 13.5, '#9fc3d4', 'center', '400');
}

function board(ctx, g) {
  // lane columns
  for (let lane = 0; lane < 3; lane++) {
    const x = LANE_X[lane];
    rr(ctx, x - 86, 92, 172, 432, 18);
    ctx.fillStyle = 'rgba(255,248,230,.055)'; ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = g.selected >= 0 && !g.you.board[lane] && g.phase === 'play'
      ? 'rgba(255,217,77,.9)' : 'rgba(201,162,77,.35)';
    ctx.stroke();
    // clash marker between the rows
    const sa = strength(g.you, lane), sb = strength(g.keeper, lane);
    if (g.you.board[lane] || g.keeper.board[lane]) {
      ctx.beginPath(); ctx.arc(x, 290, 21, 0, Math.PI * 2);
      ctx.fillStyle = sa > sb ? '#2c7a3f' : sb > sa ? '#a83226' : '#5a6570';
      ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = '#fdf6e0'; ctx.stroke();
      text(ctx, `${sb}–${sa}`, x, 291, 15, '#ffffff');
    } else {
      text(ctx, '⚔', x, 290, 20, 'rgba(232,217,174,.5)');
    }
    // empty slots
    for (const [side, cy] of [[g.keeper, KEEPER_Y + BOARD_H / 2 - 26], [g.you, YOU_Y + BOARD_H / 2 - 26]]) {
      if (!side.board[lane]) {
        rr(ctx, x - BOARD_W / 2, cy - BOARD_H / 2, BOARD_W, BOARD_H, 12);
        ctx.setLineDash([7, 7]);
        ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(253,246,224,.28)'; ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }
  // board cards, with a little landing bounce
  const drawSide = (side, cy) => {
    side.board.forEach((card, lane) => {
      if (!card) return;
      const age = Math.min(1, (g.clock - card.born) / 0.35);
      const bounce = age < 1 ? Math.sin(age * Math.PI) * -14 * (1 - age) : 0;
      drawCardFace(ctx, card, LANE_X[lane], cy + bounce, BOARD_W, BOARD_H,
        { strength: strength(side, lane) });
    });
  };
  drawSide(g.keeper, KEEPER_Y + BOARD_H / 2 - 26);
  drawSide(g.you, YOU_Y + BOARD_H / 2 - 26);
}

function hud(ctx, g) {
  // Keeper header, top-left clear of the lanes and its hand backs
  lantern(ctx, 44, 44, 16, g.keeper.life > 0);
  text(ctx, 'THE KEEPER', 72, 30, 18, '#fdf6e0', 'left');
  lifeBar(ctx, 72, 44, 178, g.keeper.life, g.keeper.maxLife, '');
  // Keeper hand backs
  const kn = g.keeper.hand.length;
  for (let i = 0; i < kn; i++) {
    drawCardBack(ctx, 640 + (i - (kn - 1) / 2) * 44, 52, 54, 76, (i - (kn - 1) / 2) * 0.06);
  }
  // round badge
  ctx.beginPath(); ctx.arc(968, 58, 34, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(6,22,34,.8)'; ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#c9a24d'; ctx.stroke();
  text(ctx, 'ROUND', 968, 46, 11, '#9fc3d4');
  text(ctx, `${g.round}/${MAX_ROUND}`, 968, 66, 20, '#ffd94d');

  // player header + energy, bottom-left clear of the hand
  rr(ctx, 18, 540, 232, 132, 14);
  ctx.fillStyle = 'rgba(6,22,34,.72)'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(201,162,77,.55)'; ctx.stroke();
  lantern(ctx, 48, 580, 16, g.you.life > 0, '#ffd94d');
  text(ctx, 'YOU', 76, 566, 18, '#fdf6e0', 'left');
  lifeBar(ctx, 76, 580, 158, g.you.life, g.you.maxLife, '');
  text(ctx, 'ENERGY', 36, 632, 12.5, '#9fc3d4', 'left');
  const maxE = energyForRound(g.round);
  for (let i = 0; i < maxE; i++) {
    ctx.beginPath(); ctx.arc(112 + i * 25, 632, 10, 0, Math.PI * 2);
    ctx.fillStyle = i < g.you.energy ? '#39c2d7' : 'rgba(57,194,215,.18)';
    ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#bdeef7'; ctx.stroke();
  }
  text(ctx, g.phase === 'play' ? 'Pick a card, then a lane.  Keys 1–7 + Q/W/E, Enter ends turn.'
    : g.phase === 'keeper' ? 'The Keeper answers…' : g.phase === 'clash' ? 'The lanes clash!' : '',
    640, 703, 13.5, 'rgba(232,217,174,.85)', 'center', 'italic 700');

  // End Turn button
  const active = g.phase === 'play';
  rr(ctx, END_TURN.x, END_TURN.y, END_TURN.w, END_TURN.h, 14);
  const grad = ctx.createLinearGradient(0, END_TURN.y, 0, END_TURN.y + END_TURN.h);
  grad.addColorStop(0, active ? '#e8a33d' : '#5a6570');
  grad.addColorStop(1, active ? '#b96f16' : '#3d454e');
  ctx.fillStyle = grad; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#fdf6e0'; ctx.stroke();
  text(ctx, 'END TURN ▸', END_TURN.x + END_TURN.w / 2, END_TURN.y + END_TURN.h / 2 + 1, 21, '#ffffff');
}

function hand(ctx, g) {
  const n = g.you.hand.length;
  g.you.hand.forEach((card, i) => {
    const selected = i === g.selected;
    const lift = selected ? -34 : 0;
    drawCardFace(ctx, card, handX(i, n), HAND_Y + HAND_H / 2 + lift - 40, HAND_W, HAND_H, {
      selected,
      tilt: (i - (n - 1) / 2) * 0.035,
      dim: g.phase === 'play' && card.cost > g.you.energy,
    });
    text(ctx, String(i + 1), handX(i, n) - HAND_W / 2 + 14, HAND_Y + HAND_H - 52 + lift, 13, 'rgba(90,70,50,.8)');
  });
}

function fx(ctx, g) {
  for (const p of g.particles) {
    ctx.globalAlpha = Math.max(0, 1 - (g.clock - p.born) / 0.9);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of g.floaters) {
    const age = g.clock - f.born;
    ctx.globalAlpha = Math.max(0, 1 - age / 1.4);
    text(ctx, f.text, f.x, f.y - age * 46, 34, f.color);
  }
  ctx.globalAlpha = 1;
}

function titleScreen(ctx, g) {
  background(ctx, g.clock);
  // fanned hero cards
  const hero = [
    { suit: 0, tier: 5, name: 'Sun Tyrant', power: 7, cost: 4 },
    { suit: 1, tier: 4, name: 'Abyss Leviathan', power: 6, cost: 3 },
    { suit: 2, tier: 4, name: 'Elder Treant', power: 6, cost: 3 },
    { suit: 3, tier: 5, name: 'First Star', power: 7, cost: 4 },
  ];
  hero.forEach((card, i) => {
    drawCardFace(ctx, card, 640 + (i - 1.5) * 168, 318 + Math.abs(i - 1.5) * 16, 150, 210,
      { tilt: (i - 1.5) * 0.09 });
  });
  lantern(ctx, 300, 128, 26, true);
  lantern(ctx, 980, 128, 26, true, '#ff8a5c');
  text(ctx, 'LANTERNS OF THE', 640, 104, 34, '#9fc3d4');
  text(ctx, 'NINTH TIDE', 640, 158, 76, '#ffd94d');
  text(ctx, 'A three-lane card duel against the Keeper of the last light', 640, 204, 19, '#fdf6e0', 'center', 'italic 700');
  const rules = [
    'Play Ember, Tide, Thorn and Star cards into three lantern lanes.',
    'The Keeper counters your lanes — then they clash. Stronger card stays,',
    'the excess burns the rival lantern. Align a suit pair for +1.',
    'Douse the Keeper\u2019s lantern before round 9 ends.',
  ];
  rules.forEach((s, i) => text(ctx, s, 640, 462 + i * 24, 16.5, '#cfe3ea', 'center', '400'));
  rr(ctx, PLAY_BTN.x, PLAY_BTN.y + 52, PLAY_BTN.w, PLAY_BTN.h, 16);
  const grad = ctx.createLinearGradient(0, PLAY_BTN.y + 52, 0, PLAY_BTN.y + 116);
  grad.addColorStop(0, '#e8a33d'); grad.addColorStop(1, '#b96f16');
  ctx.fillStyle = grad; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#fdf6e0'; ctx.stroke();
  text(ctx, 'LIGHT THE LANTERNS ▸', 640, PLAY_BTN.y + 85, 23, '#ffffff');
  text(ctx, 'Mouse or keys 1–7 + Q/W/E · Enter ends turn · M mutes', 640, 700, 14, 'rgba(207,227,234,.75)', 'center', '400');
}

function endScreen(ctx, g) {
  background(ctx, g.clock);
  sidePanels(ctx, g);
  board(ctx, g);
  hud(ctx, g);
  hand(ctx, g);
  ctx.fillStyle = 'rgba(4,12,20,.68)';
  ctx.fillRect(0, 0, W, H);
  const won = g.winner === 'you';
  lantern(ctx, 640, 196, 34, won, won ? '#ffd94d' : '#5a6570');
  text(ctx, won ? 'VICTORY' : 'DEFEAT', 640, 292, 84, won ? '#ffd94d' : '#ff8a5c');
  text(ctx, won ? 'The ninth lantern burns with your name on it.'
    : 'The Keeper keeps the ninth lantern… this time.', 640, 348, 20, '#fdf6e0', 'center', 'italic 700');
  const stats = [
    `Lanterns — you ${Math.max(0, g.you.life)} · Keeper ${Math.max(0, g.keeper.life)}`,
    `Rounds ${g.round}/${MAX_ROUND} · cards played ${g.you.played} · damage dealt ${g.you.damageDealt}`,
  ];
  stats.forEach((s, i) => text(ctx, s, 640, 396 + i * 30, 18, '#cfe3ea', 'center', '400'));
  rr(ctx, PLAY_BTN.x, PLAY_BTN.y, PLAY_BTN.w, PLAY_BTN.h, 16);
  const grad = ctx.createLinearGradient(0, PLAY_BTN.y, 0, PLAY_BTN.y + PLAY_BTN.h);
  grad.addColorStop(0, '#e8a33d'); grad.addColorStop(1, '#b96f16');
  ctx.fillStyle = grad; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#fdf6e0'; ctx.stroke();
  text(ctx, 'DUEL AGAIN ▸', 640, PLAY_BTN.y + PLAY_BTN.h / 2 + 1, 23, '#ffffff');
}

export function render(ctx, g) {
  if (g.phase === 'title') { titleScreen(ctx, g); return; }
  if (g.phase === 'over') { endScreen(ctx, g); fx(ctx, g); return; }
  background(ctx, g.clock);
  sidePanels(ctx, g);
  board(ctx, g);
  hud(ctx, g);
  hand(ctx, g);
  fx(ctx, g);
}
