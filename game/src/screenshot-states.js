// Puts the real, running app into a fixed state for README-style screenshots (?shot=howto|play|end&seed=1).
// It drives the same session and view code a player uses; nothing here is drawn separately.
export function applyShotState(shot, { session, startRun, input }) {
  if (!shot) return;
  if (shot === 'howto') return;
  startRun();
  const answer = () => session.current().answer;
  if (shot === 'play') {
    // Rounds 1-4 are Stage 1; solve three, then answer the fourth with a few seconds gone: streak 3, vowels flown back in.
    for (let i = 0; i < 3; i++) { session.tick(2 + i); session.submit(answer()); session.advance(); }
    session.tick(4);
    input.value = answer().toUpperCase();
    session.submit(input.value);
  }
  if (shot === 'end') {
    // A full run: two rounds run out of time (rounds 8 and 10: LETTER and SODA, so rounds 1-4 incl. DREAM match the play shot), the rest are solved at varying speeds.
    for (let i = 0; i < 10; i++) {
      if (i === 7 || i === 9) session.tick(25);
      else { session.tick(i % 4); session.submit(answer()); }
      session.advance();
    }
  }
}
