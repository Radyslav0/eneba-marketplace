import assert from 'node:assert/strict'
import { test } from 'node:test'
import { confirmPasswordError } from '../src/lib/confirmPassword.ts'

const PASSWORD = 'violet harbor lantern 91'

test('matching passwords pass', () => {
  assert.equal(confirmPasswordError(PASSWORD, PASSWORD), undefined)
})

test('a missing confirmation is reported', () => {
  assert.equal(confirmPasswordError(PASSWORD, ''), 'Please type your password again.')
})

test('different passwords are reported', () => {
  assert.equal(confirmPasswordError(PASSWORD, 'violet harbor lantern 92'), "Passwords don't match.")
})

test('comparison is exact: case, spaces and lookalike characters count', () => {
  assert.equal(confirmPasswordError(PASSWORD, PASSWORD.toUpperCase()), "Passwords don't match.")
  assert.equal(confirmPasswordError(PASSWORD, `${PASSWORD} `), "Passwords don't match.") // trailing space
  assert.equal(confirmPasswordError(PASSWORD, ` ${PASSWORD}`), "Passwords don't match.")
  assert.equal(confirmPasswordError('café-violet-harbor', 'café-violet-harbor'), "Passwords don't match.") // é vs e + combining accent
})

test('an empty password is left to the password field', () => {
  assert.equal(confirmPasswordError('', ''), undefined)
  assert.equal(confirmPasswordError('', 'something'), undefined)
})
