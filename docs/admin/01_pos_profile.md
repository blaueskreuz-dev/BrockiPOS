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
| Payment Methods | The payment methods offered at checkout. The one marked as default is also used to pay out returns, so a default is required. "Prefill Checkout Amount" fills in the remaining amount when the method is selected, e.g. for cards. |
| Item Groups | The categories shown as buttons in the POS, including their sub-groups. |
| Expense Item | The item used for expense payouts. Use a non-stock item in its own Item Group that is not in the profile's item groups. Without it, the payout button is hidden. |
| Taxes and Charges | The tax template. The VAT rate itself comes from the Item Group, see [Taxes](../03_taxes.md). |
| Cash Mode of Payment | The payment method that is cash. The closing shift sums up the expected cash under it. Always fill it in. |
| Allow Delete Draft Invoices | Deletes leftover draft invoices when the shift closes. A draft is left behind when an online sale fails to submit. See [Shifts](../05_shifts.md). |

## Hidden ERPNext fields

These come from ERPNext and are hidden because a Brocki doesn't use them:

- Connections tab: it only listed ERPNext's own POS documents, which BrockiPOS doesn't use.
- Campaign: Brockis don't track sales campaigns.
- Warehouse: Brockis don't track stock. Items must have "Maintain Stock" turned off, otherwise ERPNext refuses the sale without a warehouse.
- Settings for ERPNext's own POS page, which BrockiPOS replaces: Hide Images, Hide Unavailable Items, Automatically Add Filtered Item To Cart, Validate Stock on Save, Print Receipt on Order Complete, Ignore Pricing Rule, Allow User to Edit Rate, Allow User to Edit Discount, Disable auto setting Grand Total to default Payment Mode and Allow Partial Payment. BrockiPOS always prints the receipt after a sale and always ignores pricing rules.
- Customer Groups: there is no customer selection, every sale goes to the profile's customer.
- Print Settings (Print Format, Letter Head, Terms and Conditions, Print Heading): receipts are built on the cash register and printed through QZ Tray, ERPNext's print settings don't apply to them. See [Printing](../02_print.md).
