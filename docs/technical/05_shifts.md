# Shifts

POSNext expects a cashier to open a shift, sell, count the cash and close the shift. Blaues Kreuz Brockis don't work like that, the cash is not counted at the register, it is taken out and counted on the PC whenever it suits the Brocki. BrockiPOS therefore keeps ERPNext's shift documents (POS Opening Shift and POS Closing Shift), but separates closing a shift from counting its cash.

- A shift is opened in the POS when there is none.
- A shift is closed in the POS with "Close Shift", or automatically at midnight if the cashier forgot.
- Closing only creates a draft POS Closing Shift with the expected amounts.
- The cash is counted later in the desk, which submits the closing shift and books the difference.

```mermaid
%%{init: {"flowchart": {"nodeSpacing": 80, "rankSpacing": 80}}}%%
flowchart TD
    Start(( )) -->|POS starts without a shift| Open[Open]
    Open -->|#quot;Close Shift#quot; in the POS, or midnight| Draft[Closed, draft]
    Draft -->|#quot;Count Cash#quot; in the desk, submit| Counted[Counted and submitted]
    Draft -.- LateSync[Late syncs recalculate the expected amounts]
    Counted -.- Rebook[Late syncs or a corrected count rebook the difference]
    classDef note stroke-dasharray: 4 4, font-style: italic
    class LateSync,Rebook note
```

## Opening

When the POS starts without an open shift, it asks to open one. Things the cash register needs for the whole day are loaded with the shift and kept locally, the receipt logo, address and VAT number for offline receipts, and the euro rate (see [01_currency.md](01_currency.md)).

A shift counts as closed as soon as its closing shift exists, even while that is still a draft. The opening shift then has the status "Closed", so the POS opens a new shift on the next start, independent of whether the cash was counted.

## Closing

"More actions" → "Close Shift" closes the cashier's current shift. It needs a connection, because the closing shift is created on the server. Afterwards the POS shows the welcome screen and the next sale opens a new shift.

Every night at midnight, all shifts that are still open from an earlier day are closed the same way. If closing one shift fails, it is written to the Error Log and the other shifts are still closed.

In both cases the closing shift is only a draft with the expected amounts, nothing is counted or booked. It also stores how often the cash drawer was opened manually during the shift, counted from the cash drawer log. Change given back is subtracted from the expected amount of the POS Profile's default payment method, which is the franc cash, because change is always given in francs.

An offline cash register can send invoices and cash drawer log entries after its shift was already closed. Those still belong to their original shift, and the expected amounts and the number of manual drawer opens of the closing shift are recalculated, whether it is a draft or already submitted. Cash that was already counted stays as it is, even though this should NOT happen if the counting rules set are applied correctly (do not count when a cash register is offline until everything is synced).

A cash register that is left on overnight still has yesterday's shift open on the screen. The POS checks with the server whether the shift is still open whenever the window comes back to the front and whenever the connection is back. If the shift is from an earlier day, a message asks to reload the page, which starts a new shift. This prevents sales from being booked into a closed shift.

## Counting cash and booking the difference

The cash is counted in the desk, on the draft closing shift:

1. Open the POS Closing Shift and click "Count Cash".
2. Enter the counted amount for each payment method. The expected amount and the difference are shown. Enter 0 for a payment method that was not used.
3. "Save Count and Submit" asks for confirmation, then saves the count and submits the closing shift in one step. There is no way to only save a count: a counted shift is final, so it never stays an editable draft.

Euro cash is counted in euros. The closing shift keeps the euro rate of the day the shift opened, the same rate the POS uses for the whole shift. The expected euro amount is the sum of the euros paid as stored on the payments. Older payments without it are calculated back from francs and rounded to whole 5 € notes, because only notes are accepted (see [01_currency.md](01_currency.md)). The counted euros are converted to francs with that rate, so the difference and its booking stay in francs and are 0 when the euros match.

A closing shift can only be submitted once it is counted. On submit, the difference per payment method is booked with a Journal Entry between the account the shift's invoices used for that payment method and the POS Profile's "Cash Difference Account". A shift without invoices for that payment method uses the account of the profile's latest invoice, so per-location accounts set on submit of the invoices are respected. Only the difference account gets the profile's cost center, balance sheet accounts get none. The Journal Entry is linked on the closing shift. The closing shift then shows "Cash Counted", who counted and when.

Once a counted closing shift is submitted, the count is final: "Count Cash" is no longer offered and a changed count is rejected, so the booked difference cannot be overwritten. To correct it, cancel and amend the closing shift. When late syncs change the expected amounts, the old Journal Entry is cancelled and a new one booked. Cancelling the closing shift cancels its Journal Entry and opens the shift again.

Closing shifts that were submitted at midnight before this change, without a count, still show "Count Cash" until they are counted once.

## Shift statistics

"More actions" → "Shift Statistics" shows the current shift: revenue, number of sales, items sold and the revenue per item. Returns reduce the revenue but are not counted as sales or items sold. Revenue per item includes VAT and the item's share of cart discounts.
