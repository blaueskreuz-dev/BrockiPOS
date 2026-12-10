# Customer display

A second screen that shows the customer the current cart and the total. Open it from the account menu ("Customer Display") or at `/pos/customer-display`, then move the window to the second monitor. On the cash registers the launcher script opens it automatically.

The POS screen sends the cart directly to the customer display inside the browser via a BrodacastChannel. No server or network is involved, so it also works offline. Both windows must run in the same browser on the same cash register. The customer display needs no login itself.

## What is shown

| State | Shown |
|---|---|
| No sale in progress | Logo and "Welcome" |
| Sale in progress | Lines, discounts and total |

The totals are calculated the same way as on the POS screen, including the rounding difference, so both screens always show the same amounts.

The cart is sent at most every 500 ms when it changes. When the POS screen is closed, reloaded or logged out, the customer display goes back to "Welcome".

The customer display only receives updates and never asks the POS screen for the current cart. A customer display opened in the middle of a sale shows "Welcome" until the cart changes the next time.
