import test from 'node:test'
import assert from 'node:assert/strict'
import {
  formatUzbekPhoneInput,
  getUzbekPhoneTelHref,
  isValidUzbekMobilePhone,
  normalizeUzbekMobilePhone,
} from './uzbek-mobile-phone.js'

test('accepts all supported Uzbekistan mobile operator prefixes', () => {
  for (const prefix of ['20', '33', '50', '55', '77', '88', '90', '91', '93', '94', '95', '97', '98', '99']) {
    assert.equal(isValidUzbekMobilePhone(`${prefix}2345678`), true, prefix)
  }
})

test('rejects unknown prefixes and obvious fake subscriber sequences', () => {
  for (const phone of [
    '872345678',
    '002345678',
    '112345678',
    '662345678',
    '900000000',
    '901111111',
  ]) {
    assert.equal(isValidUzbekMobilePhone(phone), false, phone)
  }
})

test('normalizes valid formatted and international numbers', () => {
  assert.equal(normalizeUzbekMobilePhone('+998 (90) 234-56-78'), '+998902345678')
  assert.equal(normalizeUzbekMobilePhone('998902345678'), '+998902345678')
  assert.equal(isValidUzbekMobilePhone('+998 (90) 123-45-67'), true)
  assert.equal(normalizeUzbekMobilePhone('+998 (90) 123-45-67'), '+998901234567')
  assert.equal(isValidUzbekMobilePhone('998123456'), true)
  assert.equal(formatUzbekPhoneInput('902345678'), '+998 (90) 234-56-78')
})

test('creates clean dialer links and rejects missing or invalid numbers', () => {
  assert.equal(getUzbekPhoneTelHref('+998 (90) 234-56-78'), 'tel:+998902345678')
  assert.equal(getUzbekPhoneTelHref('90 234 56 78'), 'tel:+998902345678')
  assert.equal(getUzbekPhoneTelHref(''), '')
  assert.equal(getUzbekPhoneTelHref('+998 (87) 234-56-78'), '')
})
