// Unit tests for the batch helpers in src/tools.ts: combinations() (cartesian
// product + input validation) and missingClassHint() (narrow missing-node
// diagnosis on queuePrompt 400s). Run: node scripts/test-batch-helpers.mjs
import { combinations, missingClassHint } from '../lib/tools.js';

let failures = 0;
function check(cond, name) {
  if (cond) console.log('ok  ' + name);
  else { failures += 1; console.error('FAIL ' + name) }
}

// --- combinations ---
const two = combinations({ a: [1, 2], b: ['x'] });
check(two.length === 2 && two[0].a === 1 && two[1].a === 2 && two[0].b === 'x', 'cartesian product order');
check(combinations({}).length === 1, 'empty sweep yields one empty combo');
check(combinations({ seed: [7, 8, 9] }).length === 3, 'single axis');
let threw = false;
try { combinations([1, 2]) } catch { threw = true }
check(threw, 'array sweep rejected');
threw = false;
try { combinations({ a: [] }) } catch { threw = true }
check(threw, 'empty value array rejected');

// --- missingClassHint ---
const wf = { '3': { class_type: 'FooNode' }, '5': { class_type: 'KSampler' } };
const known = new Set(['KSampler']);
const err = 'HTTP 400: foo prompt - Invalid class: FooNode';
const hint = missingClassHint(wf, known, err);
check(hint.includes('FooNode') && !hint.includes('KSampler'), 'hint names only the missing class');
check(hint.toLowerCase().includes('manager'), 'hint points at ComfyUI Manager');
check(missingClassHint(wf, known, 'HTTP 500: boom FooNode') === '', 'no hint on 500');
check(missingClassHint(wf, undefined, err) === '', 'no hint without object_info');
check(missingClassHint(wf, known, 'HTTP 400: bad inputs') === '', 'no hint when class not named in error');

if (failures > 0) {
  console.error(failures + ' check(s) failed');
  process.exit(1);
}
console.log('ALL BATCH HELPER TESTS PASSED');
