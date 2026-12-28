'use strict';
// Nearly all of the browser suite is ASCII City's, and it takes four runners half an hour. A pull request that can't
// affect ASCII City skips those tests and runs the rest on one runner. Pushes to main always run everything.
//   node test/helpers/browser-scope.cjs plan     what .github/workflows/test.yml should run, as step outputs
//   node test/helpers/browser-scope.cjs rest     the browser tests that aren't ASCII City's
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

// What is known to have nothing to do with ASCII City. Everything else counts as if it did, new files included, so only
// add something here once ASCII City doesn't load it. (One of its tests opens the desktop, so os/ and the desktop's
// pages stay out, and so does anything in here that decides which tests run.)
const SEPARATE = [
  /^(?!ascii-city|index|sleep-os)[\w-]+\.html$/, // the other toys' pages
  /^(corridor|island|dream-slope)\//,
  /^images\/previews\//,
  /^(api\/[\w-]+\.js|server\.cjs)$/, // the browser suite opens pages from disk, with no server
  /^test\/(?!.*city)[\w-]+\.test\.cjs$/, // npm test runs these, whatever changed
  /^[\w-]+\.md$/,
];
const affectsCity = files => !files.length || files.some(f => !SEPARATE.some(r => r.test(f)));

const BROWSER = path.join(__dirname, '../browser');
const rest = () => fs.readdirSync(BROWSER).filter(f => f.endsWith('.browser.test.cjs') && !fs.readFileSync(path.join(BROWSER, f), 'utf8').includes('ascii-city')).map(f => `test/browser/${f}`);

function changed() {
  if (process.env.GITHUB_EVENT_NAME !== 'pull_request') return []; // (nothing to go by: run it all)
  // a pull request is checked out as its merge into the base branch, which is that commit's first parent
  return execFileSync('git', ['diff', '--name-only', '--no-renames', 'HEAD^1', 'HEAD'], { encoding: 'utf8' }).split('\n').filter(Boolean);
}

if (require.main === module) {
  if (process.argv[2] === 'rest') console.log(rest().join('\n'));
  else {
    const files = changed(), city = affectsCity(files);
    console.error(city ? 'Running every browser test' : `Skipping ASCII City's browser tests: nothing here affects it\n${files.join('\n')}`);
    console.log(`city=${city}\nparts=${JSON.stringify(city ? ['1/4', '2/4', '3/4', '4/4'] : ['all but ASCII City'])}`);
  }
}

module.exports = { affectsCity, rest };
