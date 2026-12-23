'use strict';
// p.evaluate(rideLift) puts window.rideLift in the page. From a lobby, at the lift's doors: call it, get in, go up and
// step out, as E and walking do. From the roof: the same, down. step: advances the game by 0.05s (the lift alone, unless
// a test needs the rest of the city's clock too). Returns the prompts along the way.
module.exports = () => {
  window.rideLift = (step = () => { T += 0.05; stepLift(0.05); }) => {
    const said = [promptText()], until = (what, ok) => { let n = 0; while (!ok()) { if (n++ > 400) throw Error('the lift never ' + what); step(); } };
    if (mode === 'room') { interact(); until('came', () => room.liftCar.st === 'open'); }
    interact(); until('let you in', () => room?.kind === 'lift' && mode === 'room' && !liftStroll); // (E walks you in)
    said.push(promptText()); liftGo(room.car.pos ? 0 : room.car.n); // (E opens the buttons; this presses the other end's)
    until('went', () => room.car.st === 'moving'); until('arrived', () => room.car.st === 'open');
    for (let n = 0; n < 60 && room?.kind === 'lift' && mode === 'room'; n++) { step(); if (room?.kind === 'lift') move(0, 0.08); }
    return said;
  };
};
