// The Play listing's banner is drawn from the store text by make-feature-graphic.mjs each time the listing is sent.
// This draws it the same way, so a change that breaks it, or a title or description too long for it, fails here first.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { makeFeatureGraphic } from '../packaging/store/make-feature-graphic.mjs';

const text = name => fs.readFileSync(new URL(`../packaging/store/text/${name}`, import.meta.url), 'utf8').trim();

test('the feature graphic shows the store title and short description, fitted in 1024 × 500', async () => {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'feature-graphic-')), 'feature-graphic.png');
  const shown = await makeFeatureGraphic(out);
  assert.deepEqual(shown, { title: text('title.txt'), tagline: text('short-description.txt'), fits: true });
  const png = fs.readFileSync(out);
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1024, 500]);
});
