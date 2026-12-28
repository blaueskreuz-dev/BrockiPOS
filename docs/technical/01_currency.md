# Currency and rounding

## Rounding

BrockiPOS works with CHF and always rounds to 0.05, the smallest coin. The step comes from the "Smallest Currency Fraction Value" of the currency in ERPNext, the same value ERPNext uses to round the invoice. The POS and the booked invoice therefore always end up on the same total. It is loaded when the POS starts and again after every login, before the cart can be used. The last known value is kept on the cash register, so a POS that starts offline still rounds correctly. A cash register that has never received the value uses 0.05.

Keypads only accept amounts in steps of 0.05. With 0.05 the second decimal can only be 0 or 5, all other keys are disabled.

Prices are entered in steps of 0.05, so a total only needs rounding when a percentage discount was given. The grand total is then rounded to the nearest 0.05:

| Total | Rounded | Rounding difference |
|---|---|---|
| 12.31 | 12.30 | -0.01 |
| 12.32 | 12.30 | -0.02 |
| 12.33 | 12.35 | +0.02 |
| 12.34 | 12.35 | +0.01 |

Only the grand total is rounded, single lines and VAT amounts are not. The difference is shown as its own line ("Rundungsdifferenz") in the cart, on the customer display and on the receipt.

## Euro payments

Euro payments are specific to how Blaues Kreuz Brockis work. That is why there is no setting to turn them on. As soon as a payment method has `EUR` as a separate word in its name, the euro rules apply to it.

The button of the payment method shows the euro rate. The rate is fetched once when a shift is opened and used for the whole shift, the next shift gets a new rate. It is kept on the cash register together with the shift, so it stays the same after a reload or an offline start. The rate comes from ERPNext, a manual Currency Exchange record if there is one, otherwise the ECB reference rate from the free [Frankfurter](https://frankfurter.dev) API.

Each euro payment is converted to francs as soon as it is entered, because a POS shift can only have one currency. The euros paid are kept on the payment row (`brocki_foreign_amount` on Sales Invoice Payment), so the receipt can show them, also on reprints, and the closing shift can count them. Outside the payment dialog everything is shown in francs, including the receipt. The receipt needs the franc amounts anyway, because the VAT section is calculated as a percentage of the franc amounts.

Rules in the payment dialog:

- Only euro notes can be entered, so 5 € and up in steps of 5 €. Brockis don't want coins of other currencies in the cash drawer.
- Change is always given in francs, even when paying with euros.
- The franc value of a euro payment is rounded to 0.05, so the change doesn't need another rounding difference. The payment row shows both amounts, so the rounding difference is visible. It is applied to the payment and not to the change, because ERPNext books the change as paid minus total. The cash drawer then matches the booked invoice.
- Paying exactly the euro amount shown as remaining settles the invoice exactly. There are no 0.01 CHF leftovers from the conversion.

When the cash is counted, euro cash is counted in euros, see [05_shifts.md](05_shifts.md#counting-cash-and-booking-the-difference).

## Prefill amounts in payment dialog

Payment methods can enter the remaining amount automatically when they are selected in the payment dialog (e.g. card payments, where the amount is always the full rest). There is a custom field called `prefill_checkout_amount` on the POS Profile's payment method table. Enabling it fills the remaining amount into the payment dialog keypad when the payment method is selected, and again whenever the remaining amount changes. For euro payment methods the prefilled amount is rounded up to whole 5 € notes. The first key typed replaces the prefilled amount, so the amount the customer hands over can be typed right away.
