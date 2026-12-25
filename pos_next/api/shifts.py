# -*- coding: utf-8 -*-
# Copyright (c) 2024, POS Next and contributors
# For license information, please see license.txt

from __future__ import unicode_literals
import json
from urllib.parse import quote
import frappe
from frappe import _
from frappe.utils import flt, get_datetime, nowdate, nowtime


@frappe.whitelist()
def get_opening_dialog_data():
	"""Get data required for opening shift dialog"""
	data = {}

	# Get POS Profiles where current user is defined in POS Profile User table
	pos_profiles_data = frappe.db.sql(
		"""
		SELECT DISTINCT p.name, p.company, p.currency, p.warehouse, p.selling_price_list
		FROM `tabPOS Profile` p
		INNER JOIN `tabPOS Profile User` u ON u.parent = p.name
		WHERE p.disabled = 0 AND u.user = %s
		ORDER BY p.name
		""",
		frappe.session.user,
		as_dict=1,
	)

	data["pos_profiles_data"] = pos_profiles_data

	# Derive companies from accessible POS Profiles
	company_names = []
	for profile in pos_profiles_data:
		if profile.company and profile.company not in company_names:
			company_names.append(profile.company)
	data["companies"] = [{"name": c} for c in company_names]

	# Get payment methods for POS profiles
	pos_profiles_list = [p.name for p in pos_profiles_data]

	if pos_profiles_list:
		data["payments_method"] = frappe.get_list(
			"POS Payment Method",
			filters={"parent": ["in", pos_profiles_list]},
			fields=["*"],
			limit_page_length=0,
			order_by="parent",
			ignore_permissions=True,
		)

		# Set currency from pos profile
		for mode in data["payments_method"]:
			mode["currency"] = frappe.get_cached_value("POS Profile", mode["parent"], "currency")
	else:
		data["payments_method"] = []

	return data


@frappe.whitelist()
def check_opening_shift(user=None):
	"""Check if user has an open shift"""
	if not user:
		user = frappe.session.user

	open_shifts = frappe.db.get_all(
		"POS Opening Shift",
		filters={
			"user": user,
			"pos_closing_shift": ["is", "not set"],
			"docstatus": 1,
			"status": "Open",
		},
		fields=["name", "pos_profile", "period_start_date"],
		order_by="period_start_date desc",
	)

	if not open_shifts:
		return None

	# Get the latest open shift
	shift_data = open_shifts[0]
	data = {}
	data["pos_opening_shift"] = frappe.get_doc("POS Opening Shift", shift_data["name"])
	data["pos_profile"] = frappe.get_doc("POS Profile", shift_data["pos_profile"])
	data["company"] = frappe.get_doc("Company", data["pos_profile"].company)
	data["company_address"] = get_profile_address(data["pos_profile"])
	data["receipt_logo"] = get_profile_logo(data["pos_profile"])
	# Include server timestamp so frontend can compute shift duration
	# without timezone mismatch (period_start_date is in server timezone)
	data["server_now"] = str(get_datetime())

	return data


@frappe.whitelist()
def create_opening_shift(pos_profile, company, balance_details):
	"""Create a new POS Opening Shift"""
	balance_details = json.loads(balance_details) if isinstance(balance_details, str) else balance_details

	# Check if user already has an open shift
	existing_shift = check_opening_shift(frappe.session.user)
	if existing_shift:
		frappe.throw(_("You already have an open shift: {0}").format(existing_shift["pos_opening_shift"].name))

	new_pos_opening = frappe.get_doc(
		{
			"doctype": "POS Opening Shift",
			"period_start_date": get_datetime(),
			"posting_date": nowdate(),
			"posting_time": nowtime(),
			"user": frappe.session.user,
			"pos_profile": pos_profile,
			"company": company,
			"status": "Open",
		}
	)

	# Add balance details - map opening_amount to amount
	formatted_balance_details = []
	for detail in balance_details:
		formatted_balance_details.append({
			"mode_of_payment": detail.get("mode_of_payment"),
			"amount": detail.get("opening_amount", 0)
		})

	new_pos_opening.set("balance_details", formatted_balance_details)
	new_pos_opening.insert(ignore_permissions=True)
	new_pos_opening.submit()

	data = {}
	data["pos_opening_shift"] = new_pos_opening.as_dict()
	data["pos_profile"] = frappe.get_doc("POS Profile", pos_profile)
	data["company"] = frappe.get_doc("Company", company)
	data["company_address"] = get_profile_address(data["pos_profile"])
	data["receipt_logo"] = get_profile_logo(data["pos_profile"])

	return data


@frappe.whitelist()
def close_shift(opening_shift):
	"""Close the cashier's shift at the POS. The closing shift stays a draft until the cash is counted in the desk."""
	from pos_next.pos_next.doctype.pos_closing_shift.pos_closing_shift import create_closing_shift

	opening = frappe.db.get_value(
		"POS Opening Shift", opening_shift, ["user", "docstatus", "pos_closing_shift"], as_dict=True
	)
	if not opening or opening.docstatus != 1:
		frappe.throw(_("Shift {0} not found").format(opening_shift))
	if opening.user != frappe.session.user and not frappe.has_permission("POS Opening Shift", "write", opening_shift):
		frappe.throw(_("Not permitted"), frappe.PermissionError)
	if opening.pos_closing_shift:
		return opening.pos_closing_shift

	return create_closing_shift(opening_shift)


def get_profile_address(pos_profile):
	"""Address printed on receipts, sent with the shift so it is available offline."""
	if not pos_profile.company_address:
		return None
	return frappe.db.get_value(
		"Address",
		pos_profile.company_address,
		["address_line1", "pincode", "city", "phone"],
		as_dict=True,
	)


def get_profile_logo(pos_profile):
	"""Receipt logo SVG as data URI, sent with the shift so it is available offline."""
	if not pos_profile.brocki_receipt_logo:
		return None
	content = frappe.get_doc("File", {"file_url": pos_profile.brocki_receipt_logo}).get_content()
	return "data:image/svg+xml;charset=utf-8," + quote(content)


@frappe.whitelist()
def get_shift_stats(opening_shift):
	opening_user = frappe.db.get_value("POS Opening Shift", opening_shift, "user")
	if not opening_user:
		frappe.throw(_("Shift {0} not found").format(opening_shift))
	if opening_user != frappe.session.user and not frappe.has_permission(
		"POS Opening Shift", "read", opening_shift
	):
		frappe.throw(_("Not permitted"), frappe.PermissionError)

	invoices = frappe.get_all(
		"Sales Invoice",
		filters={"docstatus": 1, "posa_pos_opening_shift": opening_shift},
		fields=["name", "is_return", "base_grand_total", "base_rounded_total", "base_total"],
	)

	stats = {"total": 0, "sales_count": 0, "items_sold": 0, "items": []}
	if not invoices:
		return stats

	factors = {}
	returns = set()
	for inv in invoices:
		factors[inv.name] = flt(inv.base_grand_total) / flt(inv.base_total) if flt(inv.base_total) else 0
		stats["total"] += flt(inv.base_rounded_total) or flt(inv.base_grand_total)
		if inv.is_return:
			returns.add(inv.name)
		else:
			stats["sales_count"] += 1

	rows = frappe.get_all(
		"Sales Invoice Item",
		filters={"parenttype": "Sales Invoice", "parent": ["in", list(factors)]},
		fields=["parent", "item_code", "item_name", "item_group", "qty", "base_amount"],
	)

	items = {}
	for row in rows:
		qty = flt(row.qty)
		item = items.setdefault(
			row.item_code,
			{"item_code": row.item_code, "item_name": row.item_name, "item_group": row.item_group, "amount": 0, "qty": 0},
		)
		item["amount"] += flt(row.base_amount) * factors[row.parent]
		item["qty"] += qty
		if row.parent not in returns:
			stats["items_sold"] += qty

	stats["items"] = sorted(items.values(), key=lambda i: i["amount"], reverse=True)

	return stats
