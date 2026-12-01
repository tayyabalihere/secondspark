import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword, verifyPassword, canRecruit } from './rules';
import { portfolioUrlInput } from './inputs';
test('portfolio URLs permit optional web links and reject executable schemes and credentials', () => {
  assert.equal(portfolioUrlInput.parse(undefined), '');
  assert.equal(portfolioUrlInput.parse(' https://github.com/student '), 'https://github.com/student');
  assert.equal(portfolioUrlInput.safeParse('http://portfolio.example').success, true);
  for (const url of ['javascript:alert(1)', 'data:text/html,test', 'ftp://example.com', 'https://user:password@example.com', 'not-a-url']) assert.equal(portfolioUrlInput.safeParse(url).success, false);
});
test('password verification accepts only the correct password and uses unique salts', () => {
  const hash = hashPassword('Owner123!');
  assert.equal(verifyPassword('Owner123!', hash), true);
  assert.equal(verifyPassword('wrong', hash), false);
  assert.notEqual(hash, hashPassword('Owner123!'));
});
test('completed, closed and full projects cannot recruit', () => {
  const p = { status: 'ACTIVE', recruiting: true, capacity: 2 };
  assert.equal(canRecruit(p, 1), true);
  assert.equal(canRecruit(p, 2), false);
  assert.equal(canRecruit({ ...p, status: 'COMPLETED' }, 1), false);
  assert.equal(canRecruit({ ...p, recruiting: false }, 1), false);
});
