# Printing

All receipts are created in the browser and printed through [QZ Tray](https://qz.io), a small app on each cash register that passes print jobs to the receipt printer. The server never prints. This way receipts also print when the cash register is offline.

## Receipt

The receipt is printed in the background right after a sale, the change is shown on the screen right away.

| Part | Content |
|---|---|
| Logo | Receipt Logo (SVG) on the POS Profile, otherwise the Blaues Kreuz logo |
| Brocki name | POS Profile name, not displayed if a custom logo is present because those have the name already |
| Company | Company of the POS Profile |
| Address | Company Address of the POS Profile |
| VAT number | Tax ID of the company |
| Lines | Item, Quantity, Amount, Price, VAT code and Discounts |
| Totals | Total, Discount, Rounding difference, Amount to pay |
| Payments | Each payment method, Change. Euro payments also show the euros paid |
| VAT table | Net, VAT and VAT rate |

Logo, address and VAT number are loaded together with the shift and kept on the cash register, so offline receipts look the same as online ones. Offline receipts have no invoice number yet, because the number is only given by the server when the invoice syncs. This also means that as long as the cash register is online, we send a request to the server to create the invoice and build the invoice context for printing from the servers response while offline prints to this by hand.

```mermaid
flowchart TD
    A[Sale completed] --> B{Cash register online?}
    B -- Yes --> C[Server creates the invoice and its number]
    C --> D[Receipt built from the server invoice]
    B -- No --> E[Invoice kept on the cash register]
    E --> F[Receipt built from the local sale, without invoice number]
    E -. once online .-> G[Invoice sent to the server and numbered]
    D --> H{Silent printing works?}
    F --> H
    H -- Yes --> I[Printed through QZ Tray]
    H -- No --> J[Browser print dialog]
```

Returns print "Ihre Retoure:" instead of "Ihr Einkauf:" and the refunded amount instead of the payments.

Expense payouts print like returns, with "Spesenausgabe" as the title.

## Reprints

Reprinted receipts show "Bon-Nachdruck" at the top. Every reprint is logged (see [04_cash_drawer.md](04_cash_drawer.md#cash-drawer-log)).

- Reprint last invoice: in the action panel reprints the last sale of this cash register after a confirmation. The button only shows when "Allow Print Last Invoice" is ticked in POS Settings. If the last sale was made offline or the page was reloaded, the newest invoice of the POS Profile is loaded from the server. While offline, only the last offline sale can be reprinted.
- Every invoice can be reprinted from the invoice history. The invoice history itself only works when the cash register is online though.

## Cancellations

When an invoice is cancelled, its receipt is printed again with "Bon-Storno" at the top, so there is a paper record of the cancellation. Cancelling only works online, so this receipt is always built from the server invoice.

## Silent printing

Without signing, QZ Tray asks for permission on every print job and cash drawer opening. Each cash register therefore signs its jobs with its own key, so this also works offline. QZ Tray trusts that key because the server vouched for it once with a certificate.

```mermaid
%%{init: {"themeVariables": {"noteBkgColor": "#f6f6f6", "noteBorderColor": "#c8c8c8", "noteTextColor": "#555555"}}}%%
sequenceDiagram
    participant S as Server
    participant B as Browser
    participant Q as QZ Tray
    Note over S,Q: Once, on the server
    S->>S: Generate server key pair and certificate
    Note over S,Q: Once per cash register, with the install script
    S->>Q: Server certificate
    Note over S,Q: Once per cash register, online
    B->>B: Create cash register key pair, private key stays in the browser
    B->>S: Cash register public key
    S->>B: Cash register certificate, signed with the server private key
    Note over S,Q: On connect, also offline
    B->>Q: Cash register certificate
    Q->>Q: Check it with the server certificate
    Note over S,Q: Every print job or cash drawer opening, also offline
    B->>Q: Job and signature, signed with the cash register private key
    Q->>Q: Check the signature with the cash register certificate
```

A System Manager generates the server certificate once in the POS settings, the script downloads and installs it on each cash register. The cash register key is created automatically. The browser keeps its private key so that no web page, not even the POS, can read it out.

If a cash register has no key yet (first start offline, or browser data cleared), QZ Tray asks for permission until it has been online once. If the server certificate is generated again, it has to be installed on every cash register again and their browser data cleared.

If silent printing fails (QZ Tray not running, no printer selected), the browser's print dialog opens instead, so a receipt can always be printed.

The printer is chosen in the POS settings dialog and saved per cash register. The printer and certificate sections only show there while Silent Print is enabled. Receipts are printed with a fixed width of 72 mm. Receipt printers with 80 mm paper only print on about 72 mm of it, so a wider receipt depends on the printer driver to shrink it and gets cut off where the driver doesn't. QZ Tray ignores the unprintable edges the driver reports and fits the receipt to the whole paper width, so it is sent with 4 mm margins left and right. This keeps it inside the printable 72 mm of an 80 mm page. A printer driver set to 72 mm paper therefore prints the receipt smaller, so the driver paper size has to be 80 mm. The receipt uses Consolas, a font every Windows installation has, because QZ Tray draws the receipt with its own engine, and a missing font can make it fall back to a wider one than the browser uses.
