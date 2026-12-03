// Game session state machine: lives, streak, score, round progression and the timer.
// It never touches the DOM; ui-view.js subscribes to events through `on`.
import {
  ROUND_COUNT, ROUND_SECONDS, START_LIVES, buildDeck, checkAnswer, firstVowelHint, scoreRound
} from './vowel-heist.js';

export function createSession(seed) {
  const listeners = {};
  const emit = (name, data) => (listeners[name] || []).forEach((fn) => fn(data));
  const s = {
    deck: [], round: 0, lives: START_LIVES, score: 0, streak: 0, bestStreak: 0,
    recovered: 0, secondsLeft: ROUND_SECONDS, hinted: false, hint: null, phase: 'idle'
  };

  const current = () => s.deck[s.round];

  function startRun() {
    Object.assign(s, {
      deck: buildDeck(seed ?? Date.now()), round: 0, lives: START_LIVES, score: 0, streak: 0,
      bestStreak: 0, recovered: 0, phase: 'playing'
    });
    beginRound();
  }

  function beginRound() {
    s.secondsLeft = ROUND_SECONDS;
    s.hinted = false;
    s.hint = null;
    emit('round', s);
  }

  function endRound(solved) {
    if (s.round + 1 >= ROUND_COUNT || s.lives <= 0) return finish();
    s.round += 1;
    beginRound();
  }

  function finish() {
    s.phase = 'over';
    emit('end', { ...s, won: s.lives > 0 });
  }

  function useHint(auto = false) {
    if (s.phase !== 'playing' || s.hinted) return false;
    s.hinted = true;
    s.hint = firstVowelHint(current().answer);
    emit('hint', { hint: s.hint, auto });
    return true;
  }

  function submit(typed) {
    if (s.phase !== 'playing' || !typed.trim()) return null;
    if (checkAnswer(typed, current().answer)) {
      s.streak += 1;
      s.bestStreak = Math.max(s.bestStreak, s.streak);
      s.recovered += 1;
      const points = scoreRound({ secondsLeft: s.secondsLeft, streak: s.streak, hinted: s.hinted });
      s.score += points.total;
      s.phase = 'feedback';
      emit('correct', { points, answer: current().answer, session: s });
      return 'correct';
    }
    s.lives -= 1;
    s.streak = 0;
    emit('wrong', { lives: s.lives, session: s });
    if (s.lives <= 0) { s.phase = 'feedback'; emit('reveal', { answer: current().answer, reason: 'lives' }); return 'wrong'; }
    useHint(true); // a wrong guess reveals the one hint for this round
    return 'wrong';
  }

  /** Called by the view after the feedback pause. */
  function advance() {
    if (s.phase !== 'feedback') return;
    s.phase = 'playing';
    endRound();
  }

  function tick(dt) {
    if (s.phase !== 'playing') return;
    s.secondsLeft = Math.max(0, s.secondsLeft - dt);
    emit('tick', s);
    if (s.secondsLeft <= 0) {
      s.lives -= 1;
      s.streak = 0;
      s.phase = 'feedback';
      emit('timeout', { lives: s.lives, answer: current().answer, session: s });
    }
  }

  return { state: s, current, startRun, submit, useHint: () => useHint(false), advance, tick, on: (n, fn) => (listeners[n] ||= []).push(fn) };
}
