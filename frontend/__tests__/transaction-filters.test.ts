import type { Transaction } from '@/types';
import { ALL_PEOPLE, filterTransactions, getPeople } from '@/utils/transaction-filters';

const tx = (over: Partial<Transaction>): Transaction => ({
  id: 'x',
  merchant: 'Hrishi',
  category: 'Transfer',
  date: 'Dec 8',
  amount: -50,
  type: 'debit',
  icon: 'swap-horizontal-outline',
  referenceId: 'TXN1',
  ...over,
});

const sample: Transaction[] = [
  tx({ id: '1', merchant: 'Hrishi', amount: -250 }),
  tx({ id: '2', merchant: 'James Carter', amount: -100 }),
  tx({ id: '3', merchant: 'Hrishi', amount: -50 }),
  tx({ id: '4', merchant: 'BStack User', amount: 100, type: 'credit' }),
  tx({ id: '5', merchant: 'Card Payment', category: 'Payment', amount: -20 }),
];

describe('getPeople', () => {
  it('lists each person once, A to Z, from transfers only', () => {
    expect(getPeople(sample)).toEqual(['BStack User', 'Hrishi', 'James Carter']);
  });

  it('returns nothing when there are no transfers', () => {
    expect(getPeople([tx({ category: 'Payment', merchant: 'Card Payment' })])).toEqual([]);
  });
});

describe('filterTransactions', () => {
  it('returns everything for All + All people', () => {
    expect(filterTransactions(sample, 'All', ALL_PEOPLE)).toHaveLength(5);
  });

  it('keeps only the chosen person', () => {
    const out = filterTransactions(sample, 'All', 'Hrishi');
    expect(out.map((t) => t.id)).toEqual(['1', '3']);
  });

  it('combines person with the type chip', () => {
    expect(filterTransactions(sample, 'Credit', 'Hrishi')).toEqual([]);
    expect(filterTransactions(sample, 'Credit', 'BStack User').map((t) => t.id)).toEqual(['4']);
  });

  it('still filters by type alone', () => {
    expect(filterTransactions(sample, 'Payment', ALL_PEOPLE).map((t) => t.id)).toEqual(['5']);
    expect(filterTransactions(sample, 'Debit', ALL_PEOPLE)).toHaveLength(4);
  });
});
