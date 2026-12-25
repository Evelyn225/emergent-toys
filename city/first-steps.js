// ===== the first few minutes: one pointer at a time at the top of the screen, gone once you've done it. Only for a
// new game (spawn-points.js starts them; the pause menu can bring them back), and never in your way: each one ticks
// itself off whenever you happen to do it, and the help-line setting hides them with the rest.
let firstSteps = null; // { at: which one, x, y, a: where you were when it came up } or null: done, or an old save
const FIRST_STEPS = [
  { text: () => CONTROLLER.active ? 'Left stick to walk, right stick to look around.' : TOUCH ? 'Left thumb to walk, drag on the right to look around.' : 'W A S D to walk, move the mouse to look around. Click the city if the mouse does nothing.',
    done: s => mapDistance({ x: px, y: py }, s) > 2.5 },
  { text: s => s.home ? `This is your room, and the rent's paid for the week. The way out is the blue door: ${CONTROLLER.active ? 'X' : TOUCH ? 'the big yellow button' : 'E'} does whatever the yellow prompt says.` : `Walk up to a door, a person or a parked car: ${CONTROLLER.active ? 'X' : TOUCH ? 'the big yellow button' : 'E'} does whatever the yellow prompt says.`,
    done: s => s.home ? mode === 'walk' : mode !== 'walk' || panelOpen() || s.used },
  { text: () => `Open the map (${CONTROLLER.active ? 'View' : TOUCH ? 'Map' : 'M'}) and pick somewhere under "Things to do". Set a waypoint and follow it.`,
    done: () => bigMapOpen() || !!mapWaypoint },
  { text: () => `Make some money or spend some: play an arcade cabinet, or work a shift at the counter of a diner, bar or shop${TOUCH ? '' : CONTROLLER.active ? ' (Y for actions)' : ' (J)'}.`,
    done: () => !!game },
];
const firstStepsOn = () => !!firstSteps && settings.help && !freecam;
const firstStepText = () => `FIRST STEPS ${firstSteps.at + 1}/${FIRST_STEPS.length}: ${FIRST_STEPS[firstSteps.at].text(firstSteps)}`;
const firstStepAt = at => ({ at, x: px, y: py, home: mode === 'room' && room?.kind === 'rentroom' }); // (home: it came up in the room you start out in, rented-room.js)
function firstStepsAgain() { firstSteps = firstStepAt(0); }
const firstStepsSave = () => firstSteps ? firstSteps.at : -1;
function firstStepsLoad(at) { firstSteps = Number.isInteger(at) && at >= 0 && at < FIRST_STEPS.length ? firstStepAt(at) : null; }
function stepFirstSteps() {
  if (!firstSteps || !FIRST_STEPS[firstSteps.at].done(firstSteps)) return;
  const at = firstSteps.at + 1;
  if (at < FIRST_STEPS.length) { firstSteps = firstStepAt(at); return; }
  firstSteps = null; say('That\'s the basics. Everything else is under Controls in the pause menu.', 5);
}
