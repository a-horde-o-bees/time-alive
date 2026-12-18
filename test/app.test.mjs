// Time Alive in headless Chrome: the first-run card, the count it shows, changing unit, the count ticking, the
// settings, and the birthday kept across a reload. The clock is stopped at noon UTC on 15 June 2026, so with a date
// of birth of 15 June 2000 the person has just turned 26 and every number on screen is known in advance:
//   since birth, 26 years and 12 hours = 9,496.5 days (six leap days: 2004 to 2024) = 227,916 hours
//   = 13,674,960 minutes = 820,497,600 seconds; and 12 hours of a 365-day year of life = 0.00136986 of a year.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage } from './browser.mjs';

const NOW = new Date('2026-06-15T12:00:00Z');
let server, browser;
before(async () => { server = await serve(); browser = await launch(); });
after(async () => { await browser?.close(); await server?.close(); });

const count = page => page.evaluate(() => document.getElementById('count').textContent);
const unit = page => page.evaluate(() => document.getElementById('unitword').textContent.trim());
const waitForCount = (page, text) => page.waitForFunction(t => document.getElementById('count').textContent === t, text);

async function enterBirthday(page, month, day, year) {
  const boxes = page.locator('#setupDate input');
  await boxes.nth(0).fill(month);
  await boxes.nth(1).fill(day);
  await boxes.nth(2).fill(year);
  await page.click('#setupGo');
}

test('a first visit asks for the date of birth, then counts from it', async () => {
  const { page, context, errors } = await openPage(browser, server.url, { now: NOW });
  try {
    await page.locator('#setup').waitFor({ state: 'visible' });
    assert.equal(await page.textContent('#since'), 'Set your date of birth to begin');
    assert.equal(await count(page), '0');

    await enterBirthday(page, '06', '15', '2000');
    await page.locator('#setup').waitFor({ state: 'hidden' });
    await waitForCount(page, '26.00136986');
    assert.equal(await unit(page), 'years lived');
    assert.equal(await page.textContent('#since'), 'since June 15, 2000');

    const saved = JSON.parse(await page.evaluate(() => localStorage.getItem('time-lived-v1')));
    assert.equal(saved.bday, '2000-06-15');
    assert.equal(saved.bzone, 'UTC');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('a date of birth in the future is refused', async () => {
  const { page, context, errors } = await openPage(browser, server.url, { now: NOW });
  try {
    await enterBirthday(page, '01', '01', '2030');
    assert.equal(await page.textContent('#setupErr'), 'That date is in the future.');
    assert.ok(await page.locator('#setup').isVisible());
    assert.equal(await page.evaluate(() => localStorage.getItem('time-lived-v1')), null);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('the arrow keys step through the units, and each count is right', async () => {
  const { page, context, errors } = await openPage(browser, server.url, { now: NOW });
  try {
    await enterBirthday(page, '06', '15', '2000');
    await waitForCount(page, '26.00136986');
    await page.focus('#stage');
    for (const [word, text] of [['days lived', '9,496.500000'], ['hours lived', '227,916.0000'],
      ['minutes lived', '13,674,960.00'], ['seconds lived', '820,497,600']]) {
      await page.keyboard.press('ArrowRight');
      await waitForCount(page, text);
      assert.equal(await unit(page), word);
    }
    await page.keyboard.press('ArrowLeft');
    await waitForCount(page, '13,674,960.00');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('the count keeps ticking as time passes', async () => {
  const { page, context, errors } = await openPage(browser, server.url, { now: NOW });
  try {
    await enterBirthday(page, '06', '15', '2000');
    await page.focus('#stage');
    for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
    await waitForCount(page, '820,497,600');
    await page.clock.setFixedTime(new Date(+NOW + 61_000));
    await waitForCount(page, '820,497,661');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('the birthday is kept across a reload, and the settings show it', async () => {
  const { page, context, errors } = await openPage(browser, server.url, { now: NOW });
  try {
    await enterBirthday(page, '06', '15', '2000');
    await waitForCount(page, '26.00136986');
    await page.reload();
    await waitForCount(page, '26.00136986');
    assert.ok(await page.locator('#setup').isHidden());

    await page.click('#menuBtn');
    await page.locator('#settings').waitFor({ state: 'visible' });
    assert.deepEqual(await page.locator('#bday input').evaluateAll(els => els.map(e => e.value)), ['06', '15', '2000']);
    assert.match(await page.textContent('#appVersion'), /^\d+\.\d+\.\d+$/);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('Nested hours is offered only with a shape that fills, and is kept across a reload', async () => {
  const { page, context, errors } = await openPage(browser, server.url, { now: NOW });
  const sw = () => page.$eval('#nested', b => [b.disabled, b.getAttribute('aria-checked')]);
  try {
    await enterBirthday(page, '06', '15', '2000');
    await page.click('#menuBtn');
    await page.locator('#settings').waitFor({ state: 'visible' });
    // crossing off is the default shape, and an X across the outer block would cross the inner one
    assert.deepEqual(await sw(), [true, 'false']);

    await page.click('.look[data-value="draining"]');
    assert.deepEqual(await sw(), [false, 'false']);
    await page.click('#nested');
    assert.deepEqual(await sw(), [false, 'true']);

    // back to crossing off: the hours show as 24 round, and the choice waits for a shape that fills
    await page.click('.look[data-value="cross"]');
    assert.deepEqual(await sw(), [true, 'false']);
    await page.click('.look[data-value="filling"]');
    assert.deepEqual(await sw(), [false, 'true']);

    await page.reload();
    assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem('time-lived-v1'))).nested, true);
    await page.click('#menuBtn');
    assert.deepEqual(await sw(), [false, 'true']);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('Clock frame and Today label start on, turn off, and are kept across a reload', async () => {
  const { page, context, errors } = await openPage(browser, server.url, { now: NOW });
  const sw = () => page.$$eval('#clockFrame, #todayLabel', bs => bs.map(b => b.getAttribute('aria-checked')));
  try {
    await enterBirthday(page, '06', '15', '2000');
    await page.click('#menuBtn');
    await page.locator('#settings').waitFor({ state: 'visible' });
    assert.deepEqual(await sw(), ['true', 'true']);
    await page.click('#clockFrame');
    await page.click('#todayLabel');
    assert.deepEqual(await sw(), ['false', 'false']);

    await page.reload();
    const saved = JSON.parse(await page.evaluate(() => localStorage.getItem('time-lived-v1')));
    assert.deepEqual([saved.clockFrame, saved.todayLabel], [false, false]);
    await page.click('#menuBtn');
    assert.deepEqual(await sw(), ['false', 'false']);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test('the privacy policy and the not-found page are served', async () => {
  const { page, context, errors } = await openPage(browser, server.url + 'privacy');
  try {
    assert.match(await page.textContent('h1'), /privacy/i);
    const res = await page.goto(server.url + 'no-such-page');
    assert.equal(res.status(), 404);
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});
