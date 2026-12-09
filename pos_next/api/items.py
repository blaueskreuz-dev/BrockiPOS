# Copyright (c) 2024, POS Next and contributors
# For license information, please see license.txt

import frappe
from frappe import _
from frappe.query_builder import DocType

ITEM_RESULT_FIELDS = [
	"name as item_code",
	"item_name",
	"description",
	"stock_uom",
	"image",
	"item_group",
	"custom_company",
	"custom_no_cart_discount",
	"brocki_pos_button_color",
	"brocki_pos_ordering_key",
	"brocki_pos_allow_returns",
	"custom_receipt_label",
	"disabled",
]

POS_ORDERING_SQL = (
	"(IFNULL(i.brocki_pos_ordering_key, 0) = 0) ASC, i.brocki_pos_ordering_key ASC, i.item_name ASC"
)


def _get_item_group_with_descendants(item_group):
	"""Get an item group and all its descendants using nested set model."""
	if not item_group:
		return []

	ItemGroup = DocType("Item Group")

	group_data = (
		frappe.qb.from_(ItemGroup)
		.select(ItemGroup.lft, ItemGroup.rgt, ItemGroup.is_group)
		.where(ItemGroup.name == item_group)
		.run(as_dict=True)
	)

	if not group_data:
		return [item_group]

	group = group_data[0]
	if not group.is_group:
		return [item_group]

	descendants = (
		frappe.qb.from_(ItemGroup)
		.select(ItemGroup.name)
		.where(ItemGroup.lft > group.lft)
		.where(ItemGroup.rgt < group.rgt)
		.run(pluck="name")
	)

	return [item_group] + list(descendants)


def _build_item_base_conditions(pos_profile_doc):
	"""Build the SQL WHERE conditions and params for the POS item list."""
	conditions = [
		"i.disabled = 0",
		"i.is_sales_item = 1",
		"IFNULL(i.variant_of, '') = ''",
		"i.has_variants = 0",
	]
	params = []

	if pos_profile_doc.company:
		conditions.append("IFNULL(i.custom_company, '') IN (%s, '')")
		params.append(pos_profile_doc.company)

	allowed_groups = set()
	for row in pos_profile_doc.get("item_groups") or []:
		allowed_groups.update(_get_item_group_with_descendants(row.item_group))
	if allowed_groups:
		placeholders = ", ".join(["%s"] * len(allowed_groups))
		conditions.append(f"i.item_group IN ({placeholders})")
		params.extend(allowed_groups)

	return conditions, params


@frappe.whitelist()
def get_items(pos_profile):
	"""Get all POS items for the profile.

	The POS shows a small, fixed set of item buttons, so there is no search,
	filtering or paging: every sellable item is returned, sorted by
	POS Ordering Key.
	"""
	try:
		pos_profile_doc = frappe.get_cached_doc("POS Profile", pos_profile)
		conditions, params = _build_item_base_conditions(pos_profile_doc)

		item_columns = ", ".join([f"i.{col}" for col in ITEM_RESULT_FIELDS])
		where_clause = " AND ".join(conditions)

		items = frappe.db.sql(
			f"""
			SELECT {item_columns}
			FROM `tabItem` i
			WHERE {where_clause}
			ORDER BY {POS_ORDERING_SQL}
			""",
			tuple(params),
			as_dict=1,
		)

		for item in items:
			item["uom"] = item["stock_uom"]
			item["conversion_factor"] = 1
			item["warehouse"] = pos_profile_doc.warehouse

		return items
	except Exception as e:
		frappe.log_error(frappe.get_traceback(), "Get Items Error")
		frappe.throw(_("Error fetching items: {0}").format(str(e)))
