import { call } from "frappe-ui"

/**
 * Search POS invoices by number, date and time.
 *
 * @param {{ term?: string, posProfile?: string, posOpeningShift?: string, date?: string, time?: string, start?: number, limit?: number }} options
 * @returns {Promise<object[]>}
 */
export async function searchInvoices({ term, posProfile, posOpeningShift, date, time, start = 0, limit = 20 }) {
	const filters = [["is_pos", "=", 1]]
	if (posProfile) filters.push(["pos_profile", "=", posProfile])
	if (posOpeningShift) filters.push(["posa_pos_opening_shift", "=", posOpeningShift])
	if (term) filters.push(["name", "like", `%${term}%`])
	if (date) filters.push(["posting_date", "=", date])
	if (time) {
		// The receipt prints HH:mm, so match every second of that minute
		filters.push(["posting_time", ">=", `${time}:00`], ["posting_time", "<=", `${time}:59.999999`])
	}

	const data = await call("frappe.client.get_list", {
		doctype: "Sales Invoice",
		filters,
		fields: [
			"name",
			"customer",
			"customer_name",
			"posting_date",
			"posting_time",
			"grand_total",
			"status",
			"docstatus",
			"is_return",
			"brocki_is_expense",
		],
		order_by: "modified desc",
		limit_start: start,
		limit_page_length: limit,
	})
	return Array.isArray(data) ? data : []
}
