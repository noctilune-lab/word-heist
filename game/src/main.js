// Entry point: wires the session to the DOM, keyboard and timer loop. ?seed=N replays a run;
// ?shot=howto|play|end (see screenshot-states.js) puts the real app into a state for screenshots.
import { createSession } from './game-session.js';
import * as view from './ui-view.js';
import { applyShotState } from './screenshot-states.js';

const params = new URLSearchParams(location.search);
const seedParam = params.get('seed');
const session = createSession(seedParam === null ? undefined : Number(seedParam));
const solvedFlags = [];
window.vowelHeist = session; // handy for headless play-through tests

const input = document.getElementById('answer');
let lastFrame = 0;
let pending = null;

function afterPause() {
  clearTimeout(pending);
  if (params.get('shot') === 'play') return; // hold the feedback frame for the screenshot
  pending = setTimeout(() => session.advance(), view.FEEDBACK_PAUSE_MS);
}

session.on('round', (s) => view.renderRound(s, session.current()));
session.on('tick', (s) => view.renderTimer(s.secondsLeft));
session.on('hint', ({ hint, auto }) => view.showHint(hint, auto));
session.on('correct', ({ points, answer, session: s }) => {
  solvedFlags[s.round] = true;
  view.renderRecovered(answer);
  view.renderHud(s);
  view.scorePop(points.total);
  const bonus = points.streakBonus ? ` · streak +${points.streakBonus}` : '';
  view.setFeedback(`Recovered! ${points.base} base + ${points.speed} speed${bonus}`, 'good');
  view.lockInput();
  afterPause();
});
session.on('wrong', ({ lives, session: s }) => {
  view.renderHud(s);
  view.shake();
  view.setFeedback(lives > 0 ? `Not it — ${lives} ${lives === 1 ? 'life' : 'lives'} left. Streak reset.` : 'No lives left!', 'bad');
  input.select();
});
session.on('reveal', ({ answer }) => {
  solvedFlags[session.state.round] = false;
  view.setFeedback(`The word was ${answer.toUpperCase()}`, 'bad');
  view.lockInput();
  afterPause();
});
session.on('timeout', ({ answer, session: s }) => {
  solvedFlags[s.round] = false;
  view.renderHud(s);
  view.shake();
  view.setFeedback(`Time's up! It was ${answer.toUpperCase()}`, 'bad');
  view.lockInput();
  afterPause();
});
session.on('end', (result) => {
  view.renderEnd(result, session.state.deck, solvedFlags);
  view.showScreen('end');
});

function startRun() {
  clearTimeout(pending);
  solvedFlags.length = 0;
  view.showScreen('play');
  session.startRun();
}

document.getElementById('btn-start').addEventListener('click', startRun);
document.getElementById('btn-again').addEventListener('click', startRun);
document.getElementById('answer-form').addEventListener('submit', (e) => {
  e.preventDefault();
  session.submit(input.value);
});
document.addEventListener('keydown', (e) => {
  const s = session.state;
  if (e.key === 'Enter' && (s.phase === 'idle' || s.phase === 'over') && !e.repeat) { e.preventDefault(); startRun(); return; }
  // H cannot be the hint key: HAPPY, HARBOR... start with H and must stay typeable. Tab is the hint key.
  if (s.phase === 'playing' && e.key === 'Tab') { e.preventDefault(); session.useHint(); }
});
document.getElementById('btn-hint').addEventListener('click', () => { session.useHint(); input.focus(); });

function frame(now) {
  if (lastFrame) session.tick(Math.min(0.25, (now - lastFrame) / 1000));
  lastFrame = now;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

applyShotState(params.get('shot'), { session, view, startRun, input });
