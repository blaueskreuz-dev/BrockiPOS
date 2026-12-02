# Copyright (c) 2025, BrainWise and contributors
# For license information, please see license.txt

"""
Sales Invoice Hooks
Event handlers for Sales Invoice document events
"""

import frappe
from frappe import _

from pos_next.api.brocki_tax import apply_item_tax_templates


def validate(doc, method=None):
	"""
	Validate hook for Sales Invoice.
	Book the Brocki VAT (always tax-inclusive) per item from the Item Group's tax template.

	Args:
		doc: Sales Invoice document
		method: Hook method name (unused)
	"""
	apply_item_tax_templates(doc)


def update_closed_shift(doc, method=None):
	"""
	An offline invoice can sync after its shift was closed (Shifts auto close at midnight).

	Because those offline invoices get synced into the same old shift we recalculate expected amounts.
	This is kind of a workaround because the processes of the brockis are not really shift oriented.

	Ususally the cash register gets cleared and counted after each shift, not here tho so we close shifts
	at midnight and cash registers are cleared whenever...
	"""
	shift = doc.get("posa_pos_opening_shift")
	if not shift:
		return
	closing = frappe.db.get_value("POS Opening Shift", shift, "pos_closing_shift")
	if closing and frappe.db.get_value("POS Closing Shift", closing, "docstatus") == 1:
		frappe.get_doc("POS Closing Shift", closing).refresh_totals()


def before_cancel(doc, method=None):
	"""
	Before Cancel hook for Sales Invoice.
	Cancel any credit redemption journal entries.

	Args:
		doc: Sales Invoice document
		method: Hook method name (unused)
	"""
	try:
		from pos_next.api.credit_sales import cancel_credit_journal_entries
		cancel_credit_journal_entries(doc.name)
	except Exception as e:
		frappe.log_error(
			title="Credit Sale JE Cancellation Error",
			message=f"Invoice: {doc.name}, Error: {str(e)}\n{frappe.get_traceback()}"
		)
		# Don't block invoice cancellation if JE cancellation fails
		frappe.msgprint(
			_("Warning: Some credit journal entries may not have been cancelled. Please check manually."),
			alert=True,
			indicator="orange"
		)
