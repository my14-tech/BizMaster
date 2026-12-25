import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCustomerSchema, listCustomersQuerySchema } from './customer';

test('customer input trims fields and normalizes optional contact details', () => {
  const customer = createCustomerSchema.parse({
    name: '  Alex Morgan  ',
    email: '  ALEX@EXAMPLE.COM ',
  });

  assert.equal(customer.name, 'Alex Morgan');
  assert.equal(customer.email, 'alex@example.com');
  assert.equal(customer.phone, null);
  assert.equal(customer.address, null);
});

test('customer listing defaults pagination and rejects excessive page sizes', () => {
  assert.deepEqual(listCustomersQuerySchema.parse({}), {
    page: 1,
    pageSize: 20,
  });
  assert.equal(listCustomersQuerySchema.safeParse({ pageSize: '101' }).success, false);
});
