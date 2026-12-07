# Taxes (MWST)

Brockis are non-profits and use flat-rate taxation (Pauschalsteuersatz). Every item therefore has two VAT rates:

| Rate | Used for | Set on |
|---|---|---|
| Customer rate (legal rate) | Everything displayed to the customer or POS | POS screen, customer display, receipt | Item Group, custom field `kundenmwstsatz` |
| Internal rate (flat rate) | Booking on the VAT account and in the FIBU | Item Group, Item Tax Template on the Tax tab |

The customer rate is never booked and the internal rate is never shown to the customer. Prices always include VAT.

## Customer rate

- `kundenmwstsatz` on the Item Group has the options `8.1`, `2.6` and `0.0`.
- An item uses the rate of its own Item Group. Parent groups are not considered, so every group used in the POS needs its own value. Groups without a value count as 0 %.

The POS loads the rates once at startup with `pos_next.api.brocki_tax.get_tax_rates` and keeps them on the cash register for offline use.

On the receipt the VAT is calculated back from the gross amounts per rate. A cart discount is spread across the rates by their share of the total. Each rate gets a code (1, 2, …) that is printed next to each line and in the VAT table at the bottom.

## Internal rate

When a POS invoice is saved, each item is booked with the Item Tax Template of its Item Group, or of the nearest parent group that has one (the normal ERPNext rule). The tax rows themselves still come from the POS Profile's tax template and are always booked as included in the price.

- The Item Tax Template and the POS Profile's tax template must use the same VAT account, otherwise the item template has no effect.
- Items without a template in their group or parent groups are booked with the rate of the POS Profile's tax template.
