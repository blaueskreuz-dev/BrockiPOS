# Copyright (c) 2025, BrainWise and contributors
# For license information, please see license.txt

"""
Sales Invoice Hooks
Event handlers for Sales Invoice document events
"""

import frappe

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
