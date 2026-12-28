"""Audit log of cash register events."""

import frappe
from frappe.utils import now_datetime

from pos_next.pos_next.doctype.pos_closing_shift.pos_closing_shift import (
	count_register_events,
	get_closing_shift,
)


@frappe.whitelist()
def log_event(
	event="Drawer Open", pos_profile=None, pos_opening_shift=None, opened_at=None, invoice=None, amount=None
):
	doc = frappe.get_doc({
		"doctype": "Cash Drawer Log",
		"event": event,
		"opened_at": opened_at or now_datetime(),
		"cashier": frappe.session.user,
		"pos_profile": pos_profile,
		"pos_opening_shift": pos_opening_shift,
		"invoice": invoice,
		"amount": amount,
	})
	doc.insert(ignore_permissions=True)

	closing = pos_opening_shift and get_closing_shift(pos_opening_shift)
	if closing:
		frappe.db.set_value("POS Closing Shift", closing, count_register_events(pos_opening_shift))
	return doc.name
