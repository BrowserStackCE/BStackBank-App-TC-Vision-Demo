# Requirement: Filter transactions by person

App: BStack Bank (Android, package `com.yash.bankingapp`)
Screen: **Transactions** tab (bottom navigation)

## Why

A user who sends money to the same people often cannot quickly see what they paid one person. They want to pick a person and see only that person's transactions.

## What changes

### 1. New "person" filter (dropdown)

- A dropdown sits **below the type chips** (All, Credit, Debit, Transfer, Payment).
- Closed, it shows the current choice. Default text: **All people**.
- Tapping it opens a menu. The first option is **All people**, followed by every person the user has sent money to or received money from, **A to Z, each name once**.
- Choosing a person closes the menu and shows only that person's transactions.
- The chosen person is shown in the dropdown (highlighted) and the menu marks it with a tick.
- The person filter and the type chips **work together**. Example: person = Hrishi and chip = Debit shows only debits to Hrishi.

### 2. Result line and Clear

- When any filter is active, a line shows the count, for example `2 transactions with Hrishi` (`1 transaction with ...` when there is one).
- A **Clear** action next to it resets the chip to All and the person to All people.
- The line and Clear are not shown when no filter is active.

### 3. Empty state

- If the combination of filters matches nothing, show `No transactions with <name>`. With only a type chip active, the existing text `No transactions found` stays.

### 4. Transaction row revamp

Old row: icon, name, `category . date`, optional note in quotes, reference id (always visible), amount, and a Credit/Debit badge under the amount.

New row:

- Icon, name (one line), `category . date`, and the amount on the right with a small chevron under it.
- The **Credit / Debit badge is removed**. The amount colour and sign (+ green for credit, - red for debit) already say it.
- The note and reference id are **hidden by default**. Tapping a row **expands** it to show the note (if any) and `Ref <reference id>`. Tapping again, or opening another row, collapses it.
- Rows are vertically centred; spacing is tighter so the list looks less cluttered.

### 5. Motion

- Opening/closing the dropdown, expanding a row, and the list changing after a filter all animate smoothly (about 150 to 220 ms fades and layout moves). Nothing should jump or flicker.

## Unchanged

- The three summary cards (Total In, Total Out, Balance) and their values.
- Type chips behave as before and keep their ids.
- Data loading and the loading shimmer.

## Accessibility and test ids

| Element               | testID                                                                             | Accessibility label                          |
| --------------------- | ---------------------------------------------------------------------------------- | -------------------------------------------- |
| Person dropdown       | `person-filter`                                                                    | `Filter by person, <current choice>`         |
| Dropdown menu         | `person-menu`                                                                      |                                              |
| Person option         | `person-option-<name in lower case, spaces as dashes>`                             | `Show transactions for <name>`               |
| Result line           | `result-count`                                                                     |                                              |
| Clear                 | `clear-filters`                                                                    | `Clear all filters`                          |
| Transaction row       | `tx-row-<id>`                                                                      | `<name>, sent or received $<amount>, <date>` |
| Row name              | `tx-name-<id>`                                                                     |                                              |
| Expanded details      | `tx-details-<id>`                                                                  |                                              |
| Type chips (existing) | `filter-all`, `filter-credit`, `filter-debit`, `filter-transfer`, `filter-payment` | `Filter by <chip>`                           |

## Existing behaviour that changes (impact on existing test cases)

Any case that relied on these must be reviewed:

- The **Credit / Debit badge** on each row no longer exists. A step that checks the badge text should check the amount sign and colour instead.
- The **reference id and note are no longer visible** on the row until it is tapped. A step that reads them from the list needs one extra step: tap the row to expand it first.
- Finding a person's transactions used to need scrolling the whole list. It is now: open the person dropdown, choose the person.

## Acceptance criteria

1. The dropdown lists All people plus each counterparty once, A to Z.
2. Choosing a person shows only rows for that person; count text matches the rows shown.
3. Person + type chip combine correctly; Credit with a person who only received debits shows the empty state with the person's name.
4. Clear resets both filters and hides the result line.
5. Tapping a row shows note and reference id; tapping again hides them.
6. No Credit / Debit badge on rows; sign and colour of amounts are unchanged.
7. Summary cards are not affected by the filters.
8. All transitions are smooth, with no layout jump.
