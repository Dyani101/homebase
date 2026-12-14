import { formatDate } from './domain';

const currencyFormatter = new Intl.NumberFormat('en', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 2
});

export function formatCurrency(amount: number): string {
  return currencyFormatter.format(amount);
}

export { formatDate };
