import frappe


def execute():
	for fieldname in ("pos_profile", "posa_pos_opening_shift"):
		frappe.delete_doc("Custom Field", f"Sales Order-{fieldname}", force=True, ignore_missing=True)
