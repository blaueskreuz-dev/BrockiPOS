# Brocki: unused POS Next features

POS Next features that Brocki doesn't use. Each one was hidden or removed in this fork.
Use this list before merging upstream changes and when deciding whether to remove the code later.

| Status | Meaning |
|---|---|
| Removed | Code deleted from the fork |
| Hidden | Code still there, but no longer reachable from the POSNext desk workspace |

## Removed

| Feature | Commit | Notes |
|---|---|---|
| Wallet and loyalty points (POS Next) | 6ce0eef | ERPNext's own Loyalty Program stays. Don't bring it back on upstream merges |
| Printing invoices on the server | 389ecab | |
| Printing draft invoices | bb231c9 | |
| Open cash drawer button | 5f76366 | Removed from the action panel only |
| Unsupported languages | af835be | Only the languages in the language dropdown remain |
| Returns against an original invoice (`ReturnInvoiceDialog`, "Return" button in the invoice history) | not committed yet | Replaced by `ReturnDialog`: standalone credit notes per category, also offline. The server endpoints (`prepare_return_invoice`, `get_invoice_for_return`, `search_invoices_for_return`, `search_invoice_by_number`, `get_returnable_invoices`, `check_invoice_return_validity`, `validate_return_items`) and the POS Settings fields `allow_return`, `allow_return_without_invoice`, `return_validity_days` and `allow_free_batch_return` are removed too. Existing sites keep the old database columns, they are unused |
| Print format on POS Profile ("POS Next Receipt") | not committed yet | Receipts are printed in the browser via QZ Tray. Patch `brocki.remove_print_format` clears the field, deletes the Print Format record and hides ERPNext's `print_format` field on POS Profile |
| All POS Next reports (Sales vs Shifts, Cashier Performance, Payments and Cash Control, Inventory Impact and Fast Movers, Offline Sync and System Health) | not committed yet | Patch `brocki.remove_reports` deletes the Report records on existing sites. The workspace keeps a "Reports" card with a placeholder "TODO" link to the Report list, for future Brocki reports |
| Offers, coupons and promotions (POS Offer, POS Coupon, Referral Code, promotion management in the POS, automatic pricing rules in the cart) | not committed yet | Brocki uses line discounts and the cart discount (Bonrabatt) instead. The `pos_only` field on ERPNext's Pricing Rule and Promotional Scheme is removed too; the POS never applies ERPNext pricing rules. Patch `brocki.remove_offers_coupons` deletes the doctypes and custom fields on existing sites |
| BrainWise branding (footer config, hourly/daily/monthly "tampering" monitor jobs, `api/branding.py`) | not committed yet | Was no longer used by the frontend. Patch `brocki.remove_branding` deletes the `BrainWise Branding` doctype on existing sites |
| Customer selection (customer search in the cart, `CustomerDialog`, `CreateCustomerDialog`, phone/country inputs, offline customer cache, `api/customers.py`, realtime Customer events) | not committed yet | Every sale uses the POS Profile's default customer. The POS Settings fields `show_customer_balance`, `allow_customer_purchase_order` and `allow_duplicate_customer_names` are removed too. The `governorate`/`district` address fields never existed in the fork's upstream version. The browser drops the `customers` IndexedDB table on the next schema upgrade |

## Hidden (code still there)

| Feature | Where it's hidden | DocTypes / code | Notes |
|---|---|---|---|
| Item link | POSNext workspace | ERPNext `Item` | Items are still reachable through ERPNext's Stock workspace |

## Candidates (not checked yet)

To check whether Brocki needs these:

- Expenses during a shift (`pos_closing_shift_expense`, `offline_expense_sync`, `pos_profile_expense_account`, `pos_expense_cancel_role`)
- Bank deposits (`bank_deposits`)
- Brand filter (`pos_brands_detail`)
- Barcode rules (`pos_barcode_rules`)
