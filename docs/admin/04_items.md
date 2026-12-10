# Items

Every item is one button in the POS. The price is typed in on the keypad for every sale, so items have no price, no stock and no variants. Item is an ERPNext doctype, BrockiPOS adds the POS fields to it.

## Which items are shown

An item is shown on the POS of a location when all of these are true:

- Its Item Group is on the POS Profile, directly or as a sub-group.
- "Disabled" is not ticked.
- "Allow Sales" is ticked.
- It is neither a variant template nor a variant.
- "Company" is empty or the company of the POS Profile.

## Fields to set

| Field | What it does |
|---|---|
| Item Name | Name on the button and on the receipt. |
| Item Group | Decides which locations show the item and its VAT rates. |
| Maintain Stock | Must be unticked. |
| Allow Sales | Must be ticked. |
| Company | Shows the item only at locations of this company. Empty shows it everywhere. |
| POS Button Color | Background color of the button. |
| POS Ordering Key | Position of the button. Lower numbers come first, 0 or empty goes last. |
| Allow Returns | The item can be picked in the return dialog. |
| Kein Warenkorbrabatt | The item never gets a discount. |
| Receipt Label | Name on the receipt instead of the item name. |

Prices, price lists, units, barcodes and the item's own tax template are not used by the POS.
