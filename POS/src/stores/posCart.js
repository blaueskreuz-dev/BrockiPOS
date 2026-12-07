import { useInvoice } from "@/composables/useInvoice"
import { parseError } from "@/utils/errorHandler"
import { useToast } from "@/composables/useToast"
import { defineStore } from "pinia"
import { computed, ref, watch } from "vue"

export const usePOSCartStore = defineStore("posCart", () => {
	// Use the existing invoice composable for core functionality
	const {
		invoiceItems,
		customer,
		subtotal,
		cartDiscountBase,
		totalTax,
		totalDiscount,
		grandTotal,
		roundingAdjustment,
		posProfile,
		posOpeningShift,
		payments,
		salesTeam,
		additionalDiscount,
		isSubmitting,
		addItem,
		removeItem,
		updateItemQuantity,
		submitInvoice: baseSubmitInvoice,
		clearCart: clearInvoiceCart,
		loadTaxRules,
		setDefaultCustomer,
		applyDiscount,
		removeDiscount,
		recalculateItem,
		rebuildIncrementalCache,
		formatItemsForSubmission,
	} = useInvoice()

	// Additional cart state
	const cartDiscountPercentage = ref(0)
	const currentDraftId = ref(null)
	const targetDoctype = ref("Sales Invoice")

	// Toast composable
	const { showSuccess, showError, showWarning } = useToast()

	// Computed
	const itemCount = computed(() => invoiceItems.value.length)
	const isEmpty = computed(() => invoiceItems.value.length === 0)
	const hasCustomer = computed(() => !!customer.value)

	// Actions
	function clearCart() {
		clearInvoiceCart()
		customer.value = null
		cartDiscountPercentage.value = 0
		currentDraftId.value = null
		targetDoctype.value = "Sales Invoice"
	}

	function setTargetDoctype(doctype) {
		targetDoctype.value = doctype
	}

	const deliveryDate = ref("")
	const writeOffAmount = ref(0)

	function setDeliveryDate(date) {
		deliveryDate.value = date
	}

	function setWriteOffAmount(amount) {
		writeOffAmount.value = amount || 0
	}

	async function submitInvoice() {
		if (invoiceItems.value.length === 0) {
			showWarning(__("Cart is empty"))
			return
		}
		if (!customer.value) {
			showWarning(__("Please select a customer"))
			return
		}

		const result = await baseSubmitInvoice(targetDoctype.value, deliveryDate.value, writeOffAmount.value)
		// Reset write-off amount after successful submission
		if (result) {
			writeOffAmount.value = 0
		}
		return result
	}

	async function createSalesOrder() {
		return await submitInvoice()
	}



	function setCustomer(selectedCustomer) {
		customer.value = selectedCustomer
	}

	// Cart discount
	function setCartDiscountPercentage(percentage) {
		cartDiscountPercentage.value = percentage
		applyDiscount({ percentage, base_amount: cartDiscountBase.value })
	}

	function clearCartDiscount() {
		cartDiscountPercentage.value = 0
		removeDiscount()
	}

	// We want to keep the cart discount when adding new items
	// Without this applying 20% on a 50.- order results in 10.- and stays that way
	// meaning adding new items won't get the discount
	//
	// IMO this option is safer than calling the "recalculate" on all methods adding or removing
	// items, with future development and also many options to change a carts total items/price
	watch(
		() => [cartDiscountBase.value, invoiceItems.value.length],
		([base, itemCount]) => {
			if (!cartDiscountPercentage.value) return
			if (itemCount === 0) {
				clearCartDiscount()
			} else {
				applyDiscount({ percentage: cartDiscountPercentage.value, base_amount: base })
			}
		},
	)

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
		salesTeam,
		additionalDiscount,
		cartDiscountPercentage,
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
		setCartDiscountPercentage,
		clearCartDiscount,
		updateItemDetails,
		recalculateItem,
		rebuildIncrementalCache,
		formatItemsForSubmission,

		// Sales Order feature
		targetDoctype,
		setTargetDoctype,
		createSalesOrder,
		deliveryDate,
		setDeliveryDate,

		// Write-off feature
		writeOffAmount,
		setWriteOffAmount,
	}
})
