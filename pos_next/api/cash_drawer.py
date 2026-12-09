"""Audit log for manual cash drawer events."""

import frappe
from frappe.utils import now_datetime

from pos_next.pos_next.doctype.pos_closing_shift.pos_closing_shift import (
	count_manual_drawer_opens,
	get_submitted_closing_shift,
)


@frappe.whitelist()
def log_cash_drawer_open(pos_profile=None, pos_opening_shift=None, opened_at=None):
	"""Record a manual cash drawer event."""
	doc = frappe.get_doc({
		"doctype": "Cash Drawer Log",
		"opened_at": opened_at or now_datetime(),
		"cashier": frappe.session.user,
		"pos_profile": pos_profile,
		"pos_opening_shift": pos_opening_shift,
	})
	doc.insert(ignore_permissions=True)

	closing = pos_opening_shift and get_submitted_closing_shift(pos_opening_shift)
	if closing:
		frappe.db.set_value(
			"POS Closing Shift", closing, "manual_drawer_opens", count_manual_drawer_opens(pos_opening_shift)
		)
	return doc.name
