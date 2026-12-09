import frappe


def execute():
	for fieldname in ("posa_block_sale_beyond_available_qty", "posa_cash_mode_of_payment"):
		frappe.delete_doc("Custom Field", f"POS Profile-{fieldname}", force=True, ignore_missing=True)
