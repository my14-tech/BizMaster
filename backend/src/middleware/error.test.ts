import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JsonWebTokenError } from 'jsonwebtoken';
import { z } from 'zod';
import { getErrorStatus } from './error';

test('invalid JWT errors map to unauthorized responses', () => {
  assert.equal(getErrorStatus(new JsonWebTokenError('jwt malformed')), 401);
});

test('validation errors map to bad request responses', () => {
  const result = z.object({ name: z.string() }).safeParse({ name: 7 });
  assert.equal(result.success, false);
  if (!result.success) {
    assert.equal(getErrorStatus(result.error), 400);
  }
});

test('unknown errors remain internal server errors', () => {
  assert.equal(getErrorStatus(new Error('unexpected')), 500);
});
