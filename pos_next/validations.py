# -*- coding: utf-8 -*-
# Copyright (c) 2024, POS Next and contributors
# For license information, please see license.txt

from __future__ import unicode_literals
import re

import frappe
from frappe import _


def validate_item(doc, method):
	"""
	Validate Item doctype
	- Allow items with or without company
	- Items without company are treated as global items (available to all companies)
	- Explicitly set custom_company to empty string for new global items
	"""
	# Only set custom_company for new items, don't modify existing items
	if doc.is_new():
		if not doc.get("custom_company"):
			doc.custom_company = ""

	color = (doc.get("brocki_pos_button_color") or "").strip()
	if color and not re.fullmatch(r"#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})", color):
		frappe.throw(_("POS Button Color must be a hex color code."))
	doc.brocki_pos_button_color = color


def validate_pos_profile(doc, method):
	if doc.brocki_receipt_logo and not doc.brocki_receipt_logo.lower().endswith(".svg"):
		frappe.throw(_("Receipt Logo must be an SVG file."))

	pin = (doc.get("brocki_more_actions_pin") or "").strip()
	if pin and not re.fullmatch(r"\d{4}", pin):
		frappe.throw(_("More Actions PIN must be exactly 4 digits."))
	doc.brocki_more_actions_pin = pin


@frappe.whitelist()
def item_query(doctype, txt, searchfield, start, page_len, filters):
	"""
	Custom query to filter items by company
	- If company is specified in filters, show:
	  1. Items belonging to that company
	  2. Global items (where custom_company is empty)
	- If no company specified, show all items
	"""
	import json

	# Parse filters if it's a string (when called from frontend)
	if isinstance(filters, str):
		filters = json.loads(filters)

	conditions = ["disabled = 0"]
	values = []

	if txt:
		conditions.append(f"({searchfield} LIKE %s OR item_name LIKE %s)")
		values.extend([f"%{txt}%", f"%{txt}%"])

	company = filters.get("company") if filters else None

	if company:
		# Show items for specific company + global items
		conditions.append("(custom_company = %s OR custom_company IS NULL OR custom_company = '')")
		values.append(company)

	query = f"""
		SELECT name, item_name, item_group
		FROM `tabItem`
		WHERE {' AND '.join(conditions)}
		ORDER BY
			CASE WHEN name LIKE %s THEN 0 ELSE 1 END,
			item_name
		LIMIT %s, %s
	"""

	values.extend([f"{txt}%", start, page_len])

	return frappe.db.sql(query, values)
