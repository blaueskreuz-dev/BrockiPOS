import frappe


def execute():
	"""Remove POS Next's script reports (not used by Brocki).

	Frappe doesn't delete Report records whose code disappears, so delete them here.
	"""
	for report in (
		"Sales vs Shifts Report",
		"Cashier Performance Report",
		"Payments and Cash Control Report",
		"Inventory Impact and Fast Movers Report",
		"Offline Sync and System Health Report",
	):
		frappe.delete_doc("Report", report, force=True, ignore_missing=True)
