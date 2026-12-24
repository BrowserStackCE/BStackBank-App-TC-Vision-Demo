import type { Transaction } from '@/types';

export type TypeFilter = 'All' | 'Credit' | 'Debit' | 'Transfer' | 'Payment';

export const ALL_PEOPLE = 'All people';

/** People you have sent money to or received money from, A to Z, without repeats. */
export function getPeople(transactions: Transaction[]): string[] {
  const names = new Set<string>();
  for (const tx of transactions) {
    const name = tx.merchant.trim();
    if (tx.category === 'Transfer' && name) names.add(name);
  }
  return [...names].sort((a, b) => a.localeCompare(b));
}

/** Applies the type chip and the person dropdown together. */
export function filterTransactions(transactions: Transaction[], type: TypeFilter, person: string): Transaction[] {
  return transactions.filter((tx) => {
    if (person !== ALL_PEOPLE && tx.merchant.trim() !== person) return false;
    if (type === 'All') return true;
    if (type === 'Credit') return tx.type === 'credit';
    if (type === 'Debit') return tx.type === 'debit';
    return tx.category === type;
  });
}
