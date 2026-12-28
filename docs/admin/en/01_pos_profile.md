# POS Profile

One POS Profile per location. All cash registers of the location share it.

| Field | What it does |
|---|---|
| Company | Name and VAT number on the receipt. |
| Customer | Every sale is booked to this customer. Required. |
| Company Address | Address on the receipt. |
| Receipt Logo (SVG) | Logo on the receipt. Empty prints the Blaues Kreuz logo. |
| More Actions PIN | 4 digits the cashier enters to open "More actions". Empty opens it without a PIN. A change applies after the POS is reloaded. |
| Applicable for Users | Cash register logins that can open a shift here. |
| Payment Methods | Payment methods at checkout. Returns are paid out with the default one. "Prefill Checkout Amount" fills in the open amount. |
| Item Groups | Categories shown in the POS, with their sub-groups. |
| Expense Item | Item for expense payouts. Put it in its own Item Group that is not on the profile. Empty hides the payout button. |
| Cash Difference Account | Account for the difference between counted and expected amounts when the closing shift is submitted. Without it, a closing shift with a difference cannot be submitted. |
| Taxes and Charges | Tax template. |
| Allow Delete Draft Invoices | Deletes leftover drafts when the shift closes. |
