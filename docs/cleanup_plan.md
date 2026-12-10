# Cleanup plan

Working plan for going through BrockiPOS doctype by doctype: remove what a Brocki doesn't need and document what stays. This file is the hand-off between sessions. Update the status and the log at the end of every session.

## How each doctype is reviewed

1. List every field (own doctype) or custom field (ERPNext doctype).
2. For each field, find where the frontend and the backend use it.
3. Decide together: keep, remove or open question.
4. Remove what goes. Only fields that come from POS Next (own doctypes and POS Next custom fields) are removed: field, frontend and backend code, translations, and a patch in `pos_next/patches/brocki/` for whatever already exists in the database (Frappe doesn't drop removed doctypes or custom fields by itself). Standard ERPNext fields are never removed, only hidden with a Property Setter in `pos_next/pos_next/custom/<doctype>.json`. Hidden fields that ERPNext requires are also made optional. ERPNext's Connections tab is hidden with an `override_doctype_dashboards` hook.
5. Document what stays in the module doc it belongs to, or in a new numbered doc. Document how an admin sets it up in the [admin guide](admin/README.md), one chapter per doctype or admin task.
6. Tick the doctype off below and add a line to the log.

## Order and status

Settings come first because they decide which features exist. Every setting that goes lets its code go too. Item and Item Group come last because they are ERPNext core doctypes: only our custom fields can go there, and they change little when the rest shrinks.

| # | Doctype | Kind | Fields | Status |
|---|---|---|---|---|
| 1 | POS Settings | own, one per POS Profile | 45 | open |
| 1 | POS Profile | ERPNext + 5 custom fields | 5 custom | in progress: ERPNext fields done, custom fields open |
| 1 | POS Payment Method | ERPNext child of POS Profile + 1 custom field | 1 custom | open |
| 1 | POS Allowed Locale | own child of POS Settings | 1 | open |
| 2 | POS Opening Shift (+ POS Opening Shift Detail) | own | 16 + 2 | open |
| 2 | POS Closing Shift (+ Detail, Taxes) | own | 29 + 5 + 3 | open |
| 2 | Sales Invoice Reference | own child, used by the closing shift | 7 | open |
| 3 | Sales Invoice | ERPNext + 3 custom fields | 3 custom | open |
| 3 | Sales Order | ERPNext + 2 custom fields | 2 custom | open |
| 4 | Offline Invoice Sync | own | 8 | open |
| 4 | Cash Drawer Log | own | 5 | open |
| 5 | Item Group | ERPNext + 1 custom field | 1 custom | open |
| 5 | Item | ERPNext + 6 custom fields | 6 custom | open |
| 6 | Fixtures: roles `POSNext Cashier`, `Nexus POS Manager` and their Custom DocPerms | hooks.py | | open |

Custom fields as of the start of this plan:

- POS Profile: `posa_allow_delete`, `posa_block_sale_beyond_available_qty`, `posa_cash_mode_of_payment`, `brocki_receipt_logo`, `brocki_expense_item`
- POS Payment Method: `prefill_checkout_amount`
- Sales Invoice: `posa_is_printed`, `posa_pos_opening_shift`, `brocki_is_expense`
- Sales Order: `pos_profile`, `posa_pos_opening_shift` (Sales Orders are probably not used by a Brocki at all)
- Item Group: `kundenmwstsatz`
- Item: `custom_company`, `custom_no_cart_discount`, `brocki_pos_button_color`, `brocki_pos_ordering_key`, `brocki_pos_allow_returns`, `custom_receipt_label`

ERPNext fields hidden so far:

- POS Profile: Connections tab, `campaign`, `warehouse` (also made optional). `company_address` stays, it is the address on the receipt.
- POS Profile settings section: `hide_images`, `hide_unavailable_items`, `auto_add_item_to_cart`, `validate_stock_on_save`, `print_receipt_on_order_complete`, `ignore_pricing_rule`, `allow_rate_change`, `allow_discount_change`, `disable_grand_total_to_default_mop`, `allow_partial_payment`. They only drive ERPNext's own POS page.
- POS Profile filters and print settings: `customer_groups`, `print_format` (already hidden by the `remove_print_format` patch, now also in the custom JSON), `letter_head`, `tc_name`, `select_print_heading`. `item_groups` and our `brocki_expense_item` stay.

Uninstall shows all hidden fields again: it deletes every property setter listed in `custom/pos_profile.json`.

POS Next fields removed so far:

- POS Profile: `posa_block_sale_beyond_available_qty`, unused. `posa_cash_mode_of_payment`, replaced by the profile's default payment method: the closing shift subtracts the change from it and counts returns with a method the location doesn't have under it. Both in patch `remove_unused_pos_profile_fields`. `posa_allow_delete` stays, the closing shift uses it.

## Already removed before this plan

Wallet and loyalty, reports, POS Next print formats, offers, coupons and referral codes, branding, credit sales and partial payments, barcode rules and brands, customer search, invoice management, stock badges, native returns, manual shift closing, manual cache clear, silent print option. The patches are in `pos_next/patches/brocki/`.

## Open question: accounting of the closing shift

Found while looking at the shifts, to be decided in step 2 together with whoever does the books.

What happens today:

- Every Sales Invoice books itself when it is submitted: revenue and VAT, and the payment straight to the account of its mode of payment (e.g. Kasse). Change given back reduces the cash account. Returns and expense payouts are negative invoices and book the other way round.
- The cash account in the ledger therefore always shows the expected cash.
- Closing a shift at midnight books nothing. It sums up the expected amounts, marks the opening shift closed, links the invoices to the closing shift so they can't be changed, and deletes unprinted drafts if the profile allows it.
- Counting cash only stores the counted amount and the difference on the closing shift.

Never booked by the system:

- The cash difference (Kassenmanko / Kassenüberschuss).
- The opening amount.
- Cash taken out of the register to the bank or the safe.

If the difference should be booked, the natural place is "Save Count", as a Journal Entry between the cash account and a difference account. To decide first:

- A count can be corrected later: cancel and rebook, or book only the change.
- Invoices that sync after the count change the expected amount after the difference was booked.
- Where the difference account and cost center are configured (POS Profile or Company).
- Whether cash taken to the bank or safe should become a POS feature or stays a manual booking in the desk.

Whatever is decided, [05_shifts.md](05_shifts.md) should say whether and what the closing shift books.

## Loose ends found on the way

- Our code still passes the POS Profile's warehouse to invoices and cart lines, and `update_stock` is set on every POS invoice. Both have no effect with non-stock items. To look at with Sales Invoice in step 3.
- `pos_next/api/pos_profile.py` has `get_warehouses` and `update_warehouse`, which nothing calls anymore.
- The closing shift computes the expected amounts twice, in `pos_closing_shift.py` and again in `pos_closing_shift.js` for shifts created in the desk. To look at in step 2.
- Open decision for step 2: whether "Allow Delete Draft Invoices" stays a setting per location or leftover drafts are always deleted at closing.
- `pos_next/pos_next/doctype/` still has folders with only `__pycache__` left from removed doctypes (`bank_deposits`, `offline_expense_sync`, `pos_barcode_rules`, `pos_brands_detail`, `pos_closing_shift_expense`, `pos_coupon`, `pos_coupon_detail`, `pos_expense_cancel_role`, `pos_offer`, `pos_offer_detail`, `pos_profile_expense_account`, `referral_code`). Untracked leftovers, safe to delete locally.
- `pos_closing_shift.py` imports `consolidate_pos_invoices` without using it, because BrockiPOS uses Sales Invoices, not POS Invoices.

## Log

- 2026-12-09: Plan written. Inventory taken, nothing reviewed yet. Next: POS Settings field inventory.
- 2026-12-09: POS Profile, ERPNext fields: Connections tab, Campaign and Warehouse hidden, Company Address kept. Rule added: POS Next fields are removed, ERPNext fields only hidden. Admin guide started in `docs/admin/` with the POS Profile chapter. Dead link to `BROCKI_UNUSED_FEATURES.md` removed from the README. Next: the 5 POS Profile custom fields.
- 2026-12-09: POS Profile settings section: 10 ERPNext fields hidden, `posa_block_sale_beyond_available_qty` removed, `posa_cash_mode_of_payment` and `posa_allow_delete` kept and documented. Bootstrap no longer sends the unused `auto_print` and `ignore_pricing_rule`. Next: remaining POS Profile custom fields (`brocki_receipt_logo`, `brocki_expense_item`, already documented) and the rest of the POS Profile form.
- 2026-12-09: POS Profile filters and print settings: Customer Groups and the four print fields hidden, Item Groups kept. Uninstall now removes all POS Profile property setters from the custom JSON. Next: POS Profile Accounting and Accounting Dimensions sections.
- 2026-12-09: `posa_cash_mode_of_payment` removed: the closing shift now subtracts change from the POS Profile's default payment method, which must be the franc cash (returns are paid out with it too). Patch renamed to `remove_unused_pos_profile_fields`. Next: POS Profile Accounting section (Disable Rounded Total open).
