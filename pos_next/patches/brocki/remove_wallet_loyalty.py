import frappe


def execute():
	"""Remove POS Next's wallet / loyalty system (not used by Brocki).

	ERPNext's own Loyalty Program is untouched. Frappe doesn't drop doctypes or
	custom fields that disappear from the code, so delete them here.
	"""
	frappe.delete_doc("Custom Field", "Mode of Payment-is_wallet_payment", force=True, ignore_missing=True)

	# Transactions link to Wallet, so delete them first
	for doctype in ("Wallet Transaction", "Wallet"):
		frappe.delete_doc("DocType", doctype, force=True, ignore_missing=True)
