# Copyright (c) 2020, Youssef Restom and contributors
# For license information, please see license.txt

import json
import re
from collections import defaultdict

import frappe
from erpnext.accounts.doctype.pos_invoice_merge_log.pos_invoice_merge_log import (
    consolidate_pos_invoices,
)
from frappe import _
from frappe.model.document import Document
from frappe.utils import flt, nowdate


def get_base_value(doc, fieldname, base_fieldname=None, conversion_rate=None):
    """Return the value for a field in company currency."""

    base_fieldname = base_fieldname or f"base_{fieldname}"
    base_value = doc.get(base_fieldname)

    if base_value not in (None, ""):
        return flt(base_value)

    value = doc.get(fieldname)
    if value in (None, ""):
        return 0

    if conversion_rate is None:
        conversion_rate = (
            doc.get("conversion_rate")
            or doc.get("exchange_rate")
            or doc.get("target_exchange_rate")
            or doc.get("plc_conversion_rate")
            or 1
        )

    return flt(value) * flt(conversion_rate or 1)


class POSClosingShift(Document):
    def validate(self):
        existing = frappe.get_all(
            "POS Closing Shift",
            filters={
                "docstatus": ["<", 2],
                "pos_opening_shift": self.pos_opening_shift,
                "name": ["!=", self.name],
            },
            pluck="name",
        )
        if existing:
            frappe.throw(
                _("The shift {0} already has the closing shift {1}.").format(
                    self.pos_opening_shift, existing[0]
                ),
                title=_("Invalid Opening Entry"),
            )

        opening = frappe.db.get_value(
            "POS Opening Shift", self.pos_opening_shift, ["docstatus", "pos_closing_shift"], as_dict=True
        )
        if not opening or opening.docstatus != 1 or opening.pos_closing_shift not in (None, "", self.name):
            frappe.throw(
                _("Selected POS Opening Shift should be open."),
                title=_("Invalid Opening Entry"),
            )
        self.update(count_register_events(self.pos_opening_shift))
        self.set_count_currency()
        self.record_count()
        self.update_payment_reconciliation()

    def after_insert(self):
        self.link_opening_shift(self.name)

    def on_trash(self):
        if frappe.db.get_value("POS Opening Shift", self.pos_opening_shift, "pos_closing_shift") == self.name:
            self.link_opening_shift(None)

    def link_opening_shift(self, closing_shift):
        opening_entry = frappe.get_doc("POS Opening Shift", self.pos_opening_shift)
        opening_entry.pos_closing_shift = closing_shift
        opening_entry.set_status()
        opening_entry.db_update()

    def record_count(self):
        before = self.get_doc_before_save()
        changed = self.count_changed(before) if before else True
        newly_counted = self.cash_counted and not (before and before.cash_counted)
        if not self.cash_counted or (not changed and not newly_counted):
            return

        self.counted_by = frappe.session.user
        self.counted_on = frappe.utils.now_datetime()

    def update_payment_reconciliation(self):
        # update the difference values in Payment Reconciliation child table
        # get default precision for site
        precision = frappe.get_cached_value("System Settings", None, "currency_precision") or 3
        for d in self.payment_reconciliation:
            if self.cash_counted and d.count_currency:
                d.closing_amount = flt(
                    flt(d.expected_amount)
                    + (flt(d.closing_amount_in_currency) - flt(d.expected_amount_in_currency)) * flt(d.exchange_rate),
                    2,
                )
            if self.cash_counted:
                d.difference = +flt(d.closing_amount, precision) - flt(d.expected_amount, precision)
            else:
                d.difference = 0

    def set_count_currency(self):
        opening_date = None
        for d in self.payment_reconciliation:
            currency = get_payment_method_currency(d.mode_of_payment)
            if not currency or currency == self.company_currency():
                d.count_currency = None
                continue
            if not d.exchange_rate or d.count_currency != currency:
                from erpnext.setup.utils import get_exchange_rate

                opening_date = opening_date or frappe.db.get_value(
                    "POS Opening Shift", self.pos_opening_shift, "posting_date"
                )
                d.exchange_rate = get_exchange_rate(currency, self.company_currency(), opening_date)
            d.count_currency = currency
            if not flt(d.exchange_rate):
                d.expected_amount_in_currency = 0
                continue
            payments = frappe.db.sql(
                """
                select p.base_amount, p.brocki_foreign_amount
                from `tabSales Invoice Payment` p
                join `tabSales Invoice` si on si.name = p.parent
                where si.posa_pos_opening_shift = %s and si.docstatus = 1 and p.mode_of_payment = %s
                """,
                (self.pos_opening_shift, d.mode_of_payment),
                as_dict=True,
            )
            d.expected_amount_in_currency = flt(flt(d.opening_amount) / flt(d.exchange_rate), 2) + sum(
                flt(row.brocki_foreign_amount) or round_to_note(flt(row.base_amount) / flt(d.exchange_rate))
                for row in payments
            )

    def company_currency(self):
        return frappe.get_cached_value("Company", self.company, "default_currency")

    def refresh_totals(self):
        """
        Recalculate the expected amounts after an invoice synced into this
        already closed shift. Counted cash (closing_amount) is kept.
        """
        counted = {
            d.mode_of_payment: (d.closing_amount, d.closing_amount_in_currency, d.exchange_rate)
            for d in self.payment_reconciliation
        }

        opening = frappe.get_doc("POS Opening Shift", self.pos_opening_shift)
        calculate_totals(self, opening.as_dict())

        for d in self.payment_reconciliation:
            d.closing_amount, d.closing_amount_in_currency, d.exchange_rate = counted.get(
                d.mode_of_payment, (None, None, None)
            )
        self.set_count_currency()
        self.update_payment_reconciliation()

        self.flags.ignore_validate_update_after_submit = True
        self.flags.ignore_permissions = True
        self.save()
        if self.docstatus == 1:
            self._set_closing_entry_invoices()

    def before_update_after_submit(self):
        before = self.get_doc_before_save()
        if before and before.cash_counted and self.count_changed(before):
            frappe.throw(_("The cash of a submitted closing shift was already counted."), title=_("Already counted"))
        self.set_count_currency()
        self.record_count()

    def count_changed(self, before):
        counted = lambda d: flt(d.closing_amount_in_currency) if d.count_currency else flt(d.closing_amount)
        old = {d.mode_of_payment: counted(d) for d in before.payment_reconciliation}
        return any(counted(d) != old.get(d.mode_of_payment, 0) for d in self.payment_reconciliation)
        self.update_payment_reconciliation()

    def on_update_after_submit(self):
        self.book_cash_difference()

    def before_submit(self):
        if not self.cash_counted:
            frappe.throw(_("Count the cash before submitting the closing shift."), title=_("Cash not counted"))

    def on_submit(self):
        self.link_opening_shift(self.name)
        self.delete_draft_invoices()
        # link invoices with this closing shift so ERPNext can block edits
        self._set_closing_entry_invoices()
        self.book_cash_difference()

    def on_cancel(self):
        if frappe.db.exists("POS Opening Shift", self.pos_opening_shift):
            if frappe.db.get_value("POS Opening Shift", self.pos_opening_shift, "pos_closing_shift") == self.name:
                self.link_opening_shift(None)
        self.cancel_difference_entry()
        # remove links from invoices so they can be cancelled
        self._clear_closing_entry_invoices()

    def book_cash_difference(self):
        lines = self.get_difference_lines() if self.cash_counted else {}
        if lines == self.get_booked_difference_lines():
            return

        self.cancel_difference_entry()
        entry = make_difference_entry(self, lines) if lines else None
        self.db_set("difference_journal_entry", entry)

    def get_difference_lines(self):
        lines = defaultdict(float)
        for d in self.payment_reconciliation:
            difference = flt(d.difference, 2)
            if not difference:
                continue
            lines[get_payment_account(self, d.mode_of_payment)] += difference
        return {account: flt(amount, 2) for account, amount in lines.items() if flt(amount, 2)}

    def get_booked_difference_lines(self):
        if not self.difference_journal_entry:
            return {}
        if frappe.db.get_value("Journal Entry", self.difference_journal_entry, "docstatus") != 1:
            return None
        difference_account = get_difference_account(self.pos_profile)
        lines = {}
        for row in frappe.get_all(
            "Journal Entry Account",
            filters={"parent": self.difference_journal_entry, "account": ["!=", difference_account]},
            fields=["account", "debit", "credit"],
        ):
            lines[row.account] = flt(lines.get(row.account, 0) + flt(row.debit) - flt(row.credit), 2)
        return lines

    def cancel_difference_entry(self):
        if not self.difference_journal_entry:
            return
        entry = frappe.get_doc("Journal Entry", self.difference_journal_entry)
        if entry.docstatus == 1:
            entry.flags.ignore_permissions = True
            entry.cancel()
        self.db_set("difference_journal_entry", None)

    def _set_closing_entry_invoices(self):
        """Set `pos_closing_entry` on linked invoices."""
        for d in self.pos_transactions:
            invoice = d.get("sales_invoice") or d.get("pos_invoice")
            if not invoice:
                continue
            doctype = "Sales Invoice" if d.get("sales_invoice") else "POS Invoice"
            if frappe.db.has_column(doctype, "pos_closing_entry"):
                frappe.db.set_value(doctype, invoice, "pos_closing_entry", self.name)

    def _clear_closing_entry_invoices(self):
        """Clear closing shift links, cancel merge logs and cancel consolidated sales invoices."""
        consolidated_sales_invoices = set()
        for d in self.pos_transactions:
            pos_invoice = d.get("pos_invoice")
            sales_invoice = d.get("sales_invoice")
            if pos_invoice:
                if frappe.db.has_column("POS Invoice", "pos_closing_entry"):
                    frappe.db.set_value("POS Invoice", pos_invoice, "pos_closing_entry", None)

                merge_logs = frappe.get_all(
                    "POS Invoice Merge Log",
                    filters={"pos_invoice": pos_invoice},
                    pluck="name",
                )
                for log in merge_logs:
                    log_doc = frappe.get_doc("POS Invoice Merge Log", log)
                    for field in (
                        "consolidated_invoice",
                        "consolidated_credit_note",
                    ):
                        si = log_doc.get(field)
                        if si:
                            consolidated_sales_invoices.add(si)
                    if log_doc.docstatus == 1:
                        log_doc.cancel()
                    frappe.delete_doc("POS Invoice Merge Log", log_doc.name, force=1)

                if frappe.db.has_column("POS Invoice", "consolidated_invoice"):
                    frappe.db.set_value("POS Invoice", pos_invoice, "consolidated_invoice", None)

                if frappe.db.has_column("POS Invoice", "status"):
                    pos_doc = frappe.get_doc("POS Invoice", pos_invoice)
                    pos_doc.set_status(update=True)

            if sales_invoice:
                if frappe.db.has_column("Sales Invoice", "pos_closing_entry"):
                    frappe.db.set_value("Sales Invoice", sales_invoice, "pos_closing_entry", None)
                if self._is_consolidated_sales_invoice(sales_invoice):
                    consolidated_sales_invoices.add(sales_invoice)

        for si in consolidated_sales_invoices:
            if frappe.db.exists("Sales Invoice", si):
                si_doc = frappe.get_doc("Sales Invoice", si)
                if si_doc.docstatus == 1:
                    si_doc.cancel()

    def _is_consolidated_sales_invoice(self, sales_invoice):
        """Return True if the Sales Invoice was generated by consolidating POS Invoices."""

        if not sales_invoice:
            return False

        if frappe.db.exists(
            "POS Invoice Merge Log", {"consolidated_invoice": sales_invoice}
        ):
            return True

        return bool(
            frappe.db.exists(
                "POS Invoice Merge Log", {"consolidated_credit_note": sales_invoice}
            )
        )

    def delete_draft_invoices(self):
        if frappe.get_value("POS Profile", self.pos_profile, "posa_allow_delete"):
            doctype = "Sales Invoice"
            data = frappe.db.sql(
                f"""
		select
		    name
		from
		    `tab{doctype}`
		where
		    docstatus = 0 and posa_is_printed = 0 and posa_pos_opening_shift = %s
		""",
                (self.pos_opening_shift),
                as_dict=1,
            )

            for invoice in data:
                frappe.delete_doc(doctype, invoice.name, force=1)

    @frappe.whitelist()
    def get_payment_reconciliation_details(self):
        company_currency = frappe.get_cached_value(
            "Company", self.company, "default_currency"
        )

        sales_breakdown = defaultdict(float)
        net_breakdown = defaultdict(float)
        payment_breakdown = {}

        def update_payment_breakdown(mode_of_payment, base_amount=0, currency=None, amount=0):
            if not mode_of_payment:
                return

            row = payment_breakdown.setdefault(
                mode_of_payment,
                {"base": 0.0, "currencies": defaultdict(float)},
            )
            row["base"] += flt(base_amount)
            if currency:
                row["currencies"][currency] += flt(amount)

        default_mode_of_payment = _get_default_mode_of_payment(self.pos_profile)

        for row in self.get("pos_transactions", []):
            invoice = row.get("sales_invoice") or row.get("pos_invoice")
            if not invoice:
                continue

            doctype = "Sales Invoice" if row.get("sales_invoice") else "POS Invoice"
            if not frappe.db.exists(doctype, invoice):
                continue

            invoice_doc = frappe.get_cached_doc(doctype, invoice)
            currency = invoice_doc.get("currency") or company_currency
            conversion_rate = (
                invoice_doc.get("conversion_rate")
                or invoice_doc.get("exchange_rate")
                or invoice_doc.get("target_exchange_rate")
                or invoice_doc.get("plc_conversion_rate")
                or 1
            )

            sales_breakdown[currency] += flt(invoice_doc.get("grand_total") or 0)
            net_breakdown[currency] += flt(invoice_doc.get("net_total") or 0)

            for payment in invoice_doc.get("payments", []):
                update_payment_breakdown(
                    payment.mode_of_payment,
                    get_base_value(payment, "amount", "base_amount", conversion_rate),
                    currency,
                    payment.amount,
                )

            change_amount = invoice_doc.get("change_amount") or 0
            if change_amount:
                update_payment_breakdown(
                    default_mode_of_payment,
                    -get_base_value(
                        invoice_doc,
                        "change_amount",
                        "base_change_amount",
                        conversion_rate,
                    ),
                    currency,
                    -change_amount,
                )

        mode_summaries = []
        payment_breakdown_copy = payment_breakdown.copy()
        for detail in self.get("payment_reconciliation", []):
            mop = detail.mode_of_payment
            breakdown = payment_breakdown_copy.pop(mop, None)
            currencies = []
            if breakdown:
                currencies = [
                    frappe._dict({"currency": currency, "amount": amount})
                    for currency, amount in sorted(breakdown["currencies"].items())
                    if amount
                ]

            base_total = flt(detail.expected_amount) - flt(detail.opening_amount)

            mode_summaries.append(
                frappe._dict(
                    {
                        "mode_of_payment": mop,
                        "base_amount": base_total,
                        "opening_amount": flt(detail.opening_amount),
                        "expected_amount": flt(detail.expected_amount),
                        "difference": flt(detail.difference),
                        "currency_breakdown": currencies,
                    }
                )
            )

        for mop, breakdown in payment_breakdown_copy.items():
            mode_summaries.append(
                frappe._dict(
                    {
                        "mode_of_payment": mop,
                        "base_amount": breakdown["base"],
                        "opening_amount": 0,
                        "expected_amount": breakdown["base"],
                        "difference": 0,
                        "currency_breakdown": [
                            frappe._dict({"currency": currency, "amount": amount})
                            for currency, amount in sorted(breakdown["currencies"].items())
                            if amount
                        ],
                    }
                )
            )

        sales_currency_breakdown = [
            frappe._dict({"currency": currency, "amount": amount})
            for currency, amount in sorted(sales_breakdown.items())
            if amount
        ]
        net_currency_breakdown = [
            frappe._dict({"currency": currency, "amount": amount})
            for currency, amount in sorted(net_breakdown.items())
            if amount
        ]

        return frappe.render_template(
            "pos_next/pos_next/doctype/pos_closing_shift/closing_shift_details.html",
            {
                "data": self,
                "currency": company_currency,
                "company_currency": company_currency,
                "mode_summaries": mode_summaries,
                "sales_currency_breakdown": sales_currency_breakdown,
                "net_currency_breakdown": net_currency_breakdown,
            },
        )


@frappe.whitelist()
def get_cashiers(doctype, txt, searchfield, start, page_len, filters):
    cashiers_list = frappe.get_all("POS Profile User", filters=filters, fields=["user"])
    result = []
    for cashier in cashiers_list:
        user_email = frappe.get_value("User", cashier.user, "email")
        if user_email:
            # Return list of tuples in format (value, label) where value is user ID and label shows both ID and email
            result.append([cashier.user, f"{cashier.user} ({user_email})"])
    return result


@frappe.whitelist()
def get_pos_invoices(pos_opening_shift, doctype=None):
    if not doctype:
        pos_profile = frappe.db.get_value("POS Opening Shift", pos_opening_shift, "pos_profile")
        use_pos_invoice = False
        doctype = "POS Invoice" if use_pos_invoice else "Sales Invoice"
    submit_printed_invoices(pos_opening_shift, doctype)
    cond = " and ifnull(consolidated_invoice,'') = ''" if doctype == "POS Invoice" else ""
    data = frappe.db.sql(
        f"""
	select
		name
	from
		`tab{doctype}`
	where
		docstatus = 1 and posa_pos_opening_shift = %s{cond}
	""",
        (pos_opening_shift),
        as_dict=1,
    )

    data = [frappe.get_doc(doctype, d.name).as_dict() for d in data]

    return data


def _get_default_mode_of_payment(pos_profile):
    return frappe.db.get_value(
        "POS Payment Method",
        {"parent": pos_profile, "parenttype": "POS Profile", "default": 1},
        "mode_of_payment",
    )


def _aggregate_payment(payments, mode_of_payment, amount, opening_amount=0):
    """Add or update payment amount for a mode of payment."""
    for pay in payments:
        if pay.mode_of_payment == mode_of_payment:
            pay.expected_amount += flt(amount)
            return
    payments.append(frappe._dict({
        "mode_of_payment": mode_of_payment,
        "opening_amount": opening_amount,
        "expected_amount": flt(amount) + opening_amount,
    }))


def _aggregate_tax(taxes, account_head, rate, amount):
    """Add or update tax amount for an account."""
    for tax in taxes:
        if tax.account_head == account_head and tax.rate == rate:
            tax.amount += amount
            return
    taxes.append(frappe._dict({
        "account_head": account_head,
        "rate": rate,
        "amount": amount,
    }))


def _process_invoice(invoice, invoice_field, company_currency, default_mode, payments, taxes, summary):
    """Process a single invoice and update aggregates."""
    conversion_rate = invoice.get("conversion_rate")
    is_return = invoice.get("is_return", 0)

    base_grand_total = get_base_value(invoice, "grand_total", "base_grand_total", conversion_rate)
    base_net_total = get_base_value(invoice, "net_total", "base_net_total", conversion_rate)

    # Credit returns with no payment rows were added to customer credit —
    # no money entered or left the drawer.  Skip entirely.
    if is_return and not invoice.payments:
        return frappe._dict({
            invoice_field: invoice.name,
            "posting_date": invoice.posting_date,
            "grand_total": 0,
            "transaction_currency": invoice.get("currency") or company_currency,
            "transaction_amount": flt(invoice.get("grand_total")),
            "customer": invoice.customer,
            "is_return": is_return,
            "return_against": invoice.get("return_against"),
        })

    # Build transaction record
    transaction = frappe._dict({
        invoice_field: invoice.name,
        "posting_date": invoice.posting_date,
        "grand_total": base_grand_total,
        "transaction_currency": invoice.get("currency") or company_currency,
        "transaction_amount": flt(invoice.get("grand_total")),
        "customer": invoice.customer,
        "is_return": is_return,
        "return_against": invoice.get("return_against") if is_return else None,
    })

    # Update summary totals
    summary["grand_total"] += base_grand_total
    summary["net_total"] += base_net_total
    summary["total_quantity"] += flt(invoice.total_qty)

    if is_return:
        summary["returns_total"] += abs(base_grand_total)
        summary["returns_count"] += 1
    else:
        summary["sales_total"] += base_grand_total
        summary["sales_count"] += 1

    # Process taxes
    for t in invoice.taxes:
        tax_amount = get_base_value(t, "tax_amount", "base_tax_amount", conversion_rate)
        _aggregate_tax(taxes, t.account_head, t.rate, tax_amount)

    # Process payments
    #
    # Cross-branch return safety net (Layer 3):
    # Return invoices may carry foreign payment modes from the original
    # invoice's POS profile.  Remap unknown modes to the default mode so the
    # reconciliation table stays clean.
    known_modes = {pay.mode_of_payment for pay in payments}

    # Aggregate each payment row's amount into the reconciliation buckets.
    for p in invoice.payments:
        amount = get_base_value(p, "amount", "base_amount", conversion_rate)
        mode = p.mode_of_payment

        if is_return and mode not in known_modes:
            mode = default_mode

        _aggregate_payment(payments, mode, amount)

    # Subtract change_amount once from the default mode.  change_amount is an
    # invoice-level field — the customer overpaid and received change back,
    # so the drawer's net gain is (sum of cash rows − change).  Handling it
    # outside the loop avoids double-subtraction when multiple payment rows
    # share the same mode.
    base_change = get_base_value(invoice, "change_amount", "base_change_amount", conversion_rate)
    if base_change:
        _aggregate_payment(payments, default_mode, -base_change)

    return transaction


def get_closing_shift(opening_shift):
    closing = frappe.db.get_value("POS Opening Shift", opening_shift, "pos_closing_shift")
    if closing and frappe.db.get_value("POS Closing Shift", closing, "docstatus") in (0, 1):
        return closing


def get_payment_method_currency(mode_of_payment):
    return "EUR" if re.search(r"\bEUR\b", mode_of_payment or "", re.IGNORECASE) else None


def round_to_note(amount, note=5):
    return flt(round(flt(amount) / note) * note, 2)


def get_difference_account(pos_profile):
    return frappe.db.get_value("POS Profile", pos_profile, "brocki_cash_difference_account")


def get_payment_account(closing_shift, mode_of_payment):
    account = _get_invoice_payment_account(
        "si.posa_pos_opening_shift = %s", closing_shift.pos_opening_shift, mode_of_payment
    ) or _get_invoice_payment_account(
        "si.pos_profile = %s", closing_shift.pos_profile, mode_of_payment
    ) or frappe.db.get_value(
        "Mode of Payment Account",
        {"parent": mode_of_payment, "company": closing_shift.company},
        "default_account",
    )
    if not account:
        frappe.throw(
            _("No account found for the payment method {0} in company {1}.").format(
                mode_of_payment, closing_shift.company
            )
        )
    return account


def _get_invoice_payment_account(condition, value, mode_of_payment):
    rows = frappe.db.sql(
        f"""
        select p.account
        from `tabSales Invoice Payment` p
        join `tabSales Invoice` si on si.name = p.parent
        where {condition} and si.docstatus = 1 and p.mode_of_payment = %s
        order by si.posting_date desc, si.creation desc
        limit 1
        """,
        (value, mode_of_payment),
        as_dict=True,
    )
    return rows[0].account if rows else None


def make_difference_entry(closing_shift, lines):
    from erpnext.accounts.utils import get_account_currency
    from erpnext.setup.utils import get_exchange_rate

    difference_account = get_difference_account(closing_shift.pos_profile)
    if not difference_account:
        frappe.throw(
            _("Set the Cash Difference Account in the POS Profile {0} to book the counted difference.").format(
                closing_shift.pos_profile
            ),
            title=_("Cash Difference Account missing"),
        )

    company_currency = frappe.get_cached_value("Company", closing_shift.company, "default_currency")
    cost_center = frappe.db.get_value("POS Profile", closing_shift.pos_profile, "cost_center")
    posting_date = nowdate()

    def row(account, amount):
        currency = get_account_currency(account)
        rate = 1 if currency == company_currency else get_exchange_rate(currency, company_currency, posting_date)
        is_profit_and_loss = frappe.get_cached_value("Account", account, "report_type") == "Profit and Loss"
        return {
            "account": account,
            "cost_center": cost_center if is_profit_and_loss else None,
            "account_currency": currency,
            "exchange_rate": rate,
            "debit_in_account_currency": flt(amount / rate, 2) if amount > 0 else 0,
            "credit_in_account_currency": flt(-amount / rate, 2) if amount < 0 else 0,
            "debit": amount if amount > 0 else 0,
            "credit": -amount if amount < 0 else 0,
        }

    accounts = [row(account, amount) for account, amount in lines.items()]
    accounts.append(row(difference_account, -sum(lines.values())))

    entry = frappe.get_doc({
        "doctype": "Journal Entry",
        "voucher_type": "Journal Entry",
        "company": closing_shift.company,
        "posting_date": posting_date,
        "multi_currency": int(any(a["account_currency"] != company_currency for a in accounts)),
        "user_remark": _("Cash difference {0} ({1})").format(closing_shift.name, closing_shift.pos_profile),
        "accounts": accounts,
    })
    entry.flags.ignore_permissions = True
    entry.insert()
    entry.submit()
    return entry.name


def create_closing_shift(opening_shift):
    opening = frappe.get_doc("POS Opening Shift", opening_shift)
    closing = frappe.get_doc(make_closing_shift_from_opening(opening.as_json()))
    closing.flags.ignore_permissions = True
    closing.insert()
    return closing.name


REGISTER_EVENT_FIELDS = {
    "Drawer Open": "manual_drawer_opens",
    "Receipt Reprint": "receipt_reprints",
    "Receipt Cleared": "receipts_cleared",
}


def count_register_events(opening_shift):
    return {
        field: frappe.db.count("Cash Drawer Log", {"pos_opening_shift": opening_shift, "event": event})
        for event, field in REGISTER_EVENT_FIELDS.items()
    }


def make_closing_shift_from_opening(opening_shift):
    opening_shift = json.loads(opening_shift)

    submit_printed_invoices(opening_shift.get("name"), "Sales Invoice")

    # Initialize closing shift document
    closing_shift = frappe.new_doc("POS Closing Shift")
    closing_shift.update({
        "pos_opening_shift": opening_shift.get("name"),
        "period_start_date": opening_shift.get("period_start_date"),
        "period_end_date": frappe.utils.get_datetime(),
        "pos_profile": opening_shift.get("pos_profile"),
        "user": opening_shift.get("user"),
        "company": opening_shift.get("company"),
    })

    summary, pos_transactions = calculate_totals(closing_shift, opening_shift)

    # Build response with display-only fields
    result = closing_shift.as_dict()
    result.update({
        "returns_total": summary["returns_total"],
        "returns_count": summary["returns_count"],
        "sales_total": summary["sales_total"],
        "sales_count": summary["sales_count"],
        "pos_transactions": pos_transactions,  # Include return info for display
    })

    return result


def calculate_totals(closing_shift, opening_shift):
    """
    Fill totals and child tables of a closing shift from the opening shift
    invoices and payments. Returns (summary, pos_transactions with return info).
    """
    doctype = "Sales Invoice"
    invoice_field = "sales_invoice"

    company_currency = frappe.get_cached_value("Company", closing_shift.company, "default_currency")
    default_mode = _get_default_mode_of_payment(opening_shift.get("pos_profile"))

    # Initialize collections
    payments = []
    taxes = []
    pos_transactions = []

    # Summary for tracking totals
    summary = {
        "grand_total": 0, "net_total": 0, "total_quantity": 0,
        "returns_total": 0, "returns_count": 0,
        "sales_total": 0, "sales_count": 0,
    }

    # Add opening balances to payments
    for detail in opening_shift.get("balance_details", []):
        opening_amount = flt(detail.get("amount"))
        payments.append(frappe._dict({
            "mode_of_payment": detail.get("mode_of_payment"),
            "opening_amount": opening_amount,
            "expected_amount": opening_amount,
        }))

    # Process invoices
    invoices = get_pos_invoices(opening_shift.get("name"), doctype)
    for invoice in invoices:
        txn = _process_invoice(invoice, invoice_field, company_currency, default_mode, payments, taxes, summary)
        pos_transactions.append(txn)

    # Update closing shift with totals
    closing_shift.grand_total = summary["grand_total"]
    closing_shift.net_total = summary["net_total"]
    closing_shift.total_quantity = summary["total_quantity"]

    # Set child tables (without return info - that's for display only)
    closing_shift.set("pos_transactions", [
        {k: v for k, v in txn.items() if k not in ("is_return", "return_against")}
        for txn in pos_transactions
    ])
    closing_shift.set("payment_reconciliation", payments)
    closing_shift.set("taxes", taxes)

    return summary, pos_transactions


def submit_printed_invoices(pos_opening_shift, doctype):
    invoices_list = frappe.get_all(
        doctype,
        filters={
            "posa_pos_opening_shift": pos_opening_shift,
            "docstatus": 0,
            "posa_is_printed": 1,
        },
    )
    for invoice in invoices_list:
        invoice_doc = frappe.get_doc(doctype, invoice.name)
        invoice_doc.submit()
