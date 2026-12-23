/**
 * Monetary precision utilities using integer cents.
 * Avoids IEEE 754 binary floating-point drift on balances, taxes, charges, and settlements.
 */

export function toCents(amount: number | string | null | undefined): number {
  if (amount === null || amount === undefined || amount === '') return 0
  if (typeof amount === 'number') {
    if (!Number.isFinite(amount)) return 0
    return Math.round(amount * 100)
  }
  const normalized = amount.replace(/[^0-9.-]/g, '').trim()
  if (!normalized) return 0
  const negative = normalized.startsWith('-')
  const unsigned = negative ? normalized.slice(1) : normalized
  const [wholePart = '0', fracPart = ''] = unsigned.split('.')
  const whole = parseInt(wholePart || '0', 10) || 0
  const paddedFrac = (fracPart + '000').slice(0, 3)
  const twoDigits = parseInt(paddedFrac.slice(0, 2), 10) || 0
  const thirdDigit = parseInt(paddedFrac[2] || '0', 10) || 0
  const cents = whole * 100 + twoDigits + (thirdDigit >= 5 ? 1 : 0)
  return negative ? -cents : cents
}

export function fromCents(cents: number): number {
  if (!Number.isFinite(cents)) return 0
  return Math.round(cents) / 100
}

export function sumCents(amounts: Array<number | string | null | undefined>): number {
  return amounts.reduce<number>((acc, val) => acc + toCents(val), 0)
}

export function addMoney(a: number | string, b: number | string): number {
  return fromCents(toCents(a) + toCents(b))
}

export function subtractMoney(a: number | string, b: number | string): number {
  return fromCents(toCents(a) - toCents(b))
}

export function formatMoney(amount: number | string | null | undefined, currency = 'USD'): string {
  const value = fromCents(toCents(amount))
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value)
  } catch {
    return `$${value.toFixed(2)}`
  }
}

export function createIdempotencyKey(prefix = 'idem'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}
