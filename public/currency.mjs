export const DEFAULT_CURRENCY = 'IRT';

// Billing amounts are integer minor units. IRT is the app's code for toman.
export const currencies = {
  IRT: { label: 'تومان', digits: 0 },
  USD: { label: 'دلار آمریکا', digits: 2 },
  RUB: { label: 'روبل روسیه', digits: 2 },
  EUR: { label: 'یورو', digits: 2 }
};

export const currencyScale = code => 10 ** currencies[code].digits;

export const majorAmount = (value, currency) => value / currencyScale(currency);
