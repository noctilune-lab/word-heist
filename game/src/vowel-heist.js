// Core rules of Vowel Heist: turning words into skeletons, building the 10-round deck,
// checking answers and scoring. Pure functions only (no DOM), so it can be tested headless.
import { SINGLE_WORDS, PHRASES } from './word-data.js';

export const ROUND_COUNT = 10;
export const ROUND_SECONDS = 20;
export const START_LIVES = 3;
export const STAGES = [
  { id: 1, name: 'Stage 1 · Single words', rounds: 4 },
  { id: 2, name: 'Stage 2 · Two-word phrases', rounds: 3 },
  { id: 3, name: 'Stage 3 · Master Heist (shuffled)', rounds: 3 }
];
const VOWELS = 'AEIOU';

export function isVowel(ch) { return VOWELS.includes(ch.toUpperCase()); }

/** "computer" -> "CMPTR"; spaces are kept so phrases read "HPPY BRTHDY". */
export function toSkeleton(word) {
  return word.toUpperCase().split('').filter((c) => c === ' ' || !isVowel(c)).join('');
}

/** Small seeded PRNG (mulberry32) so a run can be replayed with ?seed=. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(list, count, rng) {
  const pool = list.slice();
  const out = [];
  while (out.length < count) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  return out;
}

/** Consonants in a new random order; guaranteed to differ from the original when possible. */
export function shuffleConsonants(word, rng) {
  const original = toSkeleton(word);
  const letters = original.split('');
  for (let attempt = 0; attempt < 20; attempt++) {
    for (let i = letters.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [letters[i], letters[j]] = [letters[j], letters[i]];
    }
    if (letters.join('') !== original) break;
  }
  return letters.join('');
}

/** The 10 puzzles of one run: {answer, skeleton, stage, shuffled}. */
export function buildDeck(seed = Date.now()) {
  const rng = makeRng(seed);
  const [s1, s2, s3] = STAGES;
  const singles = pick(SINGLE_WORDS, s1.rounds + s3.rounds, rng);
  const phrases = pick(PHRASES, s2.rounds, rng);
  const deck = [];
  singles.slice(0, s1.rounds).forEach((w) => deck.push({ answer: w, skeleton: toSkeleton(w), stage: 1, shuffled: false }));
  phrases.forEach((w) => deck.push({ answer: w, skeleton: toSkeleton(w), stage: 2, shuffled: false }));
  singles.slice(s1.rounds).forEach((w) => deck.push({ answer: w, skeleton: shuffleConsonants(w, rng), stage: 3, shuffled: true }));
  return deck;
}

/** Case-insensitive exact match (extra spaces trimmed/collapsed); nothing else is accepted. */
export function checkAnswer(typed, answer) {
  return typed.trim().replace(/\s+/g, ' ').toLowerCase() === answer.toLowerCase();
}

/** First vowel of the answer and its 1-based letter position, for the hint. */
export function firstVowelHint(answer) {
  const letters = answer.replace(/ /g, '');
  const index = letters.split('').findIndex(isVowel);
  return { vowel: letters[index].toUpperCase(), position: index + 1 };
}

/** Points for a solved round: base 100 (50 if hinted), +5 per second left, +25 per streak step above 1. */
export function scoreRound({ secondsLeft, streak, hinted }) {
  const base = hinted ? 50 : 100;
  const speed = Math.max(0, Math.ceil(secondsLeft)) * 5;
  const streakBonus = Math.max(0, streak - 1) * 25;
  return { base, speed, streakBonus, total: base + speed + streakBonus };
}
