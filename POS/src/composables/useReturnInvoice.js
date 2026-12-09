import { usePOSCartStore } from "@/stores/posCart"
import { usePOSShiftStore } from "@/stores/posShift"
import { usePOSSyncStore } from "@/stores/posSync"
import { roundCurrency } from "@/utils/currency"
import { offlineWorker } from "@/utils/offline/workerClient"
import { openCashDrawer } from "@/utils/qzTray"
import { useToast } from "@/composables/useToast"
import { call } from "frappe-ui"

export function useReturnInvoice() {
	const { showError } = useToast()
	const cartStore = usePOSCartStore()
	const shiftStore = usePOSShiftStore()
	const offlineStore = usePOSSyncStore()

	async function getRefundModeOfPayment() {
		const methods = await offlineWorker.getCachedPaymentMethods(
			shiftStore.profileName,
		)
		return methods.find((method) => method.default)?.mode_of_payment
	}

	async function submitReturnInvoice(lines, { isExpense = false } = {}) {
		const customer = shiftStore.profileCustomer
		const refundMode = await getRefundModeOfPayment()
		if (!customer) {
			throw new Error(__("The POS Profile has no default customer"))
		}
		if (!refundMode) {
			throw new Error(__("The POS Profile has no default payment method"))
		}

		const refund = roundCurrency(
			lines.reduce((sum, line) => sum + line.rate, 0),
		)
		const payments = [{ mode_of_payment: refundMode, amount: -refund }]
		const invoice = {
			doctype: "Sales Invoice",
			pos_profile: shiftStore.profileName,
			posa_pos_opening_shift: shiftStore.currentShift?.name,
			customer,
			is_pos: 1,
			is_return: 1,
			brocki_is_expense: isExpense ? 1 : 0,
			update_stock: 1,
			items: cartStore.formatItemsForSubmission(lines),
			payments,
		}

		let name
		const offline = offlineStore.isOffline
		if (offline) {
			await offlineStore.saveInvoiceOffline({
				...invoice,
				grand_total: -refund,
			})
			name = `OFFLINE-${Date.now()}`
		} else {
			const result = await call("pos_next.api.invoices.submit_invoice", {
				data: JSON.stringify({ invoice, data: {} }),
			})
			name = result?.name
		}

		openCashDrawer().catch((err) =>
			showError(err?.message || __("Failed to open cash register")),
		)
		return { name, offline, total: -refund, items: lines, payments, isExpense }
	}

	return { submitReturnInvoice }
}
