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

Opening the drawer without a sale is logged, so differences in the cash count can be traced back. Each entry in Cash Drawer Log has the time, the cashier, the POS Profile and the shift.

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
- The number of manual opens of a shift is kept on its POS Closing Shift as "Manual Drawer Opens", so the count is still there after the entries are deleted.
