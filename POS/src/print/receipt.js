/**
 * All receipts are rendered and printed in the browser with
 * brocki_receipt.njk
 */
import nunjucks from "nunjucks/browser/nunjucks.min.js"
import { logger } from "@/utils/logger"
import { printHTML as qzPrintHTML } from "@/utils/qzTray"
import receiptTemplate from "./brocki_receipt.njk?raw"
import logoSvg from "@/assets/blaues-kreuz-logo.svg?raw"
import { computeVatRows, customerVatRate } from "@/utils/vat"
import { useItemSearchStore } from "@/stores/itemSearch"
import { getPaymentMethodCurrency } from "@/composables/useExchangeRate"

const log = logger.create("Receipt")
const DEFAULT_LOGO = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
	logoSvg.replace(/#005ca8/gi, "#000"),
)}`

const env = new nunjucks.Environment(null, { autoescape: true })
env.addFilter("money", (value) => (Number(value) || 0).toFixed(2))
env.addFilter("num", (value) => String(Number.parseFloat((Number(value) || 0).toPrecision(6))))

const compiledReceipt = nunjucks.compile(receiptTemplate, env)

const round2 = (value) => Math.round((value + Number.EPSILON) * 100) / 100
const pad = (n) => String(n).padStart(2, "0")

function receiptName({ item_code, item_name }) {
	const storeItem = useItemSearchStore().allItems.find((i) => i.item_code === item_code)
	return storeItem?.custom_receipt_label || item_name || item_code
}

/**
 * Build the template context from the cart before it is cleared.
 *
 * @param {Object} params
 * @param {Array} params.items - cart items (cartStore.invoiceItems)
 * @param {Array} params.payments - [{ mode_of_payment, amount }]
 * @param {number} params.grandTotal - payable (rounded) total
 * @param {number} [params.roundingAdjustment]
 * @param {number} [params.changeAmount]
 * @param {string} params.posProfile
 * @param {string} params.company
 * @param {Object} [params.address] - { address_line1, pincode, city, phone }
 * @param {string} [params.taxId] - company VAT number
 * @param {string} [params.logo] - POS Profile receipt logo as data URI
 * @param {string} params.cashier
 * @param {string} [params.invoiceName] - left empty for offline sales for now
 * @param {boolean} [params.isReturn]
 * @param {boolean} [params.isExpense]
 * @param {Date} [params.date]
 */
export function buildReceiptContext({
	items,
	payments,
	grandTotal,
	roundingAdjustment = 0,
	changeAmount = 0,
	posProfile,
	company,
	address = null,
	taxId = null,
	logo = null,
	cashier,
	invoiceName = null,
	isReturn = false,
	isExpense = false,
	date = new Date(),
}) {
	const lines = items.map((item) => {
		const qty = item.quantity ?? item.qty ?? 0
		const isManuallyEdited = item.is_rate_manually_edited === 1
		const unitPrice = item.price_list_rate || item.rate || 0
		const effectiveRate = isManuallyEdited ? item.rate : unitPrice
		const gross = round2(qty * unitPrice)
		const finalGross = round2(qty * effectiveRate - (item.discount_amount || 0))
		const discount = round2(gross - finalGross)

		return {
			name: receiptName(item),
			qty,
			unit_price: unitPrice,
			gross,
			discount,
			discount_percentage:
				!isManuallyEdited && item.discount_percentage > 0 ? item.discount_percentage : 0,
			discount_per_unit: qty ? discount / qty : 0,
			vat_rate: customerVatRate(item),
			amount: finalGross,
		}
	})

	return assembleContext(lines, {
		posProfile,
		company,
		cashier,
		address,
		taxId,
		logo,
		invoiceName,
		isReturn,
		isExpense,
		posting: formatPosting({
			year: date.getFullYear(),
			month: date.getMonth() + 1,
			day: date.getDate(),
			hours: date.getHours(),
			minutes: date.getMinutes(),
		}),
		grandTotal,
		roundingAdjustment,
		payments,
		changeAmount,
	})
}

/**
 * Build the template context from a submitted Sales Invoice
 * (pos_next.api.invoices.get_invoice).
 *
 * The booked tax is NEVER printed. The VAT shown is the customer
 * rate ("Kunden-MWST-Satz") of the item's group, extracted from the gross amount.
 *
 * @param {Object} invoice - Sales Invoice as dict, with `cashier` (owner's full name)
 * @param {Object} [options]
 * @param {Object} [options.address] - { address_line1, pincode, city, phone }
 * @param {string} [options.taxId] - company VAT number
 * @param {string} [options.logo] - POS Profile receipt logo as data URI
 */
export function buildReceiptContextFromInvoice(invoice, { address = null, taxId = null, logo = null } = {}) {
	const lines = (invoice.items || []).map((item) => {
		const unitPrice = item.price_list_rate || item.rate || 0
		const gross = round2(item.qty * unitPrice)
		const discount = round2(gross - item.amount)

		return {
			name: receiptName(item),
			qty: item.qty,
			unit_price: unitPrice,
			gross,
			discount,
			discount_percentage: item.discount_percentage || 0,
			discount_per_unit: unitPrice - item.rate,
			vat_rate: customerVatRate(item),
			amount: item.amount || 0,
		}
	})

	return assembleContext(lines, {
		posProfile: invoice.pos_profile,
		company: invoice.company,
		cashier: invoice.cashier || invoice.owner,
		address,
		taxId,
		logo,
		invoiceName: invoice.name,
		isReturn: Boolean(invoice.is_return),
		isExpense: Boolean(invoice.brocki_is_expense),
		posting: formatServerPosting(invoice.posting_date, invoice.posting_time),
		grandTotal: invoice.rounded_total || invoice.grand_total,
		roundingAdjustment: invoice.rounded_total ? invoice.rounding_adjustment || 0 : 0,
		payments: invoice.payments,
		changeAmount: invoice.change_amount,
	})
}

function formatPosting({ year, month, day, hours, minutes }) {
	return {
		date: `${pad(day)}.${pad(month)}.${year}`,
		time: `${pad(hours)}:${pad(minutes)}`,
	}
}

function formatServerPosting(postingDate, postingTime) {
	const [year, month, day] = String(postingDate || "").split("-")
	const [hours = 0, minutes = 0] = String(postingTime || "").split(":")
	return formatPosting({ year, month, day, hours, minutes })
}

function assembleContext(lines, meta) {
	const vatRows = computeVatRows(lines, meta.grandTotal - (meta.roundingAdjustment || 0))
	const codeByRate = new Map(vatRows.map((row) => [row.rate, row.code]))
	for (const line of lines) line.vat_code = codeByRate.get(line.vat_rate)

	const totalGross = round2(lines.reduce((sum, line) => sum + line.gross, 0))

	return {
		shop_name: meta.posProfile || meta.company,
		company: meta.posProfile ? meta.company : null,
		cashier: meta.cashier,
		address: meta.address,
		tax_id: meta.taxId,
		logo: meta.logo,
		invoice_name: meta.invoiceName,
		is_return: meta.isReturn,
		is_expense: meta.isExpense,
		posting_date: meta.posting.date,
		posting_time: meta.posting.time,
		items: lines,
		total_gross: totalGross,
		total_discount: round2(totalGross - (meta.grandTotal - (meta.roundingAdjustment || 0))),
		rounding_adjustment: meta.roundingAdjustment || 0,
		grand_total: meta.grandTotal,
		payments: (meta.payments || []).map((p) => ({
			mode_of_payment: p.mode_of_payment,
			amount: p.amount || 0,
			foreign_amount: p.foreign_amount ?? p.brocki_foreign_amount ?? null,
			foreign_currency: getPaymentMethodCurrency(p.mode_of_payment),
		})),
		change_amount: meta.changeAmount || 0,
		vat_rows: vatRows,
	}
}

export function renderReceiptHTML(context) {
	// A custom profile logo already contains the shop name
	const body = compiledReceipt.render({
		...context,
		logo: context.logo || DEFAULT_LOGO,
		show_pos_profile_name: !context.logo,
	})
	return `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"><title>Beleg</title><style>body { margin: 0; }</style></head>
<body>${body}</body>
</html>`
}

/** Print through a hidden iframe */
function printViaIframe(html) {
	return new Promise((resolve, reject) => {
		const iframe = document.createElement("iframe")
		iframe.setAttribute("aria-hidden", "true")
		iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;"
		document.body.appendChild(iframe)

		const cleanup = () => setTimeout(() => iframe.remove(), 1000)

		iframe.onload = () => {
			try {
				const win = iframe.contentWindow
				win.addEventListener("afterprint", cleanup, { once: true })
				win.focus()
				win.print()
				resolve(true)
			} catch (err) {
				cleanup()
				reject(err)
			}
		}
		iframe.srcdoc = html
	})
}

/**
 * Print a receipt rendered on the client.
 * Silent mode sends it to QZ Tray and falls back to the browser dialog.
 *
 * @returns {Promise<{method: "silent"|"browser", success: boolean}>}
 */
export async function printReceipt(context, { silent = false } = {}) {
	const html = renderReceiptHTML(context)

	if (silent) {
		try {
			await qzPrintHTML(html)
			return { method: "silent", success: true }
		} catch (err) {
			log.warn("Silent receipt print failed, falling back to browser:", err?.message || err)
		}
	}

	try {
		await printViaIframe(html)
		return { method: "browser", success: true }
	} catch (err) {
		log.error("Browser receipt print failed:", err)
		return { method: "browser", success: false }
	}
}
