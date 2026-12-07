import { useInvoice } from "@/composables/useInvoice"
import { usePOSSettingsStore } from "@/stores/posSettings"
import { parseError } from "@/utils/errorHandler"
import {
	shouldValidateItemStock,
	checkStockAvailability,
} from "@/utils/stockValidator"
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
		addItem: addItemToInvoice,
		removeItem,
		updateItemQuantity: baseUpdateItemQuantity,
		submitInvoice: baseSubmitInvoice,
		clearCart: clearInvoiceCart,
		loadTaxRules,
		setDefaultCustomer,
		applyDiscount,
		removeDiscount,
		getItemDetailsResource,
		resolveUomPricing,
		recalculateItem,
		rebuildIncrementalCache,
		formatItemsForSubmission,
	} = useInvoice()

	const settingsStore = usePOSSettingsStore()

	// Additional cart state
	const pendingItem = ref(null)
	const pendingItemQty = ref(1)
	const cartDiscountPercentage = ref(0)
	const selectionMode = ref("uom") // 'uom' or 'variant'
	const currentDraftId = ref(null)
	const targetDoctype = ref("Sales Invoice")

	// Toast composable
	const { showSuccess, showError, showWarning } = useToast()

	// Computed
	const itemCount = computed(() => invoiceItems.value.length)
	const isEmpty = computed(() => invoiceItems.value.length === 0)
	const hasCustomer = computed(() => !!customer.value)

	// Actions
	function addItem(item, qty = 1, _autoAdd = false, currentProfile = null) {
		if (currentProfile && settingsStore.shouldEnforceStockValidation() && shouldValidateItemStock(item)) {
			// Account for quantity already in the cart for this item (across all its lines)
			const itemUom = item.uom || item.stock_uom
			const inCartQty = invoiceItems.value
				.filter((i) => i.item_code === item.item_code && i.uom === itemUom)
				.reduce((sum, i) => sum + i.quantity, 0)
			const totalQty = inCartQty + qty
			const warehouse = item.warehouse || currentProfile.warehouse

			const check = checkStockAvailability(item, totalQty, warehouse)
			if (!check.available) {
				throw new Error(check.error)
			}
		}

		addItemToInvoice(item, qty)
	}

	/**
	 * Update item quantity with stock validation.
	 * Wraps useInvoice.updateItemQuantity to enforce stock limits
	 * when the user clicks +/- or types a new quantity.
	 */
	function updateItemQuantity(rowId, quantity) {
		const item = findCartItem(rowId)
		if (!item) return

		const newQty = Number.parseFloat(quantity) || 1

		// Only validate when quantity is increasing
		if (newQty > item.quantity && settingsStore.shouldEnforceStockValidation() && shouldValidateItemStock(item)) {
			const check = checkStockAvailability(item, newQty)
			if (!check.available) {
				showWarning(check.error)
				return
			}
		}

		baseUpdateItemQuantity(rowId, quantity)
	}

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

	function setPendingItem(item, qty = 1, mode = "uom") {
		pendingItem.value = item
		pendingItemQty.value = qty
		selectionMode.value = mode
	}

	function clearPendingItem() {
		pendingItem.value = null
		pendingItemQty.value = 1
		selectionMode.value = "uom"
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
	 * Find an existing cart item with target UOM (for merge detection)
	 * @param {string} itemCode - Item code
	 * @param {string} targetUom - Target UOM to find
	 * @param {Object} excludeItem - Item to exclude from search
	 * @returns {Object|undefined} Existing item or undefined
	 */
	function findItemWithUom(itemCode, targetUom, excludeItem = null) {
		return invoiceItems.value.find((item) =>
			item.item_code === itemCode &&
			item.uom === targetUom &&
			item !== excludeItem
		)
	}

	/**
	 * Remove an item from the cart
	 * @param {Object} cartItem - Item to remove
	 */
	function removeCartItem(cartItem) {
		const index = invoiceItems.value.indexOf(cartItem)
		if (index > -1) {
			invoiceItems.value.splice(index, 1)
		}
	}

	/**
	 * Merge source item into target item
	 * @param {Object} sourceItem - Item to merge from (will be removed)
	 * @param {Object} targetItem - Item to merge into
	 * @param {number} quantity - Quantity to add to target
	 * @returns {number} New total quantity
	 */
	function mergeItems(sourceItem, targetItem, quantity) {
		targetItem.quantity += quantity
		recalculateItem(targetItem)
		removeCartItem(sourceItem)
		rebuildIncrementalCache()
		return targetItem.quantity
	}

	/**
	 * Fetch and apply UOM details from server
	 * @param {Object} cartItem - Cart item to update
	 * @param {string} newUom - New UOM
	 * @param {number} qty - Quantity for pricing
	 */
	async function applyUomChange(cartItem, newUom, qty) {
		const uomData = cartItem.item_uoms?.find((u) => u.uom === newUom)
		const conversionFactor = uomData?.conversion_factor || 1
		const pricing = await resolveUomPricing(cartItem, newUom, conversionFactor, qty)

		cartItem.uom = newUom
		cartItem.conversion_factor = conversionFactor
		cartItem.rate = pricing.rate
		cartItem.price_list_rate = pricing.price_list_rate
	}

	/**
	 * Change item UOM - merges if target UOM already exists
	 * @param {string} rowId - The line's row_id
	 * @param {string} newUom - New UOM to change to
	 */
	async function changeItemUOM(rowId, newUom) {
		try {
			const cartItem = findCartItem(rowId)
			if (!cartItem || cartItem.uom === newUom) return

			// Check for existing item to merge with
			const existingItem = findItemWithUom(cartItem.item_code, newUom, cartItem)
			if (existingItem) {
				const totalQty = mergeItems(cartItem, existingItem, cartItem.quantity)
				showSuccess(__('Merged into {0} (Total: {1})', [newUom, totalQty]))
				return
			}

			// Apply UOM change
			await applyUomChange(cartItem, newUom, cartItem.quantity)
			recalculateItem(cartItem)
			rebuildIncrementalCache()
			showSuccess(__('Unit changed to {0}', [newUom]))
		} catch (error) {
			console.error("Error changing UOM:", error)
			showError(__("Failed to update UOM. Please try again."))
		}
	}

	/**
	 * Update item details - handles UOM changes with merging
	 * @param {string} rowId - The line's row_id
	 * @param {Object} updates - Updated details
	 */
	async function updateItemDetails(rowId, updates) {
		try {
			const cartItem = findCartItem(rowId)
			if (!cartItem) {
				throw new Error("Item not found in cart")
			}

			// Handle UOM change with potential merge
			if (updates.uom && updates.uom !== cartItem.uom) {
				const existingItem = findItemWithUom(cartItem.item_code, updates.uom, cartItem)
				if (existingItem) {
					const qtyToMerge = updates.quantity ?? cartItem.quantity
					const totalQty = mergeItems(cartItem, existingItem, qtyToMerge)
					showSuccess(__('Merged into {0} (Total: {1})', [updates.uom, totalQty]))
					return true
				}

				// Apply UOM change with new rate
				try {
					await applyUomChange(cartItem, updates.uom, updates.quantity ?? cartItem.quantity)
				} catch {
					// Fallback: just change UOM without rate update
					cartItem.uom = updates.uom
				}
			}

			// Validate stock if quantity is being increased
			if (updates.quantity !== undefined && updates.quantity > cartItem.quantity
				&& settingsStore.shouldEnforceStockValidation() && shouldValidateItemStock(cartItem)) {
				const check = checkStockAvailability(cartItem, updates.quantity)
				if (!check.available) {
					throw new Error(check.error)
				}
			}

			// Apply other updates
			if (updates.quantity !== undefined) cartItem.quantity = updates.quantity
			if (updates.warehouse !== undefined) cartItem.warehouse = updates.warehouse
			if (updates.discount_percentage !== undefined) cartItem.discount_percentage = updates.discount_percentage
			if (updates.discount_amount !== undefined) cartItem.discount_amount = updates.discount_amount
			if (updates.rate !== undefined) cartItem.rate = updates.rate
			if (updates.price_list_rate !== undefined) cartItem.price_list_rate = updates.price_list_rate
			if (updates.serial_no !== undefined) cartItem.serial_no = updates.serial_no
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
		pendingItem,
		pendingItemQty,
		cartDiscountPercentage,
		selectionMode,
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
		setPendingItem,
		clearPendingItem,
		loadTaxRules,
		submitInvoice,
		setCartDiscountPercentage,
		clearCartDiscount,
		changeItemUOM,
		updateItemDetails,
		getItemDetailsResource,
		resolveUomPricing,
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
