# Cash drawer

The cash drawer is connected to the receipt printer. The POS opens it by sending a short signal through QZ Tray to the printer, which passes it to the drawer. The signal is sent to both drawer connector pins, so it works no matter how the drawer is wired.

## Open the drawer

The cash drawer is opened in a few different ways. To prevent fraud, every manual open not tied to a sale or return should get logged.

| Situation | Logged |
|---|---|
| Payment completed with at least one cash payment | No, the invoice is the record |
| Return completed | No, the return invoice is the record |
| Expense payout completed | No, the expense payout invoice is the record |
| "Open cash register" in the "More actions" dialog | Yes, in the Cash Drawer Log |

If the drawer can't be opened (QZ Tray not running, no printer selected), an error message is shown. The sale itself is not affected.

## Cash Drawer Log

Opening the drawer without a sale is logged, so differences in the cash count can be traced back. Each entry in Cash Drawer Log has the event, the time, the cashier, the POS Profile and the shift.

Two other events that leave no invoice behind are logged the same way, because they can hide a sale whose cash was kept:

| Event | When | Also stored |
|---|---|---|
| Drawer Open | "Open cash register" in "More actions" | |
| Receipt Reprint | A receipt is reprinted, from the action panel or the invoice history | Invoice |
| Receipt Cleared | The last line of a receipt is removed before payment | Total of the removed lines |

```mermaid
sequenceDiagram
    actor C as Cashier
    participant P as POS
    participant Q as QZ Tray
    participant S as Server
    C->>P: "Open cash register"
    P->>P: Keep the entry on the cash register
    P->>Q: Open the drawer
    P->>S: Send the entry, once online
    S->>S: Save it in the Cash Drawer Log with its shift
    opt Shift already closed
        S->>S: Update "Manual Drawer Opens" on the closing shift
    end
```

- Opens while offline are kept on the cash register and sent once the connection is back.
- Entries can only be read in the desk (System Manager, Sales Manager), nobody can create or change them by hand.
- Entries older than 7 days are deleted every night to keep the list manageable. The log is only meant for recent questions, not as a long-term record.
- The number of each event of a shift is kept on its POS Closing Shift ("Manual Drawer Opens", "Receipt Reprints", "Receipts Cleared"), so the counts are still there after the entries are deleted. The Kassenabschluss print format shows them.

## PIN for "More actions"

"More actions" can open the drawer and pay out expenses, so it can be protected with a 4 digit PIN, set per location as "More Actions PIN" on the POS Profile. The POS asks for it on the same keypad as the touch login, every time the dialog is opened. The PIN comes with the POS Profile when the shift is opened or resumed and is checked on the cash register, so it also works offline. A changed PIN applies after the next reload of the POS. Without a PIN the dialog opens directly.
