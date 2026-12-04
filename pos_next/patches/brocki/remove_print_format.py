import frappe
from frappe.custom.doctype.property_setter.property_setter import make_property_setter


def execute():
	"""
 	Stop using a print format on POS Profile.
	"""
	frappe.db.set_value("POS Profile", {"print_format": ["is", "set"]}, "print_format", None, update_modified=False)
	frappe.delete_doc("Print Format", "POS Next Receipt", force=True, ignore_missing=True)
	make_property_setter("POS Profile", "print_format", "hidden", 1, "Check", validate_fields_for_doctype=False)
