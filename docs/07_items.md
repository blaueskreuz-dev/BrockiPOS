# Items and cart

Brockis don't sell articles with fixed prices. The POS shows a grid of buttons, one per category, and the price is entered on a keypad for every sale. There is no search, no item group tabs and no paging.

## Which items are shown

The POS shows all items of the Item Groups set on the POS Profile, including their sub-groups. Variant templates and variants are not shown, because a button is a category and has no variants, units, batches or serial numbers to choose. They are all loaded at once and kept on the cash register for offline use. Items removed in ERPNext also disappear on the cash register with the next load while online. When the Item Groups of the POS Profile are changed, open POS screens reload their items.

## Item settings

These custom fields on Item control the POS:

| Field | Use Case |
|---|---|
| POS Button Color | Background color of the button. Without a color the button is grey. |
| POS Ordering Key | Position of the button. Lower numbers come first, 0 or empty goes last. Same numbers are sorted by name. |
| Allow Returns | Item can be selected in the return dialog. |
| No Cart Discount | Item never gets a discount, neither from the cart discount nor as a line discount. |
| Receipt Label | Name of the item on the receipt. Without a label the item name is printed. |

## Cart

- Tapping a button opens the price keypad. The entered price becomes a line in the cart.
- Lines can be changed (quantity, price, line discount) by tapping them. Changing the price needs "Allow User To Edit Rate" in POS Settings. Line discounts, price reductions and the Bonrabatt are limited by "Max Discount Percentage Allowed".
- "Bonrabatt" sets the same line discount on every line already in the cart, except items with "No Cart Discount". It overwrites line discounts set before, and each line can still be changed afterwards. Lines added later get no discount. "Bonrabatt entfernen" clears the line discounts of all lines. Keeping it on the lines makes every discount visible per line and keeps parked receipts complete.
- Receipts can be parked and picked up again from the action panel.
- There is no customer selection. Every sale is booked to the POS Profile's default customer, which must be set.
- A sale is always paid in full. There are no sales on account and no partial payments.

## Stock

Items are not stock items, a category has no quantity on hand. The POS shows no stock and never checks it. That is also why the POS Profile's warehouse is hidden: ERPNext only needs a warehouse for stock items, so an item with "Maintain Stock" turned on can't be sold. Item prices from price lists are not used either, every price comes from the keypad.
