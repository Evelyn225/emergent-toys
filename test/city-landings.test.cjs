'use strict';
// The landings as data (city/landings.js): the same every time, doors that don't overlap, and what knocking gets you.
const test = require('node:test'), assert = require('node:assert/strict');
const { loadCity } = require('./helpers/load-city.cjs');
const { ev } = loadCity(), js = code => JSON.parse(ev(`JSON.stringify(${code})`));

test('a landing is the same each time, and another floor or building is not', () => {
  for (const kind of js('Object.keys(LANDINGS)')) {
    const at = (site, floor) => js(`landingDoors('${kind}',${site},${floor})`);
    assert.deepEqual(at(900, 3), at(900, 3));
    const looks = new Set(Array.from({ length: 12 }, (_, k) => JSON.stringify(at(900 + k * 13, 3).map(d => [d.mat, d.left])))); assert.ok(looks.size > 6, `${kind}: ${looks.size}`);
  }
});
test('doors are numbered for their floor, once each, and fit between the lift and the window', () => {
  for (const kind of js('Object.keys(LANDINGS)')) {
    const doors = js(`landingDoors('${kind}',42,11)`), len = ev(`LANDINGS['${kind}'].len`);
    assert.equal(new Set(doors.map(d => d.name)).size, doors.length); assert.ok(doors.every(d => d.name.startsWith('12')));
    for (const side of [-1, 1]) {
      const row = doors.filter(d => d.side === side).sort((a, b) => a.y - b.y);
      assert.ok(row[0].y - row[0].w / 2 > 2.4 && row.at(-1).y + row.at(-1).w / 2 < len + 0.9, kind);
      row.slice(1).forEach((d, k) => assert.ok(d.y - row[k].y > d.w + 0.6, kind));
    }
  }
});
test('knocking: nobody in is no answer, somebody in says something, and at night it is about the time', () => {
  const r = js(`(()=>{const o={in:new Set(),night:new Set(),bad:0};for(let s=0;s<300;s++){for(const h of [13,2]){const home=landingIn(s,3,1,5,h),says=landingAnswer('tower',s,3,1,5,h,0);
    if(!says||home===(says==='No answer.'))o.bad++;if(home)o[h===2?'night':'in'].add(says);}}return{bad:o.bad,in:[...o.in],night:[...o.night]};})()`);
  assert.equal(r.bad, 0); assert.ok(r.in.length > 6); assert.ok(r.in.includes('"Deliveries go to the desk."')); assert.ok(r.night.includes('"Go to bed."') && !r.night.includes('"Wrong door."'));
});
test('typing a floor goes as soon as it can only mean one', () => {
  assert.deepEqual(js("liftType('','4',8)"), ['', 3]);
  assert.deepEqual(js("liftType('','1',12)"), ['1', null]); assert.deepEqual(js("liftType('1','2',12)"), ['', 11]);
  assert.deepEqual(js("liftType('1','9',12)"), ['', 8]); assert.deepEqual(js("liftType('','0',12)"), ['', null]); assert.deepEqual(js("liftType('','2',12)"), ['', 1]);
});
