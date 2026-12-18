// cards.js — the four lantern suits and the deck both duelists draw from.
// Every suit is told apart by colour AND shape, and carries one readable power:
// Ember burns, Tide draws, Thorn holds a lane, Star mends.

export const SUITS = [
  { id: 'ember', name: 'Ember', shape: 'flame',   color: '#ff7a3c', dark: '#7a2d10', power: 'Burn 1',      text: 'On play: deal 1 to the rival.' },
  { id: 'tide',  name: 'Tide',  shape: 'wave',    color: '#39c2d7', dark: '#0d4a5c', power: 'Draw 1',      text: 'On play: draw a card.' },
  { id: 'thorn', name: 'Thorn', shape: 'thorn',   color: '#7ed957', dark: '#2c5c1c', power: 'Hold +2',     text: 'Clashes at +2 strength.' },
  { id: 'star',  name: 'Star',  shape: 'star',    color: '#ffd94d', dark: '#7a5c00', power: 'Mend 2',      text: 'On play: heal your lantern 2.' },
];

const NAMES = {
  ember: ['Spark Imp', 'Cinder Fox', 'Ash Knight', 'Magma Golem', 'Phoenix Herald', 'Sun Tyrant'],
  tide:  ['Pond Sprite', 'Reef Runner', 'Mist Serpent', 'Tide Caller', 'Abyss Leviathan', 'Moon Whale'],
  thorn: ['Briar Cub', 'Hedge Warden', 'Thorn Duelist', 'Grove Titan', 'Elder Treant', 'Worldroot'],
  star:  ['Dawn Moth', 'Comet Cat', 'Astral Bard', 'Nova Griffin', 'Eclipse Oracle', 'First Star'],
};
const POWERS = [2, 3, 4, 5, 6, 7];

export function makeCard(suitIndex, tier) {
  const suit = SUITS[suitIndex];
  const power = POWERS[tier];
  return {
    suit: suitIndex,
    tier,
    name: NAMES[suit.id][tier],
    power,
    cost: Math.ceil(power / 2),
    born: 0,        // animation clock when the card landed
    shake: 0,
  };
}

// A 24-card deck: every suit, every tier, shuffled with the game's own rng.
export function makeDeck(rng) {
  const deck = [];
  for (let s = 0; s < 4; s++) for (let t = 0; t < 6; t++) deck.push(makeCard(s, t));
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

// Deterministic rng so staged screenshots and replays match byte for byte.
export function seededRng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
