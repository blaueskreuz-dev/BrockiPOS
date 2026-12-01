# -*- coding: utf-8 -*-
"""
Brocki VAT rates.

We operate under a non-profit organization which means we use flat-rate tax rules (Pauschalstuersatz).
This basically just means that every item has two different tax rates:

- Intenral: The flat rate from the Item Tax Template on the item's
  Item Group. This is what lands on the VAT account and in the FIBU.
- Shown (external): The legal rate the customer sees on screen and on the
  receipt, stored in the custom Select field "Kunden-MWST-Satz" on Item Group.
  The frontend loads it once at startup via get_tax_rates(). It is never booked on sales invoices.

IMPORTANT!
The shown rate is read from the direct item_group only, without further parenting!
The booked template follows ERPNext's rule (own group first, then its ancestors).
"""

import frappe
from erpnext.stock.get_item_details import _get_item_tax_template, get_item_tax_map
from frappe.utils.nestedset import get_ancestors_of

from pos_next.api.items import _get_item_group_with_descendants


def _get_item_tax_template_from_item_group(args, item_group):
	"""Item Tax Template of the group, else of its nearest ancestor that has one.

	Same as ERPNext's helper of the same name, which only exists in newer v15
	releases, so we keep our own copy.
	"""
	for group in [item_group, *get_ancestors_of("Item Group", item_group)]:
		template = _get_item_tax_template(args, frappe.get_cached_doc("Item Group", group).taxes)
		if template:
			return template
	return None

# Fieldname of the "Kunden-MWST-Satz" custom field on Item Group
# (Select, options "8.1", "2.6", "0.0")
CUSTOMER_VAT_FIELD = "kundenmwstsatz"


def parse_vat_rate(raw):
	"""Turn a Select value ("8.1", "2.6", "0.0") into a float. Empty → None."""
	return float(raw) if raw else None


@frappe.whitelist()
def get_tax_rates(pos_profile):
	"""Return {item_group: rate_or_None} for the Item Groups the POS Profile can load.

	That is the groups configured on the profile plus all their descendants, the
	same rule get_items uses. Without configured groups, all groups are returned.

	There is no point in loading and caching all rates for all item groups in this case
	"""
	filters = {}
	configured = frappe.get_all(
		"POS Item Group", filters={"parent": pos_profile}, pluck="item_group"
	)
	if configured:
		allowed = set()
		for group in configured:
			allowed.update(_get_item_group_with_descendants(group))
		filters = {"name": ["in", list(allowed)]}

	groups = frappe.get_all("Item Group", filters=filters, fields=["name", CUSTOMER_VAT_FIELD])
	return {g.name: parse_vat_rate(g.get(CUSTOMER_VAT_FIELD)) for g in groups}


def apply_item_tax_templates(doc):
	"""Book each item of a POS Sales Invoice with the Item Tax Template of its Item Group.

	The tax rows still come from the POS Profile's tax template. The Item Tax
	Template only overrides the rate for accounts that also appear in those rows,
	so both have to use the same VAT account. An item whose group has no template
	is booked at the profile template's rate. The VAT is always booked as included 
	in the price. Returns keep the rates copied from their original invoice.
	"""
	if not doc.pos_profile or doc.get("is_return"):
		return

	# The VAT row(s) from the profile's tax template. Brocki prices always include VAT.
	vat_rows = [tax for tax in doc.taxes if tax.charge_type == "On Net Total"]
	if not vat_rows:
		return

	for tax in vat_rows:
		tax.included_in_print_rate = 1

	for item in doc.items:
		template = None
		if item.item_group:
			template = _get_item_tax_template_from_item_group(
				{
					"company": doc.company,
					"posting_date": doc.posting_date,
					"tax_category": doc.get("tax_category"),
					"base_net_rate": item.base_net_rate,
					"item_tax_template": item.get("item_tax_template"),
				},
				item.item_group,
			)
		item.item_tax_template = template
		item.item_tax_rate = get_item_tax_map(doc.company, template)

	doc.calculate_taxes_and_totals()
