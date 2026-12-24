import { TransactionShimmer, useShimmerGate } from '@/components/shimmer';
import { BSColors } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { BankStore, Transaction } from '@/store/banking';
import { ALL_PEOPLE, filterTransactions, getPeople, TypeFilter } from '@/utils/transaction-filters';
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ScrollView, StyleSheet, Text, TouchableOpacity, View,
} from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

const FILTERS: TypeFilter[] = ['All', 'Credit', 'Debit', 'Transfer', 'Payment'];

const CATEGORY_ICONS: Record<string, string> = {
  Income: 'briefcase-outline',
  Groceries: 'cart-outline',
  Entertainment: 'tv-outline',
  Transport: 'car-outline',
  Shopping: 'bag-outline',
  'Food & Drink': 'cafe-outline',
  Transfer: 'swap-horizontal-outline',
  Payment: 'card-outline',
};

const slug = (value: string) => value.toLowerCase().replace(/\s+/g, '-');

export default function TransactionsScreen() {
  const { primaryColor, primaryBg, primaryBorder, greenMode } = useTheme();
  const [transactions, setTransactions] = useState<Transaction[]>(BankStore.getTransactions());
  const [activeFilter, setActiveFilter] = useState<TypeFilter>('All');
  const [person, setPerson] = useState(ALL_PEOPLE);
  const [personOpen, setPersonOpen] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [balance, setBalance] = useState(BankStore.getBalance());
  const [txLoading, setTxLoading] = useState(BankStore.isLoading());
  const showShimmer = useShimmerGate(txLoading);

  useEffect(() => {
    // Sync real data from API
    BankStore.sync().then(() => setTxLoading(false)).catch(() => setTxLoading(false));
    const unsub = BankStore.subscribe(() => {
      setTransactions(BankStore.getTransactions());
      setBalance(BankStore.getBalance());
    });
    return unsub;
  }, []);

  const people = useMemo(() => getPeople(transactions), [transactions]);
  const filtered = useMemo(
    () => filterTransactions(transactions, activeFilter, person),
    [transactions, activeFilter, person],
  );
  const hasFilters = activeFilter !== 'All' || person !== ALL_PEOPLE;

  const choosePerson = (name: string) => {
    setPerson(name);
    setPersonOpen(false);
    setExpandedId(null);
  };
  const resetFilters = () => {
    setActiveFilter('All');
    choosePerson(ALL_PEOPLE);
  };

  const totalCredit = transactions.filter(t => t.type === 'credit').reduce((s, t) => s + t.amount, 0);
  const totalDebit = transactions.filter(t => t.type === 'debit').reduce((s, t) => s + Math.abs(t.amount), 0);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

        <Text style={styles.pageTitle}>Transactions</Text>

        {/* Summary Cards */}
        <View style={[styles.summaryRow, greenMode && { flexDirection: "column" }]}>
          <View style={[styles.summaryCard, { backgroundColor: BSColors.successBg }]}>
            <Ionicons name="arrow-down-circle-outline" size={20} color="#059669" />
            <Text style={styles.summaryLabel}>Total In</Text>
            <Text style={[styles.summaryValue, { color: BSColors.successDark }]}>+${totalCredit.toLocaleString('en-US', { minimumFractionDigits: 2 })}</Text>
          </View>
          <View style={[styles.summaryCard, { backgroundColor: BSColors.errorBg }]}>
            <Ionicons name="arrow-up-circle-outline" size={20} color="#DC2626" />
            <Text style={styles.summaryLabel}>Total Out</Text>
            <Text style={[styles.summaryValue, { color: BSColors.errorDark }]}>-${totalDebit.toLocaleString('en-US', { minimumFractionDigits: 2 })}</Text>
          </View>
          <View style={[styles.summaryCard, { backgroundColor: primaryBg }]}>
            <Ionicons name="wallet-outline" size={20} color={primaryColor} />
            <Text style={styles.summaryLabel}>Balance</Text>
            <Text style={[styles.summaryValue, { color: primaryColor }]}>${balance.toLocaleString('en-US', { minimumFractionDigits: 2 })}</Text>
          </View>
        </View>

        {/* Type filters */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll} contentContainerStyle={{ gap: 8, paddingHorizontal: 2 }}>
          {FILTERS.map(f => (
            <TouchableOpacity key={f} style={[styles.filterChip, activeFilter === f && styles.filterChipActive]} onPress={() => setActiveFilter(f)} testID={`filter-${slug(f)}`} accessibilityLabel={`Filter by ${f}`} accessibilityRole="button" accessibilityState={{ selected: activeFilter === f }}>
              <Text style={[styles.filterChipText, activeFilter === f && styles.filterChipTextActive]}>{f}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Person filter (dropdown) */}
        <Animated.View layout={LinearTransition.duration(220)} style={styles.personWrap}>
          <TouchableOpacity
            style={[styles.personTrigger, personOpen && { borderColor: primaryColor }]}
            onPress={() => setPersonOpen(o => !o)}
            testID="person-filter"
            accessibilityLabel={`Filter by person, ${person}`}
            accessibilityRole="button"
            accessibilityState={{ expanded: personOpen }}
          >
            <Ionicons name="person-outline" size={16} color={person === ALL_PEOPLE ? BSColors.darkGray : primaryColor} />
            <Text style={[styles.personTriggerText, person !== ALL_PEOPLE && { color: primaryColor }]} numberOfLines={1}>{person}</Text>
            <Ionicons name={personOpen ? 'chevron-up' : 'chevron-down'} size={16} color={BSColors.darkGray} />
          </TouchableOpacity>
          {personOpen && (
            <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(120)} style={styles.personMenu} testID="person-menu">
              {[ALL_PEOPLE, ...people].map(name => {
                const selected = person === name;
                return (
                  <TouchableOpacity
                    key={name}
                    style={[styles.personOption, selected && { backgroundColor: primaryBg }]}
                    onPress={() => choosePerson(name)}
                    testID={`person-option-${slug(name)}`}
                    accessibilityLabel={`Show transactions for ${name}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                  >
                    <Text style={[styles.personOptionText, selected && { color: primaryColor }]}>{name}</Text>
                    {selected && <Ionicons name="checkmark" size={16} color={primaryColor} />}
                  </TouchableOpacity>
                );
              })}
            </Animated.View>
          )}
        </Animated.View>

        {hasFilters && !showShimmer && (
          <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(100)} style={styles.resultRow}>
            <Text style={styles.resultText} testID="result-count">
              {filtered.length} {filtered.length === 1 ? 'transaction' : 'transactions'}{person !== ALL_PEOPLE ? ` with ${person}` : ''}
            </Text>
            <TouchableOpacity onPress={resetFilters} testID="clear-filters" accessibilityLabel="Clear all filters" accessibilityRole="button">
              <Text style={[styles.clearText, { color: primaryColor }]}>Clear</Text>
            </TouchableOpacity>
          </Animated.View>
        )}

        {/* Transaction List */}
        {showShimmer ? (
          <TransactionShimmer />
        ) : filtered.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="receipt-outline" size={48} color={primaryBorder} />
            <Text style={styles.emptyText}>{person !== ALL_PEOPLE ? `No transactions with ${person}` : 'No transactions found'}</Text>
          </View>
        ) : (
          <Animated.View layout={LinearTransition.duration(220)} style={styles.txList}>
            {filtered.map((tx, i) => {
              const open = expandedId === tx.id;
              return (
                <Animated.View key={tx.id} entering={FadeIn.duration(180)} layout={LinearTransition.duration(220)}>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    style={[styles.txRow, i < filtered.length - 1 && styles.txBorder]}
                    onPress={() => setExpandedId(open ? null : tx.id)}
                    testID={`tx-row-${tx.id}`}
                    accessibilityLabel={`${tx.merchant}, ${tx.type === 'credit' ? 'received' : 'sent'} $${Math.abs(tx.amount).toFixed(2)}, ${tx.date}`}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: open }}
                  >
                    <View style={[styles.txIconWrap, { backgroundColor: tx.type === 'credit' ? BSColors.successBg : BSColors.bgPageAlt }]}>
                      <Ionicons
                        name={(CATEGORY_ICONS[tx.category] || tx.icon) as any}
                        size={20}
                        color={tx.type === 'credit' ? BSColors.successDark : BSColors.darkGray}
                      />
                    </View>
                    <View style={styles.txInfo}>
                      <Text style={styles.txMerchant} testID={`tx-name-${tx.id}`} numberOfLines={1}>{tx.merchant}</Text>
                      <Text style={styles.txMeta}>{tx.category} · {tx.date}</Text>
                      {open && (
                        <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(100)} style={styles.txDetails} testID={`tx-details-${tx.id}`}>
                          {tx.note ? <Text style={styles.txNote}>&quot;{tx.note}&quot;</Text> : null}
                          <Text style={styles.txRef}>Ref {tx.referenceId}</Text>
                        </Animated.View>
                      )}
                    </View>
                    <View style={styles.txRight}>
                      <Text style={[styles.txAmount, tx.amount > 0 ? styles.txCredit : styles.txDebit]}>
                        {tx.amount > 0 ? '+' : '-'}${Math.abs(tx.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </Text>
                      <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={14} color={BSColors.slate300} />
                    </View>
                  </TouchableOpacity>
                </Animated.View>
              );
            })}
          </Animated.View>
        )}

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BSColors.bgPageAlt },
  content: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 40 },
  pageTitle: { color: BSColors.textPrimary, fontSize: 22, fontFamily: 'Urbanist-Bold', marginBottom: 16 },
  summaryRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  summaryCard: { flex: 1, borderRadius: 14, padding: 12, alignItems: 'center', gap: 4 },
  summaryLabel: { color: BSColors.darkGray, fontSize: 11, fontFamily: 'Urbanist-SemiBold' },
  summaryValue: { fontSize: 12, fontFamily: 'Urbanist-ExtraBold' },
  filterScroll: { marginBottom: 12 },
  filterChip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: BSColors.white, borderWidth: 1.5, borderColor: BSColors.mediumGray },
  filterChipActive: { backgroundColor: BSColors.primary, borderColor: BSColors.primary },
  filterChipText: { color: BSColors.darkGray, fontSize: 13, fontFamily: 'Urbanist-SemiBold' },
  filterChipTextActive: { color: BSColors.white },
  personWrap: { marginBottom: 12 },
  personTrigger: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: BSColors.white, borderWidth: 1.5, borderColor: BSColors.mediumGray, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 11 },
  personTriggerText: { flex: 1, color: BSColors.textPrimary, fontSize: 13, fontFamily: 'Urbanist-SemiBold' },
  personMenu: { marginTop: 6, backgroundColor: BSColors.white, borderRadius: 14, borderWidth: 1, borderColor: BSColors.mediumGray, overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.08, shadowRadius: 10, elevation: 3 },
  personOption: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 12 },
  personOptionText: { color: BSColors.textPrimary, fontSize: 13, fontFamily: 'Urbanist-SemiBold' },
  resultRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, paddingHorizontal: 2 },
  resultText: { color: BSColors.darkGray, fontSize: 12, fontFamily: 'Urbanist-SemiBold' },
  clearText: { fontSize: 12, fontFamily: 'Urbanist-Bold' },
  txList: { backgroundColor: BSColors.white, borderRadius: 16, overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 2 },
  txRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14 },
  txBorder: { borderBottomWidth: 1, borderBottomColor: BSColors.lightGray },
  txIconWrap: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  txInfo: { flex: 1, paddingRight: 8 },
  txDetails: { marginTop: 6, gap: 2 },
  txMerchant: { color: BSColors.textPrimary, fontSize: 14, fontFamily: 'Urbanist-SemiBold', marginBottom: 2 },
  txMeta: { color: BSColors.slate300, fontSize: 12 },
  txNote: { color: BSColors.darkGray, fontSize: 12, fontStyle: 'italic' },
  txRef: { color: BSColors.darkGray, fontSize: 11 },
  txRight: { alignItems: 'flex-end', gap: 6 },
  txAmount: { fontSize: 14, fontFamily: 'Urbanist-Bold' },
  txCredit: { color: BSColors.successDark },
  txDebit: { color: BSColors.errorDark },
  emptyState: { alignItems: 'center', paddingVertical: 60, gap: 12 },
  emptyText: { color: BSColors.slate300, fontSize: 15 },
});