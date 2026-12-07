import frappe


def execute():
	frappe.delete_doc("DocType", "POS Payment Entry Reference", force=True, ignore_missing=True)
