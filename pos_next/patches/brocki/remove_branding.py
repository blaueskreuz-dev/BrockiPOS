import frappe


def execute():
	"""Remove POS Next's BrainWise branding (footer config and tampering monitor).

	Frappe doesn't drop doctypes that disappear from the code, so delete it here.
	"""
	frappe.delete_doc("DocType", "BrainWise Branding", force=True, ignore_missing=True)
