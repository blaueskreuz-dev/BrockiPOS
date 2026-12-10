# Shifts

POSNext expects a cashier to open a shift, sell, count the cash and close the shift. Blaues Kreuz Brockis don't work like that, the cash is not counted after every shift, it is just taken out of the register, the counting is done whenever it suits the Brocki. BrockiPOS therefore keeps ERPNext's shift documents (POS Opening Shift and POS Closing Shift), but cashiers never close a shift themselves.

- A shift is opened in the POS when there is none.
- Every shift is closed automatically at midnight.
- The cash is counted later in the desk, on the closed shift.

```mermaid
%%{init: {"flowchart": {"nodeSpacing": 80, "rankSpacing": 80}}}%%
flowchart TD
    Start(( )) -->|POS starts without a shift| Open[Open]
    Open -->|Midnight, expected amounts| Closed[Closed]
    Closed -->|#quot;Count Cash#quot; in the desk| Counted[Counted]
    Closed -.- LateSync[Late syncs recalculate the expected amounts]
    Counted -.- Correct[The count can be corrected the same way]
    classDef note stroke-dasharray: 4 4, font-style: italic
    class LateSync,Correct note
```

## Opening

When the POS starts without an open shift, it asks to open one. Things the cash register needs for the whole day are loaded with the shift and kept locally, the receipt logo, address and VAT number for offline receipts, and the euro rate (see [01_currency.md](01_currency.md)).

## Closing at midnight

There is no button to close a shift. Every night at midnight, all shifts that are still open from an earlier day are closed with the expected amounts. Nothing is counted at this point. If closing one shift fails, it is written to the Error Log and the other shifts are still closed. The closing shift also stores how often the cash drawer was opened manually during the shift, counted from the cash drawer log. Change given back is subtracted from the expected amount of the POS Profile's default payment method, which is the franc cash, because change is always given in francs.

An offline cash register can send invoices and cash drawer log entries after its shift was already closed. Those still belong to their original shift, and the expected amounts and the number of manual drawer opens of the closed shift are recalculated. Cash that was already counted stays as it is, even though this should NOT happen if the counting rules set are applied correctly (do not count when a cash register is offline until everything is synced).

A cash register that is left on overnight still has yesterday's shift open on the screen. The POS checks with the server whether the shift is still open whenever the window comes back to the front and whenever the connection is back. If the shift is from an earlier day, a message asks to reload the page, which starts a new shift. This prevents sales from being booked into a closed shift.

## Counting cash

The cash is counted in the desk, on the closed shift:

1. Open the POS Closing Shift and click "Count Cash".
2. Enter the counted amount for each payment method. The expected amount and the difference are shown. Enter 0 for a payment method that was not used.
3. "Save Count".

The closing shift then shows "Cash Counted", who counted and when. The count can be corrected later the same way.

## Shift statistics

"More actions" → "Shift Statistics" shows the current shift: revenue, number of sales, items sold and the revenue per item. Returns reduce the revenue but are not counted as sales or items sold. Revenue per item includes VAT and the item's share of cart discounts.
