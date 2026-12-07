# BrockiPOS documentation

## Modules

- [Currency and rounding](01_currency.md)
- [Printing](02_print.md)
- [Taxes (MWST)](03_taxes.md)
- [Cash drawer](04_cash_drawer.md)
- [Shifts](05_shifts.md)
- [Returns and cancellations](06_returns_and_cancellations.md)
- [Items and cart](07_items.md)
- [Customer display](08_customer_display.md)
- [Cash register setup](09_cash_register_setup.md)
- [Unused POSNext features](BROCKI_UNUSED_FEATURES.md)

## What is what

BrockiPOS uses the doctypes of ERPNext and POSNext. Their names come from regular retail and don't always match how a Brocki works:

| Doctype | In a Brocki |
|---|---|
| Company | The organisation the Brocki belongs to. Its VAT number is printed on receipts. |
| POS Profile | One Brocki location. All cash registers of a location share it. It defines everything that works location specifically |
| POS Settings | POS options of one POS Profile, shared POS related settings across multiple or all POS Profiles. |
| User | The login used on a cash register. Shifts belong to a user. In the case of Blaues Kreuz Brockis this represent the different registers. |
| POS Opening Shift | One business day of a user at a location. Opened in the POS, closed automatically at midnight. |
| POS Closing Shift | The end of that day, with expected amounts per payment method. The cash is counted on it later in the desk. |
| Item Group | A category with its VAT rates. |
| Item | A button in the POS. It is a category, not a single article. The price is entered for every sale. |
| Mode of Payment | Payment methods used in POS sales. |
| Cash Drawer Log | Log of every time the cash drawer was opened without a sale. |
