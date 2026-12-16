import { useInvoice } from "@/composables/useInvoice"
import { parseError } from "@/utils/errorHandler"
import { useToast } from "@/composables/useToast"
import { usePOSShiftStore } from "@/stores/posShift"
import { defineStore } from "pinia"
import { computed, ref, watch } from "vue"

export const usePOSCartStore = defineStore("posCart", () => {
	// Use the existing invoice composable for core functionality
	const {
		invoiceItems,
		customer,
		subtotal,
		totalTax,
		totalDiscount,
		grandTotal,
		roundingAdjustment,
		posProfile,
		posOpeningShift,
		payments,
		isSubmitting,
		addItem,
		removeItem,
		updateItemQuantity,
		submitInvoice: baseSubmitInvoice,
		clearCart: clearInvoiceCart,
		loadTaxRules,
		setDefaultCustomer,
		applyLineDiscounts,
		clearLineDiscounts,
		recalculateItem,
		rebuildIncrementalCache,
		formatItemsForSubmission,
	} = useInvoice()

	// Additional cart state
	const cartDiscountApplied = ref(false)
	const currentDraftId = ref(null)

	// Toast composable
	const { showSuccess, showError, showWarning } = useToast()
	const shiftStore = usePOSShiftStore()

	// Computed
	const itemCount = computed(() => invoiceItems.value.length)
	const isEmpty = computed(() => invoiceItems.value.length === 0)
	const hasCustomer = computed(() => !!customer.value)

	// Actions
	function clearCart() {
		clearInvoiceCart()
		customer.value = shiftStore.profileCustomer
		cartDiscountApplied.value = false
		currentDraftId.value = null
	}

	const writeOffAmount = ref(0)

	function setWriteOffAmount(amount) {
		writeOffAmount.value = amount || 0
	}

	async function submitInvoice() {
		if (invoiceItems.value.length === 0) {
			showWarning(__("Cart is empty"))
			return
		}
		customer.value ||= shiftStore.profileCustomer
		if (!customer.value) {
			showWarning(__("The POS Profile has no default customer"))
			return
		}

		const result = await baseSubmitInvoice(writeOffAmount.value)
		// Reset write-off amount after successful submission
		if (result) {
			writeOffAmount.value = 0
		}
		return result
	}


	function setCustomer(selectedCustomer) {
		customer.value = selectedCustomer
	}

	function applyCartDiscount(percentage) {
		applyLineDiscounts(percentage)
		cartDiscountApplied.value = true
	}

	function clearCartDiscount() {
		clearLineDiscounts()
		cartDiscountApplied.value = false
	}

	watch(isEmpty, (empty) => {
		if (empty) cartDiscountApplied.value = false
	})

	/**
	 * Find a cart line by its row_id
	 * @param {string} rowId - The line's row_id
	 * @returns {Object|undefined} Cart item or undefined
	 */
	function findCartItem(rowId) {
		return invoiceItems.value.find((item) => item.row_id === rowId)
	}

	/**
	 * Update item details
	 * @param {string} rowId - The line's row_id
	 * @param {Object} updates - Updated details
	 */
	async function updateItemDetails(rowId, updates) {
		try {
			const cartItem = findCartItem(rowId)
			if (!cartItem) {
				throw new Error("Item not found in cart")
			}

			if (updates.quantity !== undefined) cartItem.quantity = updates.quantity
			if (updates.warehouse !== undefined) cartItem.warehouse = updates.warehouse
			if (updates.discount_percentage !== undefined) cartItem.discount_percentage = updates.discount_percentage
			if (updates.discount_amount !== undefined) cartItem.discount_amount = updates.discount_amount
			if (updates.rate !== undefined) cartItem.rate = updates.rate
			if (updates.price_list_rate !== undefined) cartItem.price_list_rate = updates.price_list_rate
			// Track manual rate edits for audit purposes
			if (updates.is_rate_manually_edited !== undefined) cartItem.is_rate_manually_edited = updates.is_rate_manually_edited
			if (updates.original_rate !== undefined) cartItem.original_rate = updates.original_rate

			recalculateItem(cartItem)
			rebuildIncrementalCache()
			showSuccess(__('{0} updated', [cartItem.item_name]))
			return true
		} catch (error) {
			console.error("Error updating item:", error)
			showError(parseError(error) || __("Failed to update item."))
			return false
		}
	}

	return {
		// State
		invoiceItems,
		customer,
		subtotal,
		totalTax,
		totalDiscount,
		grandTotal,
		roundingAdjustment,
		posProfile,
		posOpeningShift,
		payments,
		cartDiscountApplied,
		currentDraftId,

		// Computed
		itemCount,
		isEmpty,
		hasCustomer,
		isSubmitting, // True when invoice submission is in progress (mutex protected)

		// Actions
		addItem,
		removeItem,
		updateItemQuantity,
		clearCart,
		setCustomer,
		setDefaultCustomer,
		loadTaxRules,
		submitInvoice,
		applyCartDiscount,
		clearCartDiscount,
		updateItemDetails,
		recalculateItem,
		rebuildIncrementalCache,
		formatItemsForSubmission,

		// Write-off feature
		writeOffAmount,
		setWriteOffAmount,
	}
})
