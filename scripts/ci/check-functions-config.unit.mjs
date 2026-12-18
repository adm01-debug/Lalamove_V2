import test from 'node:test';
import assert from 'node:assert/strict';

import { edgesSemBloco } from './check-functions-config.mjs';

test('toda edge de supabase/functions tem bloco [functions.<nome>] no config.toml', () => {
  assert.deepEqual(edgesSemBloco(), []);
});
