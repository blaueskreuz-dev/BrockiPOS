# Item Groups

Item Groups decide which items a location shows and which VAT rates apply. Item Group is an ERPNext doctype, BrockiPOS adds the customer VAT rate to it.

## Fields to set

| Field | What it does |
|---|---|
| Parent Item Group | Where the group sits in the tree. A POS Profile that lists a group also shows the items of its sub-groups. |
| Kunden-MWST-Satz | VAT rate shown to customers. Sub-groups don't inherit it. Empty counts as 0 %. |
| Item Tax Template (Tax tab) | VAT rate the sale is booked with. Sub-groups without their own template use the one of the nearest parent group. |

## Changing groups

A changed group list on the POS Profile reaches open POS screens right away. A changed "Kunden-MWST-Satz" reaches them the next time the POS starts.
