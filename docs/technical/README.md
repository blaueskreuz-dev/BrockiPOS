# BrockiPOS technical documentation

## Overview

Each cash register runs the POS in the browser and keeps working offline. It only needs the server to load shifts and items and to send its invoices.

```mermaid
%%{init: {"flowchart": {"nodeSpacing": 70, "rankSpacing": 90}}}%%
flowchart LR
    S[ERPNext server]
    subgraph R[Cash register]
        P[Browser: POS]
        D[Browser: Customer display]
        Q[QZ Tray]
        PR[Receipt printer]
        CD[Cash drawer]
    end
    S <-- "Shifts, items, invoices, when online" --> P
    P -- "Cart, inside the browser" --> D
    P -- "Signed print jobs" --> Q
    Q --> PR --> CD
    style R stroke:#2f80ed,stroke-width:3px,fill:#2f80ed1a
```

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
- [Touch login](10_touch_login.md)

## What is what

BrockiPOS uses the doctypes of ERPNext and POSNext. Their names come from regular retail and don't always match how a Brocki works:

| Doctype | In a Brocki |
|---|---|
| Company | The organisation the Brocki belongs to. Its VAT number is printed on receipts. |
| POS Profile | One Brocki location. All cash registers of a location share it. It defines everything that works location specifically |
| POS Settings | POS options of one POS Profile, shared POS related settings across multiple or all POS Profiles. |
| User | The login used on a cash register. Shifts belong to a user. In the case of Blaues Kreuz Brockis this represent the different registers. |
| POS Opening Shift | A business period of a user at a location, usually a day. Opened in the POS, closed in the POS or automatically at midnight. |
| POS Closing Shift | The end of that period, with expected amounts per payment method. Created as a draft, the cash is counted on it later in the desk, which submits it and books the difference. |
| Item Group | A category with its VAT rates. |
| Item | A button in the POS. It is a category, not a single article. The price is entered for every sale. |
| Mode of Payment | Payment methods used in POS sales. |
| Sales Invoice | One sale, return or expense payout. Returns and expense payouts are return invoices with negative amounts. |
| Customer | Always the default customer of the POS Profile, there is no customer selection. |
| Cash Drawer Log | Log of drawer opens without a sale, receipt reprints and cleared receipts. |

## How the doctypes link

```mermaid
flowchart TD
    Company[Company] ---|owns| Profile[POS Profile]
    Profile ---|shows items of| ItemGroup[Item Group]
    ItemGroup ---|books VAT with| Tax[Item Tax Template]
    ItemGroup ---|contains| Item[Item]
    Profile ---|has| Opening[POS Opening Shift]
    User[User] ---|opens| Opening
    Opening ---|contains| Invoice[Sales Invoice]
    Opening ---|is closed by| Closing[POS Closing Shift]
    Opening ---|contains| Log[Cash Drawer Log]
    Invoice ---|has lines of| Item
```

A POS Profile is one location. Every user opens their own shift there, and the sales, returns, expense payouts and manual drawer opens of that day belong to that shift. The closing shift sums them up.
