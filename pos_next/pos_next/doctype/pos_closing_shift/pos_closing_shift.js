// Copyright (c) 2020, Youssef Restom and contributors
// For license information, please see license.txt

frappe.ui.form.on("POS Closing Shift", {
	onload: function (frm) {
		frm.set_query("pos_profile", function (doc) {
			return {
				filters: { user: doc.user },
			};
		});

		frm.set_query("user", function (doc) {
			return {
				query: "pos_next.pos_next.doctype.pos_closing_shift.pos_closing_shift.get_cashiers",
				filters: { parent: doc.pos_profile },
			};
		});

		frm.set_query("pos_opening_shift", function (doc) {
			return { filters: { status: "Open", docstatus: 1 } };
		});

		if (frm.is_new()) frm.set_value("period_end_date", frappe.datetime.now_datetime());
		else set_html_data(frm);
	},

	refresh(frm) {
		if (frm.is_new() || !frm.doc.payment_reconciliation?.length) return;
		if (frm.doc.docstatus === 0 || (frm.doc.docstatus === 1 && !frm.doc.cash_counted)) {
			frm.add_custom_button(__("Count Cash"), () => open_count_dialog(frm)).addClass("btn-primary");
		}
		if (frm.doc.docstatus === 0) {
			frm.set_intro(__("Count the cash, then submit. Differences are booked to the cash difference account."), "blue");
		}
	},

	pos_opening_shift(frm) {
		if (frm.doc.pos_opening_shift && frm.doc.user) {
			reset_values(frm);
			frappe.run_serially([
				() => frm.trigger("set_opening_amounts"),
				() => frm.trigger("get_pos_invoices"),
			]);
		}
	},

	set_opening_amounts(frm) {
		return frappe
			.db.get_doc("POS Opening Shift", frm.doc.pos_opening_shift)
			.then(({ balance_details }) => {
				balance_details.forEach((detail) => {
					frm.add_child("payment_reconciliation", {
						mode_of_payment: detail.mode_of_payment,
						opening_amount: detail.amount || 0,
						expected_amount: detail.amount || 0,
					});
				});
			});
	},

	get_pos_invoices(frm) {
		frappe.call({
			method: "pos_next.pos_next.doctype.pos_closing_shift.pos_closing_shift.get_pos_invoices",
			args: {
				pos_opening_shift: frm.doc.pos_opening_shift,
			},
			callback: (r) => {
				let pos_docs = r.message;
				set_form_data(pos_docs, frm);
				refresh_fields(frm);
				set_html_data(frm);
			},
		});
	},
});

frappe.ui.form.on("POS Closing Shift Detail", {
	closing_amount: (frm, cdt, cdn) => {
		const row = locals[cdt][cdn];
		frappe.model.set_value(cdt, cdn, "difference", flt(row.closing_amount - row.expected_amount));
	},
});

// One dialog to enter the counted amount per mode of payment, instead of
// editing each reconciliation row and clicking "Update" afterwards.
function open_count_dialog(frm) {
	const rows = frm.doc.payment_reconciliation;
	const expected = (row) => (row.count_currency ? row.expected_amount_in_currency : row.expected_amount);
	const counted_value = (row) => (row.count_currency ? row.closing_amount_in_currency : row.closing_amount);
	const describe = (row, counted) => {
		const currency = row.count_currency || undefined;
		let text = __("Expected: {0}", [format_currency(expected(row), currency)]);
		if (counted !== null && counted !== undefined && counted !== "") {
			text += " · " + __("Difference: {0}", [format_currency(flt(counted) - flt(expected(row)), currency)]);
		}
		return text;
	};

	const dialog = new frappe.ui.Dialog({
		title: __("Count Cash"),
		fields: rows.map((row, i) => {
			const value = frm.doc.cash_counted ? counted_value(row) : null;
			return {
				fieldname: `counted_${i}`,
				fieldtype: row.count_currency ? "Float" : "Currency",
				precision: 2,
				label: row.count_currency ? `${row.mode_of_payment} (${row.count_currency})` : row.mode_of_payment,
				reqd: 1,
				default: value,
				description: describe(row, value),
				onchange() {
					dialog.fields_dict[`counted_${i}`].set_description(describe(row, this.get_value()));
				},
			};
		}),
		// Counting is final: the count is saved and the shift submitted in one step,
		// so a counted shift never stays an editable draft.
		primary_action_label: frm.doc.docstatus === 0 ? __("Save Count and Submit") : __("Save Count"),
		primary_action(values) {
			frappe.confirm(
				__("After this the closing shift can no longer be changed. Cash differences are booked automatically. Continue?"),
				() => save_count(values, frm.doc.docstatus === 0 ? "Submit" : "Update"),
			);
		},
	});

	function save_count(values, action) {
		if (!values) return;
		rows.forEach((row, i) => {
			const counted = flt(values[`counted_${i}`]);
			if (row.count_currency) {
				frappe.model.set_value(row.doctype, row.name, "closing_amount_in_currency", counted);
				frappe.model.set_value(
					row.doctype,
					row.name,
					"closing_amount",
					flt(flt(row.expected_amount) + (counted - flt(row.expected_amount_in_currency)) * flt(row.exchange_rate), 2),
				);
			} else {
				frappe.model.set_value(row.doctype, row.name, "closing_amount", counted);
			}
		});
		frm.set_value("cash_counted", 1);
		dialog.hide();
		frm.save(action);
	}

	dialog.show();
}

function set_form_data(data, frm) {
	data.forEach((d) => {
		const conversion_rate = get_conversion_rate(d);
		const is_return = d.is_return;

		// Credit returns with no payment rows were added to customer credit —
		// no money entered or left the drawer.  Skip entirely.
		if (is_return && (!d.payments || d.payments.length === 0)) {
			add_to_pos_transaction(d, frm, 0);
			return;
		}

		const base_grand = get_base_value(d, "grand_total", "base_grand_total", conversion_rate);
		const base_net = get_base_value(d, "net_total", "base_net_total", conversion_rate);

		add_to_pos_transaction(d, frm, base_grand);
		frm.doc.grand_total += base_grand;
		frm.doc.net_total += base_net;
		frm.doc.total_quantity += flt(d.total_qty);
		add_to_payments(d, frm, conversion_rate);
		add_to_taxes(d, frm, conversion_rate);
	});
}

function add_to_pos_transaction(d, frm, base_grand_total) {
	if (base_grand_total === undefined) {
		base_grand_total = get_base_value(d, "grand_total", "base_grand_total", get_conversion_rate(d));
	}
	const child = {
		posting_date: d.posting_date,
		grand_total: base_grand_total,
		transaction_currency: d.currency,
		transaction_amount: flt(d.grand_total),
		customer: d.customer,
	};
	if (d.doctype === "POS Invoice") {
		child.pos_invoice = d.name;
	} else {
		child.sales_invoice = d.name;
	}
	frm.add_child("pos_transactions", child);
}

function add_to_payments(d, frm, conversion_rate) {
	const default_mode_of_payment = get_value(
		"POS Payment Method",
		{ parent: frm.doc.pos_profile, parenttype: "POS Profile", default: 1 },
		"mode_of_payment",
		"POS Profile",
	);

	// Cross-branch return safety net: collect known modes from opening balance
	// so we can remap foreign payment modes on return invoices.
	const known_modes = new Set(
		frm.doc.payment_reconciliation.map((pay) => pay.mode_of_payment),
	);

	// Aggregate each payment row's amount into the reconciliation buckets.
	d.payments.forEach((p) => {
		let mode = p.mode_of_payment;

		// Remap foreign modes on return invoices to the profile's default mode.
		if (d.is_return && !known_modes.has(mode)) {
			mode = default_mode_of_payment;
		}

		aggregate_payment(frm, mode, get_base_value(p, "amount", "base_amount", conversion_rate));
	});

	// Subtract change_amount once from the default mode.  change_amount is an
	// invoice-level field — handling it outside the loop avoids double-subtraction
	// when multiple payment rows share the same mode.
	const base_change = get_base_value(d, "change_amount", "base_change_amount", conversion_rate);
	if (base_change) {
		aggregate_payment(frm, default_mode_of_payment, -base_change);
	}
}

function aggregate_payment(frm, mode_of_payment, amount) {
	const payment = frm.doc.payment_reconciliation.find(
		(pay) => pay.mode_of_payment === mode_of_payment,
	);
	if (payment) {
		payment.expected_amount += flt(amount);
	} else {
		frm.add_child("payment_reconciliation", {
			mode_of_payment: mode_of_payment,
			opening_amount: 0,
			expected_amount: flt(amount),
		});
	}
}

function add_to_taxes(d, frm, conversion_rate) {
	d.taxes.forEach((t) => {
		const tax_amount = get_base_value(t, "tax_amount", "base_tax_amount", conversion_rate);
		const tax = frm.doc.taxes.find((tx) => tx.account_head === t.account_head && tx.rate === t.rate);
		if (tax) {
			tax.amount += flt(tax_amount);
		} else {
			frm.add_child("taxes", {
				account_head: t.account_head,
				rate: t.rate,
				amount: tax_amount,
			});
		}
	});
}

function reset_values(frm) {
	frm.set_value("pos_transactions", []);
	frm.set_value("payment_reconciliation", []);
	frm.set_value("taxes", []);
	frm.set_value("grand_total", 0);
	frm.set_value("net_total", 0);
	frm.set_value("total_quantity", 0);
}

function refresh_fields(frm) {
	frm.refresh_field("pos_transactions");
	frm.refresh_field("payment_reconciliation");
	frm.refresh_field("taxes");
	frm.refresh_field("grand_total");
	frm.refresh_field("net_total");
	frm.refresh_field("total_quantity");
}

function set_html_data(frm) {
	frappe.call({
		method: "get_payment_reconciliation_details",
		doc: frm.doc,
		callback: (r) => {
			frm.get_field("payment_reconciliation_details").$wrapper.html(r.message);
		},
	});
}

const get_value = (doctype, filters, field, parent) => {
	let value;
	frappe.call({
		method: "frappe.client.get_value",
		args: {
			doctype: doctype,
			filters: filters,
			fieldname: field,
			parent: parent,
		},
		async: false,
		callback: function (r) {
			if (!r.exc) {
				value = r.message[field];
			}
		},
	});
	return value;
};

const get_conversion_rate = (doc) =>
	doc.conversion_rate ||
	doc.exchange_rate ||
	doc.target_exchange_rate ||
	doc.plc_conversion_rate ||
	1;

const get_base_value = (doc, field, base_field, conversion_rate) => {
	const base_fieldname = base_field || `base_${field}`;
	const base_value = doc[base_fieldname];
	if (base_value !== undefined && base_value !== null && base_value !== "") {
		return flt(base_value);
	}

	const value = doc[field];
	if (value === undefined || value === null || value === "") {
		return 0;
	}

	if (!conversion_rate) {
		conversion_rate =
			doc.conversion_rate ||
			doc.exchange_rate ||
			doc.target_exchange_rate ||
			doc.plc_conversion_rate ||
			1;
	}

	return flt(value) * flt(conversion_rate || 1);
};
