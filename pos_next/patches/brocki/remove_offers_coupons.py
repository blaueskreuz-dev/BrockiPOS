import frappe


def execute():
	"""Remove POS Next's offers, coupons and promotions (not used by Brocki).

	Frappe doesn't drop doctypes or custom fields that disappear from the code,
	so delete them here. ERPNext's own Pricing Rule and Promotional Scheme stay.
	"""
	for field in ("Pricing Rule-custom_pos_only", "Promotional Scheme-custom_pos_only"):
		frappe.delete_doc("Custom Field", field, force=True, ignore_missing=True)

	# Child tables and the usage log link to the parents, so delete them first
	for doctype in (
		"POS Offer Detail",
		"POS Coupon Detail",
		"One Time Customer Offer Usage",
		"Referral Code",
		"POS Coupon",
		"POS Offer",
	):
		frappe.delete_doc("DocType", doctype, force=True, ignore_missing=True)
