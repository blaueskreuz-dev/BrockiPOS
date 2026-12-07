import frappe


def execute():
	frappe.delete_doc("Custom Field", "POS Profile-custom_brands", force=True, ignore_missing=True)

	for doctype in ("POS Brands Detail", "POS Barcode Rules"):
		frappe.delete_doc("DocType", doctype, force=True, ignore_missing=True)
