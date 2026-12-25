export const supportedCurrencies = ['INR', 'USD', 'EUR', 'GBP', 'CAD', 'AUD'] as const
export type SupportedCurrency = (typeof supportedCurrencies)[number]

const localeByCurrency: Record<SupportedCurrency, string> = {
  INR: 'en-IN',
  USD: 'en-US',
  EUR: 'en-IE',
  GBP: 'en-GB',
  CAD: 'en-CA',
  AUD: 'en-AU',
}

export function isSupportedCurrency(value: string): value is SupportedCurrency {
  return supportedCurrencies.some((currency) => currency === value)
}

export function formatCurrency(value: number | string, currency: SupportedCurrency) {
  return new Intl.NumberFormat(localeByCurrency[currency], {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(Number(value))
}

export function formatCompactCurrency(value: number | string, currency: SupportedCurrency) {
  return new Intl.NumberFormat(localeByCurrency[currency], {
    style: 'currency',
    currency,
    notation: 'compact',
    maximumSignificantDigits: 3,
  }).format(Number(value))
}
