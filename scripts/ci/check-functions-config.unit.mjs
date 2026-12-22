import test from 'node:test';
import assert from 'node:assert/strict';

import { blocosOrfaos, edgesSemBloco } from './check-functions-config.mjs';

test('toda edge de supabase/functions tem bloco [functions.<nome>] no config.toml', () => {
  assert.deepEqual(edgesSemBloco(), []);
});

test('nenhum bloco [functions.<nome>] sobrou sem a pasta da function', () => {
  assert.deepEqual(blocosOrfaos(), []);
});
