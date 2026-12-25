# -*- coding: utf-8 -*-
# Copyright (c) 2026, POS Next and contributors
# For license information, please see license.txt

"""Close every shift that is still open at midnight.

The closing shift is only created as a draft with the expected amounts.
The cash is counted later in the desk, which submits the closing shift.
Invoices that a terminal syncs after this ran keep their original shift
and update all expected values accordingly.
"""

import frappe
from frappe.utils import nowdate


def auto_close_open_shifts():
	from pos_next.pos_next.doctype.pos_closing_shift.pos_closing_shift import create_closing_shift

	open_shifts = frappe.get_all(
		"POS Opening Shift",
		filters={
			"docstatus": 1,
			"status": "Open",
			"pos_closing_shift": ["is", "not set"],
			"posting_date": ["<", nowdate()],
		},
		pluck="name",
	)

	for name in open_shifts:
		try:
			create_closing_shift(name)
			frappe.db.commit()
		except Exception:
			frappe.db.rollback()
			frappe.log_error(frappe.get_traceback(), f"Auto-close POS shift {name}")
