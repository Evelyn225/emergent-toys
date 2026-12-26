'use strict';
// Loads mothing-rules.js into a node vm. It is a classic script, so its top-level const is read back with an expression.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function loadMothing() {
  const file = path.join(__dirname, '..', '..', 'mothing-rules.js');
  const ctx = vm.createContext({ console, btoa, atob });
  vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: 'mothing-rules.js' });
  return vm.runInContext('Mothing', ctx);
}

module.exports = { loadMothing };
