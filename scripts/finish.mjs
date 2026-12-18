// npm run finish [-- <species,species>]: everything that has to follow a change in src/content or native/src, in the right order:
// the page, the tables for the C++ engine, the engine for the browser, the page again with it, and the tests. Stops at the first
// problem. With species it also lets pools with them live on the real engine and says what looks odd (scripts/qa.mjs). Takes a minute or two.
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { root } from './build.mjs';
const run = (what, args, show) => {
  const r = spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 }), all = (r.stdout || '') + (r.stderr || ''); if (r.status) { console.error(`${what}: went wrong\n${all.split('\n').filter(l => /not ok|rror|died|overflow|missing|changed/.test(l)).slice(0, 30).join('\n') || all.slice(-3000)}`); process.exit(1); }
  console.log(`${what}: fine`); for (const l of all.split('\n').filter(l => show?.test(l))) console.log('  ' + l.slice(0, 220));
};
const ids = process.argv[2], build = ['scripts/build.mjs'];
run('page', build); run('content', ['scripts/qa.mjs', 'content'], /^look/); run('tables for the engine', ['scripts/native/main.mjs'], /^picture/); run('engine for the browser', ['scripts/native/wasm.mjs']); run('page with it', build, /KB/);
if (ids) { await import('../src/content/index.js'); const { registries: R } = await import('../src/engine/registries.js'), homes = R.areas.all().filter(a => ids.split(',').some(id => a.fauna[id])).map(a => a.id); if (homes.length) run('pools with ' + ids, ['scripts/qa.mjs', 'check', homes.join(','), '--minutes', '10'], /look |WRONG|pools:/); }
run('tests', ['--test', 'test/**/*.test.mjs'], /^# pass/); console.log('Look at it: npm run shot -- --sw --area <area>, or /qa of npm run dev.');
