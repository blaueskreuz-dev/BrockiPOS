# Printing

All receipts are created in the browser and printed through [QZ Tray](https://qz.io), a small app on each cash register that passes print jobs to the receipt printer. The server never prints. This way receipts also print when the cash register is offline.

POSNext's server print formats and print settings were removed for this reason. Draft invoices (parked receipts) can't be printed.

## Receipt

The receipt is printed in the background right after a sale, the change is shown on the screen right away.

| Part | Content |
|---|---|
| Logo | Receipt Logo (SVG) on the POS Profile, otherwise the Blaues Kreuz logo |
| Brocki name | POS Profile name, not displayed if a custom logo is present because those have the name already |
| Address | Company Address of the POS Profile |
| VAT number | Tax ID of the company |
| Lines | Item, Quantity, Amount, Price, VAT code and Discounts |
| Totals | Total, Discount, Rounding difference, Amount to pay |
| Payments | Each payment method, Change |
| VAT table | Net, VAT and VAT rate |

Logo, address and VAT number are loaded together with the shift and kept on the cash register, so offline receipts look the same as online ones. Offline receipts have no invoice number yet, because the number is only given by the server when the invoice syncs. This also means that as long as the cash register is online, we send a request to the server to create the invoice and build the invoice context for printing from the servers response while offline prints to this by hand.

Returns print "Ihre Retoure:" instead of "Ihr Einkauf:" and the refunded amount instead of the payments.

## Reprints

Reprinted receipts show "Bon-Nachdruck" at the top.

- Reprint last invoice: in the action panel reprints the last sale of this cash register after a confirmation. If the last sale was made offline or the page was reloaded, the newest invoice of the POS Profile is loaded from the server. While offline, only the last offline sale can be reprinted.
- Every invoice can be reprinted from the invoice history. The invoice history itself only works when the cash register is online though.

## Silent printing

Without further setup QZ Tray asks for permission on every print job. To print without asking, the server signs each print job with its own certificate, and every cash register has to trust that certificate:

1. A System Manager generates the certificate once in the POS settings and downloads it.
2. The certificate is installed on each cash register with a script (see [09_cash_register_setup.md](09_cash_register_setup.md)).
3. Silent Print is enabled in the POS Settings doctype in ERPNext. The setting is stored per POS Profile, so it applies to all cash registers of a location. It is not offered in the POS settings dialog, so cashiers can't turn it off by accident.

If silent printing fails (QZ Tray not running, no printer selected), the browser's print dialog opens instead, so a receipt can always be printed. (TODO: This will maybe also change after the next meeting)

The printer is chosen in the POS settings dialog and saved per cash register. The printer and certificate sections only show there while Silent Print is enabled. Receipts are printed with a fixed width of 80 mm.
