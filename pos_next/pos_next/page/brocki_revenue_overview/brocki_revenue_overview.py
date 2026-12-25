from collections import defaultdict

import frappe
from frappe import _
from frappe.utils import add_days, date_diff, flt, getdate

TOTAL = "COALESCE(NULLIF(si.base_rounded_total, 0), si.base_grand_total)"
FILTERS = (
	"si.docstatus = 1 AND si.pos_profile IN %(profiles)s"
	" AND si.posting_date BETWEEN %(from_date)s AND %(to_date)s"
)
ROLES = ("System Manager", "Sales Manager", "BKCH Brocki Manager", "BKCH Brocki User")
KEYS = ("sales", "sales_count", "returns", "expenses")


@frappe.whitelist()
def get_data(from_date, to_date):
	frappe.only_for(ROLES)
	from_date, to_date = getdate(from_date), getdate(to_date)
	# Only the POS Profiles the user may see (User Permissions), e.g. a Brocki User sees his own Brocki
	profiles = tuple(frappe.get_list("POS Profile", pluck="name"))
	if not profiles:
		frappe.throw(_("No POS Profile permitted"), frappe.PermissionError)
	days = date_diff(to_date, from_date) + 1
	if days < 1:
		frappe.throw(_("From date must not be after to date"))

	label = "%d.%m." if days <= 92 else "%m.%Y"
	labels = list(dict.fromkeys(add_days(from_date, i).strftime(label) for i in range(days)))

	brockis = defaultdict(lambda: dict.fromkeys(KEYS, 0))
	trend = defaultdict(lambda: [0] * len(labels))
	for row in _daily(from_date, to_date, profiles):
		for key in KEYS:
			brockis[row.pos_profile][key] += flt(row[key])
		trend[row.pos_profile][labels.index(row.posting_date.strftime(label))] += flt(row.sales - row.returns)

	return {
		"brockis": sorted(
			({"pos_profile": name, "revenue": b["sales"] - b["returns"], **b} for name, b in brockis.items()),
			key=lambda b: b["revenue"],
			reverse=True,
		),
		"trend": {"labels": labels, "datasets": [{"name": n, "values": trend[n]} for n in sorted(trend)]},
		"items": _items(from_date, to_date, profiles),
	}


def _daily(from_date, to_date, profiles):
	return frappe.db.sql(
		f"""
		SELECT si.pos_profile, si.posting_date,
			SUM(IF(si.is_return = 0, {TOTAL}, 0)) AS sales,
			SUM(si.is_return = 0) AS sales_count,
			-SUM(IF(si.is_return = 1 AND si.brocki_is_expense = 0, {TOTAL}, 0)) AS returns,
			-SUM(IF(si.brocki_is_expense = 1, {TOTAL}, 0)) AS expenses
		FROM `tabSales Invoice` si
		WHERE {FILTERS}
		GROUP BY si.pos_profile, si.posting_date
		""",
		{"from_date": from_date, "to_date": to_date, "profiles": profiles},
		as_dict=True,
	)


def _items(from_date, to_date, profiles):
	return frappe.db.sql(
		f"""
		SELECT sii.item_name AS name, SUM(sii.base_amount * si.base_grand_total / si.base_total) AS revenue
		FROM `tabSales Invoice Item` sii
		JOIN `tabSales Invoice` si ON si.name = sii.parent
		WHERE {FILTERS} AND si.brocki_is_expense = 0 AND si.base_total != 0
		GROUP BY sii.item_code, sii.item_name
		HAVING revenue > 0
		ORDER BY revenue DESC
		""",
		{"from_date": from_date, "to_date": to_date, "profiles": profiles},
		as_dict=True,
	)
