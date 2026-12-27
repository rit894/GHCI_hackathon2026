import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const bundles = readdirSync('dist/assets').filter(name => name.endsWith('.js'));
assert.ok(bundles.length, 'Run the Vite build first');
const output = bundles.map(file => readFileSync('dist/assets/' + file, 'utf8')).join('');
assert.ok(!output.includes('btn-gate-dev'), 'Draft controls included in build');
assert.ok(!output.includes('btn-simulate-tamper'), 'Test controls included in build');
for (const file of readdirSync('lessons/reference').filter(name => name.endsWith('.json'))) {
  const lesson = JSON.parse(readFileSync('lessons/reference/' + file, 'utf8'));
  const review = lesson.structure_review ?? lesson.review;
  if (review.status !== 'approved' || review.is_dev_draft_only) {
    assert.ok(!output.includes(review.content_hash), file + ' draft included in production');
  }
}
