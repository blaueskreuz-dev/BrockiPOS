# Returns and cancellations

## Returns

POSNext only allows returns against an original invoice. Brockis sell single second-hand items and customers rarely keep their receipt, so this was replaced by a simple return, the cashier picks a category and enters the refunded price. Essentially jsut creating a new "negative invoice".

1. "Return" in the action panel shows all items with "Allow Returns" enabled (custom field on Item).
2. Tapping an item opens the price keypad. Each price adds one returned line.
3. "Complete Return" creates a return invoice and opens the cash drawer.

- The refund is always paid out with the POS Profile's default payment method, to the POS Profile's default customer. Both must be set, otherwise the return is refused.
- Returns also work offline and are sent to the server later, like sales.
- The return belongs to the current shift and reduces its revenue.

## Expense payouts

Expense payouts are used for small expenses of the Brocki (Spesen), for example when someone bought something for the shop. It is booked as a return invoice, so it works offline and lowers the expected amount of the default payment method and the revenue like a return.

1. "Expense Payout" opens the amount keypad.
2. "Pay out" creates the return invoice with one line of the POS Profile's "Expense Item", opens the cash drawer and prints the receipt.

- ERPNext needs an item on every invoice. The Expense Item decides the booking, its income account and its Item Group's tax template. It should be a non-stock item in its own Item Group that is not one of the POS Profile's item groups, so it never shows up as a button.
- Without an Expense Item on the POS Profile the button is hidden.
- The invoice is marked as an expense payout, so its receipt and reprints show "Spesenausgabe" instead of "Ihre Retoure:".
- Like returns, it is paid out with the default payment method.

## Cancelling an invoice

"Cancel Invoice" in the action panel cancels a sale that was booked by mistake.

1. Type the invoice number (or part of it) on the keypad. Only invoices of the current shift are found.
2. Select the invoice and confirm.

The invoice is cancelled in ERPNext, which reverses everything. The sale no longer appears in the shift. Its receipt is then printed with "Bon-Storno" at the top. Cancelling needs a connection to the server. Cashiers don't need any extra rights for it.

Offline invoices that have not been sent to the server yet can't be changed or deleted. They have to sync first and can then be cancelled. (TODO: Add option to cancel invoices there)
