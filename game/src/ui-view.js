// DOM rendering for Vowel Heist: tiles, HUD, timer bar, feedback, shake and score pop.
import { ROUND_SECONDS, STAGES, ROUND_COUNT, isVowel } from './vowel-heist.js';

const $ = (id) => document.getElementById(id);
const FEEDBACK_PAUSE_MS = 1300;

export function showScreen(name) {
  for (const id of ['howto', 'play', 'end']) $(`screen-${id}`).classList.toggle('hidden', id !== name);
}

function tile(text, cls = '') {
  const el = document.createElement('span');
  el.className = `tile ${cls}`.trim();
  el.textContent = text;
  return el;
}

/** Skeleton tiles; in stages 1-2 a dashed gap marks each stolen vowel so the word length is readable. */
export function renderSkeleton(puzzle) {
  const box = $('skeleton');
  box.replaceChildren();
  if (puzzle.shuffled) {
    for (const ch of puzzle.skeleton) box.append(tile(ch));
    return;
  }
  const original = puzzle.answer.toUpperCase();
  for (const ch of original) {
    if (ch === ' ') box.append(tile('', 'space'));
    else if (isVowel(ch)) box.append(tile('?', 'gap'));
    else box.append(tile(ch));
  }
}

/** On a solved round the stolen vowels fly back in, gold. */
export function renderRecovered(answer) {
  const box = $('skeleton');
  box.replaceChildren();
  for (const ch of answer.toUpperCase()) {
    box.append(ch === ' ' ? tile('', 'space') : tile(ch, isVowel(ch) ? 'vowel' : 'solved'));
  }
}

export function renderHud(s) {
  $('hud-score').textContent = String(s.score);
  $('hud-streak').textContent = s.streak > 1 ? `${s.streak} 🔥` : String(s.streak);
  $('hud-lives').textContent = '♥'.repeat(Math.max(0, s.lives)) + '♡'.repeat(Math.max(0, 3 - s.lives));
  $('hud-round').textContent = `${s.round + 1}/${ROUND_COUNT}`;
}

export function renderTimer(secondsLeft) {
  const fill = $('timer-fill');
  fill.style.width = `${(secondsLeft / ROUND_SECONDS) * 100}%`;
  fill.classList.toggle('low', secondsLeft <= 6);
  $('timer-text').textContent = `${Math.ceil(secondsLeft)}s`;
}

export function renderRound(s, puzzle) {
  renderHud(s);
  renderTimer(s.secondsLeft);
  renderSkeleton(puzzle);
  $('stage-name').textContent = STAGES[puzzle.stage - 1].name;
  $('hint-line').innerHTML = '&nbsp;';
  setFeedback('', '');
  const input = $('answer');
  input.value = '';
  input.disabled = false;
  input.focus();
}

export function setFeedback(text, kind) {
  const el = $('feedback');
  el.textContent = text || ' ';
  el.className = `feedback ${kind}`.trim();
}

export function showHint(hint, auto) {
  const nth = ['1st', '2nd', '3rd'][hint.position - 1] || `${hint.position}th`;
  $('hint-line').textContent = `${auto ? 'Wrong! ' : ''}Hint: the first vowel is ${hint.vowel} (${nth} letter). Half points this round.`;
}

export function shake() {
  const form = $('answer-form');
  form.classList.remove('shake');
  void form.offsetWidth;
  form.classList.add('shake');
}

export function scorePop(total) {
  const pop = document.createElement('span');
  pop.className = 'pop';
  pop.textContent = `+${total}`;
  $('hud-score').append(pop);
  setTimeout(() => pop.remove(), 1200);
}

export function lockInput() { $('answer').disabled = true; }

export function renderEnd(result, deck, solvedFlags) {
  $('end-title').textContent = result.won ? 'Heist complete!' : 'Busted!';
  $('end-sub').textContent = result.won ? 'You made it through all 10 rounds.' : 'You ran out of lives.';
  $('end-score').textContent = String(result.score);
  $('end-streak').textContent = String(result.bestStreak);
  $('end-words').textContent = `${result.recovered}/${ROUND_COUNT}`;
  const list = $('end-list');
  list.replaceChildren();
  deck.forEach((p, i) => {
    if (solvedFlags[i] === undefined) return;
    const li = document.createElement('li');
    li.className = solvedFlags[i] ? 'hit' : 'miss';
    li.textContent = `${solvedFlags[i] ? '✓' : '✗'} ${p.answer.toUpperCase()}`;
    list.append(li);
  });
}

export { FEEDBACK_PAUSE_MS };
