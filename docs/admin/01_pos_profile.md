# POS Profile

A POS Profile is one Brocki location. All cash registers of a location share it. Create one per location under POS Profile in the desk.

POS Profile is an ERPNext doctype. BrockiPOS adds a few fields to it and hides the ERPNext fields a Brocki doesn't need.

## Fields to set

| Field | What it does |
|---|---|
| Company | The organisation the Brocki belongs to. Its name and VAT number are printed on receipts. |
| Customer | Every sale, return and expense payout is booked to this customer, because there is no customer selection in the POS. Required. |
| Company Address | The address printed on receipts. |
| Receipt Logo (SVG) | Logo at the top of the receipt. Without one, the Blaues Kreuz logo and the profile name are printed. |
| Applicable for Users | The cash register logins that may work at this location. A login that is not listed can't open a shift here. |
| Payment Methods | The payment methods offered at checkout. Mark the payment method as default the returns are paid out with, and the closing shift subtracts the change from it. "Prefill Checkout Amount" fills in the remaining amount when the method is selected, e.g. for cards. |
| Item Groups | The categories shown as buttons in the POS, including their sub-groups. |
| Expense Item | The item used for expense payouts. Use a non-stock item in its own Item Group that is not in the profile's item groups. Without it, the payout button is hidden. |
| Taxes and Charges | The tax template. The VAT rate itself comes from the Item Group, see [Taxes](../technical/03_taxes.md). |
| Allow Delete Draft Invoices | Deletes leftover draft invoices when the shift closes. A draft is left behind when an online sale fails to submit. See [Shifts](../technical/05_shifts.md). |
