"""Audit log for manual cash drawer events."""

import frappe
from frappe.utils import now_datetime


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
	return doc.name
