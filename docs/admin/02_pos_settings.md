# POS Settings

Each POS Profile has one POS Settings document with the POS options of that location. If there is none yet, it is created with default values the first time the POS loads the profile.

## Fields to set

| Field | What it does |
|---|---|
| Enabled | Ticked when the POS creates the document. Unticked, the POS ignores this document and uses the default values: no discount limit, rate editing off, reprint and silent print on. |
| Allowed Languages | Languages cashiers can pick in the user menu. The POS supports German and English, empty means both. The POS takes this list from the first enabled POS Settings, so it applies to all locations. |
| Allow User To Edit Rate | Cashiers can change the price of a cart line. |
| Max Discount Percentage Allowed | Upper limit for the Bonrabatt, line discounts and price reductions on a cart line. 0 means no limit. |
| Allow Print Last Invoice | Shows "Reprint Invoice" in the action panel. Without it, receipts can only be reprinted from the invoice history. |
| Enable Silent Print | Receipts print straight to the receipt printer through QZ Tray. |
