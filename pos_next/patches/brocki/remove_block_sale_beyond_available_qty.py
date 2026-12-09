import frappe


def execute():
	frappe.delete_doc(
		"Custom Field",
		"POS Profile-posa_block_sale_beyond_available_qty",
		force=True,
		ignore_missing=True,
	)
