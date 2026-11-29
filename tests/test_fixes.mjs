// Self-check for audit fixes 1-4: two-zone rule (app + simulator), zero inputs, tour keeps user data.
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
const [kit, html, soil] = process.argv.slice(2);
const require = createRequire(path.join(kit, 'package.json'));
const {chromium} = require('playwright');

// --- simulator statusOf (fix 2)
const S = await import(pathToFileURL(soil).href);
const scen = Object.keys(S.SCEN).find((k) => !(S.SCEN[k].flood > 0));
const pt = (r, top, pan) => ({r, sink: 0, ci: Array.from({length: 41}, (_, z) => (z < 15 ? top : z <= 30 ? pan : 1))});
const st = (r, pan) => S.statusOf(scen, [pt(r, 0.5, pan), pt(r, 0.5, pan), pt(r, 0.5, pan)], 0).key;
assert.equal(st(0.77, 0.6), 'merah'); assert.equal(st(0.95, 0.6), 'merah');
assert.equal(st(0.95, 1.2), 'kuning'); assert.equal(st(0.77, 1.2), 'hijau');
console.log('sim statusOf ok');

const browser = await chromium.launch({executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'});
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(pathToFileURL(html).href);
// own data: B-01 with 9.9 ha, no auto tour
await page.evaluate(() => { localStorage.clear(); localStorage.setItem('sl2_tour_seen', 'true'); });
await page.reload(); await page.waitForTimeout(500);
await page.evaluate(() => { const h = JSON.parse(localStorage.getItem('sl2_h') || 'null'); });
await page.fill('#inLuas', '9.9'); await page.click('#btnSave'); await page.waitForTimeout(300);
const before = await page.evaluate(() => localStorage.getItem('sl2_h'));
assert.ok(before.includes('9.9'));

// --- app two-zone rule (fix 1)
const status = async (air, ci, pan) => {
  await page.evaluate(([a, c, p]) => { for (const [id, v] of [['inAir', a], ['inCI', c], ['inPan', p]]) { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input')); } document.getElementById('inGenang').checked = false; }, [air, ci, pan]);
  return page.locator('#hasil .pill').first().innerText();
};
await page.evaluate(() => { document.querySelector('[data-t="ukur"]').click(); });
assert.equal(await status(34, 0.55, 0.6), 'MERAH');   // r 0.77, kering semu
assert.equal(await status(41.8, 0.55, 0.6), 'MERAH'); // r 0.95, dulu HIJAU
assert.equal(await status(41.8, 0.55, 1.2), 'KUNING');
assert.equal(await status(34, 0.55, 1.2), 'HIJAU');
console.log('app classify ok');

// --- zero inputs (fix 3)
await page.evaluate(() => { document.querySelector('[data-t="kelayakan"]').click(); const e = document.getElementById('fBog'); e.value = '0'; e.dispatchEvent(new Event('input')); });
assert.ok((await page.innerText('#feBreakdown')).includes('(0 × Rp600.000)'));
console.log('zero input ok');

// --- tour keeps user data (fix 4)
await page.click('#btnTourTop');
for (let i = 0; i < 6; i++) { await page.waitForTimeout(400); await page.click('#tourNext'); }
await page.waitForTimeout(400);
assert.equal(await page.evaluate(() => localStorage.getItem('sl2_h')), before, 'storage changed during tour');
await page.click('#tourStop'); await page.waitForTimeout(400);
assert.equal(await page.evaluate(() => localStorage.getItem('sl2_h')), before, 'storage changed after tour');
assert.ok((await page.locator('#selH option').first().innerText()).includes('9,9 ha'), 'memory not restored');
// running to the last step also restores and allows saving again
await page.click('#btnTourTop');
for (let i = 0; i < 8; i++) { await page.waitForTimeout(300); await page.click('#tourNext').catch(() => {}); }
await page.waitForTimeout(400);
assert.ok((await page.locator('#selH option').first().innerText()).includes('9,9 ha'), 'not restored at last step');
console.log('tour ok');
console.log(errors.length ? 'PAGE ERRORS:\n' + errors.join('\n') : 'NO PAGE ERRORS');
await browser.close();
