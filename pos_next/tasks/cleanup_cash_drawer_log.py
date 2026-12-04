import frappe
from frappe.utils import add_days, now_datetime


def cleanup_cash_drawer_log():
	"""Delete Cash Drawer Log entries older than 7 days."""
	frappe.db.delete("Cash Drawer Log", {"opened_at": ("<", add_days(now_datetime(), -7))})
	frappe.db.commit()
