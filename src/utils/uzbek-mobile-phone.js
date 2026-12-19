export const UZBEK_MOBILE_PHONE_ERROR = "O'zbekistonning mavjud mobil operator kodini kiriting (masalan: 90, 91, 93, 94, 95, 97, 99, 88, 77, 50, 33, 20)"

const validOperatorCodes = new Set([
  '20', '33', '50', '55', '77', '88', '90',
  '91', '93', '94', '95', '97', '98', '99',
])

function getNationalDigits(value) {
  const input = String(value || '').trim()
  const digits = input.replace(/\D/g, '')
  if (digits.startsWith('998') && (digits.length > 9 || input.startsWith('+'))) {
    return digits.slice(3)
  }
  if (digits.length === 10 && digits.startsWith('0')) return digits.slice(1)
  return digits
}

export function formatUzbekPhoneInput(value) {
  const input = String(value || '').trim()
  const national = getNationalDigits(input).slice(0, 9)
  if (!national) return ''

  const area = national.slice(0, 2)
  const first = national.slice(2, 5)
  const second = national.slice(5, 7)
  const third = national.slice(7, 9)
  return `+998 (${area}${area.length === 2 ? ')' : ''}${first ? ` ${first}` : ''}${second ? `-${second}` : ''}${third ? `-${third}` : ''}`
}

export function isValidUzbekMobilePhone(value) {
  const national = getNationalDigits(value)
  if (!/^\d{9}$/.test(national)) return false
  if (!validOperatorCodes.has(national.slice(0, 2))) return false

  const subscriberNumber = national.slice(2)
  return !/^(\d)\1{6}$/.test(subscriberNumber)
}

export function normalizeUzbekMobilePhone(value) {
  if (!isValidUzbekMobilePhone(value)) return ''
  return `+998${getNationalDigits(value)}`
}

export function getUzbekPhoneTelHref(value) {
  const phone = normalizeUzbekMobilePhone(value)
  return phone ? `tel:${phone}` : ''
}
