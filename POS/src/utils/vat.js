// Customer-facing VAT (Pauschalbesteuerung).

// Brocki books VAT at an internal flat rate via Item Tax Template, see brocki_tax.py,
// but customers see the legal rate of the item's Item Group.

// Everything shown on screen or printed goes through this module and
// never through the booked tax on the invoice.

import { call } from "frappe-ui"
import { shallowRef } from "vue"
import { logger } from "@/utils/logger"

const log = logger.create("CustomerVat")
const ratesByGroup = shallowRef({})
const round2 = (value) => Math.round((value + Number.EPSILON) * 100) / 100

// Load all rates from the customer tax rates API and store it in localStorage to keep all values
// known during offline use
export async function loadCustomerVatRates(profileName) {
	const storageKey = `pos_next_tax_rates::${profileName}`
	try {
		ratesByGroup.value =
			(await call("pos_next.api.brocki_tax.get_tax_rates", { pos_profile: profileName })) || {}
		try {
			localStorage.setItem(storageKey, JSON.stringify(ratesByGroup.value))
		} catch { }
	} catch (error) {
		log.warn("Could not fetch tax rates, using last cached rates", error)
		try {
			ratesByGroup.value = JSON.parse(localStorage.getItem(storageKey)) || {}
		} catch {
			ratesByGroup.value = {}
		}
	}
}

// Customer VAT rate of a cart line or invoice item
// Groups without any values count as 0% so "ohne MWST."
export function customerVatRate(item) {
	return ratesByGroup.value[item.item_group] ?? 0
}


// Customer VAT breakdown of a submitted Sales Invoice.
export function customerVatRows(invoice) {
	const lines = (invoice?.items || []).map((item) => ({
		vat_rate: customerVatRate(item),
		amount: item.amount || 0,
	}))
	return computeVatRows(lines, invoice?.grand_total || 0)
}

// Amount per rate, VAT extracted from it, invoice wide discounts are spread across the different
// VAT rates
/**
 * @param {Array<{vat_rate: number, amount: number}>} lines
 * @param {number} payable
 * @returns {Array<{code: number, rate: number, net: number, tax: number, gross: number}>}
 */
export function computeVatRows(lines, payable) {
	const grossByRate = new Map()
	for (const line of lines) {
		grossByRate.set(line.vat_rate, (grossByRate.get(line.vat_rate) || 0) + line.amount)
	}

	const linesTotal = lines.reduce((sum, line) => sum + line.amount, 0)
	const factor = linesTotal ? payable / linesTotal : 1

	return [...grossByRate].map(([rate, lineGross], index) => {
		const gross = round2(lineGross * factor)
		const net = round2((gross * 100) / (100 + rate))
		return { code: index + 1, rate, net, tax: round2(gross - net), gross }
	})
}
