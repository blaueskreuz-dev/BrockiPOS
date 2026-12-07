<!--
  InvoiceCart.vue - Shopping Cart Component for POS System

  ============================================================================
  OVERVIEW
  ============================================================================
  This component displays the shopping cart in the POS interface, including:
  - Cart items list with quantity controls, UOM selection, and pricing
  - Quick action buttons when cart is empty

  Order totals and checkout live in ActionPanel.vue.

  ============================================================================
  COMPONENT STRUCTURE
  ============================================================================

  There is no customer selection: invoices always use the POS Profile's
  default customer.

  1. CART ITEMS SECTION
     - Column header (Item / Qty / Rate / Discount / Total) and one row per line
     - Each item shows: name, quantity controls, rate, discount, total
     - Quantity controls: increment/decrement buttons + manual input
     - UOM (Unit of Measure) dropdown selector
     - Serial item support with edit dialog
     - Empty cart state with quick action buttons

  ============================================================================
  FEATURES
  ============================================================================

  - Smart Quantity Steps: Automatically detects decimal precision for +/- buttons
  - UOM Conversion: Change units with automatic price recalculation
  - Serial Number Support: Special handling for serialized inventory items
  - Responsive Design: Adapts to mobile and desktop layouts
  - Touch Optimized: Large tap targets and touch feedback
  - RTL Support: Fully supports right-to-left languages

  ============================================================================
-->
<template>
	<div class="flex flex-col h-full bg-white">
		<!-- Cart Items -->
		<div class="flex-1 overflow-y-auto p-0.5 sm:p-1.5 bg-gray-50">
			<div
				v-if="items.length === 0"
				class="flex items-center justify-center h-full px-3 sm:px-4 py-6"
			>
				<p class="text-lg text-gray-500">
					{{ __("Your cart is empty") }}
				</p>
			</div>

			<div v-else class="flex flex-col gap-1.5">
				<!-- Column header (same grid as the rows) -->
				<div
					:class="[
						cartGridCols,
						'sticky top-0 z-[1] bg-gray-50 border border-transparent px-3 py-1.5 text-sm font-semibold text-gray-600',
					]"
				>
					<span>{{ __("Item") }}</span>
					<span>{{ __("Qty") }}</span>
					<span>{{ __("Rate") }}</span>
					<span>{{ __("Discount") }}</span>
					<span>{{ __("Total") }}</span>
					<span></span>
				</div>

				<div
					v-for="(item, index) in sortedItems"
					:key="item.row_id"
					@click="openEditDialog(item)"
					:class="[
						cartGridCols,
						'rounded-lg border px-3 py-2.5 transition-colors duration-100',
						'bg-white border-gray-200 hover:bg-primary/5 active:bg-primary/10 cursor-pointer'
					]"
				>
					<!-- Item name -->
					<div class="min-w-0">
						<h4 class="text-base font-bold text-gray-900 truncate leading-tight">
							{{ item.item_name }}
						</h4>
					</div>

					<!-- Quantity -->
					<!-- For serial items, show serial badge with edit button -->
					<div
						v-if="item.has_serial_no && item.serial_no"
						class="justify-self-start flex items-center gap-1"
						@click.stop
					>
						<div class="flex items-center bg-primary/10 rounded-lg px-2.5 h-10">
							<FeatherIcon name="hash" class="w-3.5 h-3.5 text-primary me-1" />
							<span class="text-base font-bold text-primary">{{ item.quantity }}</span>
						</div>
						<button
							type="button"
							@click="openEditDialog(item)"
							class="flex items-center justify-center w-10 h-10 bg-primary hover:bg-primary-hover active:bg-primary-active text-white rounded-lg transition-colors"
							:title="__('Edit serials')"
						>
							<FeatherIcon name="edit-2" class="w-4 h-4" />
						</button>
					</div>
					<!-- For non-serial items, show normal quantity controls -->
					<div
						v-else
						:class="[
							'justify-self-start flex items-center rounded-lg overflow-hidden',
							item.is_resolved_barcode ? 'bg-amber-50 border border-amber-300' : ''
						]"
						@click.stop
					>
						<button
							type="button"
							@click.stop="decrementQuantity(item)"
							:disabled="item.is_resolved_barcode"
							:class="[
								'w-10 h-10 flex items-center justify-center transition-colors touch-manipulation',
								item.is_resolved_barcode
									? 'text-gray-400 cursor-not-allowed'
									: 'text-primary hover:bg-primary/20 active:bg-primary/30'
							]"
							:aria-label="__('Decrease quantity')"
							:title="item.is_resolved_barcode ? __('Quantity locked (barcode item)') : __('Decrease quantity')"
						>
							<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
								<path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M20 12H4" />
							</svg>
						</button>
						<span
							:class="[
								'w-12 h-10 flex items-center justify-center text-base font-bold tabular-nums select-none',
								item.is_resolved_barcode ? 'text-amber-700' : 'text-gray-900'
							]"
							:aria-label="__('Quantity')"
							:title="item.is_resolved_barcode ? __('Quantity locked (barcode item)') : ''"
						>{{ formatQuantity(item.quantity) }}</span>
						<button
							type="button"
							@click.stop="incrementQuantity(item)"
							:disabled="item.is_resolved_barcode"
							:class="[
								'w-10 h-10 flex items-center justify-center transition-colors touch-manipulation',
								item.is_resolved_barcode
									? 'text-gray-400 cursor-not-allowed'
									: 'text-primary hover:bg-primary/20 active:bg-primary/30'
							]"
							:aria-label="__('Increase quantity')"
							:title="item.is_resolved_barcode ? __('Quantity locked (barcode item)') : __('Increase quantity')"
						>
							<svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
								<path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M12 4v16m8-8H4" />
							</svg>
						</button>
					</div>

					<!-- Rate -->
					<div class="text-base text-gray-700 tabular-nums">
						{{ formatCurrency(item.rate) }}
					</div>

					<!-- Discount -->
					<div class="text-base font-semibold text-red-600 tabular-nums">
						<template v-if="item.discount_amount > 0">
							{{
								item.discount_percentage > 0
									? __("{0}%", [Number(item.discount_percentage).toFixed(0)])
									: formatCurrency(item.discount_amount)
							}}
						</template>
					</div>

					<!-- Line Total -->
					<div class="text-lg font-bold text-gray-900 tabular-nums">
						{{ formatCurrency(computeLineTotal(item)) }}
					</div>

					<!-- Remove -->
					<button
						type="button"
						@click.stop="$emit('remove-item', item.row_id)"
						class="w-10 h-10 flex items-center justify-center rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 active:bg-red-100 transition-colors touch-manipulation"
						:aria-label="__('Remove {0}', [item.item_name])"
						:title="__('Remove item')"
					>
						<svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
							<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
						</svg>
					</button>
				</div>
			</div>
		</div>

		<!-- Edit Item Dialog -->
		<EditItemDialog
			v-model="showEditDialog"
			:item="selectedItem"
			:currency="currency"
			@update-item="handleUpdateItem"
		/>

	</div>
</template>

<script setup>
/**
 * ============================================================================
 * IMPORTS
 * ============================================================================
 */
import { usePOSCartStore } from "@/stores/posCart";
import { usePOSSettingsStore } from "@/stores/posSettings";
import { useCustomerSearchStore } from "@/stores/customerSearch";
import { DEFAULT_CURRENCY, formatCurrency as formatCurrencyUtil } from "@/utils/currency";
import { computeLineTotal } from "@/utils/cartTotals";
import { useFormatters } from "@/composables/useFormatters";
import { useCartSort } from "@/composables/useCartSort";
import { logger } from "@/utils/logger";
import { FeatherIcon } from "frappe-ui";

const log = logger.create("InvoiceCart");
import { computed, onBeforeUnmount, onMounted, ref, watch, nextTick } from "vue";
import EditItemDialog from "./EditItemDialog.vue";

/**
 * ============================================================================
 * STORES & COMPOSABLES
 * ============================================================================
 */
const cartStore = usePOSCartStore(); // Pinia store for cart state management
const settingsStore = usePOSSettingsStore(); // Pinia store for POS settings
const customerSearchStore = useCustomerSearchStore(); // Pinia store for customer search
const { formatQuantity } = useFormatters(); // Quantity formatting utilities

function handleProceedToPayment() {
	emit("proceed-to-payment");
}

/**
 * ============================================================================
 * PROPS
 * ============================================================================
 * @prop {Array} items - Cart items array with item details (item_code, quantity, rate, etc.)
 * @prop {Object} customer - Selected customer object (name, customer_name, mobile_no)
 * @prop {String} posProfile - Current POS Profile name
 * @prop {String} currency - Currency code for formatting (e.g., "USD", "EUR")
 */
const props = defineProps({
	items: {
		type: Array,
		default: () => [],
	},
	customer: Object,
	posProfile: String,
	currency: {
		type: String,
		default: DEFAULT_CURRENCY,
	},
});

/**
 * ============================================================================
 * EMITS
 * ============================================================================
 * Events emitted to parent component for cart operations
 */
const emit = defineEmits([
	"update-quantity", // (rowId, newQty) - Update line quantity
	"remove-item", // (rowId) - Remove line from cart
	"select-customer", // (customer) - Select/change customer
	"create-customer", // (searchText) - Open create customer dialog
	"proceed-to-payment", // () - Navigate to payment screen
	"update-uom", // (itemCode, newUom) - Change item's unit of measure
	"edit-item", // (item) - Open item edit dialog
	// "create-sales-order", // () - Create Sales Order // Removed as per instruction
]);

// Cart sort composable (must be after defineProps)
const {
	cartSortBy, cartSortOrder, showCartSortDropdown,
	sortedItems,
	CART_SORT_OPTIONS, CART_SORT_ICONS,
	toggleCartSortDropdown, handleCartSortToggle, getCartSortLabel, getCartSortIconState,
} = useCartSort(() => props.items);

/**
 * ============================================================================
 * REACTIVE STATE
 * ============================================================================
 */
// Customer search state
const customerSearch = ref(""); // Current search query
const customerSearchContainer = ref(null); // Ref to search container for click-outside detection
const customerSearchFocused = ref(false); // Track if search input is focused
// Use Pinia store for allCustomers (shared with CustomerDialog, synced on customer creation)
const allCustomers = computed(() => customerSearchStore.allCustomers);
const customersLoaded = computed(() => customerSearchStore.allCustomers.length > 0);
const selectedIndex = ref(-1); // Keyboard navigation index for search results
const previousCustomer = ref(null); // Store previous customer for restore on blur

// Edit item dialog state
const showEditDialog = ref(false); // Controls edit dialog visibility
const selectedItem = ref(null); // Item being edited

// UOM dropdown state - tracks which item's UOM dropdown is open (by item_code)
const openUomDropdown = ref(null);

// Cart sort dropdown container (template ref for outside-click detection)
const cartSortContainer = ref(null);

/**
 * ============================================================================
 * API RESOURCES
 * ============================================================================
 * These resources handle data fetching from the server with offline support.
 * Data is cached in the service worker for offline access.
 */

/**
 * Customer Loading
 *
 * Uses the shared customerSearchStore for customer data.
 * This ensures customers are synced across all components (InvoiceCart, CustomerDialog).
 * New customers are immediately available after creation without page refresh.
 */
// Load customers via the shared Pinia store (if not already loaded)
if (props.posProfile) {
	customerSearchStore.loadAllCustomers(props.posProfile);
}

/**
 * ============================================================================
 * COMPUTED PROPERTIES
 * ============================================================================
 */


// Shared column layout for the cart header and item rows:
// Item | Qty (−/input/+) | Rate | Discount | Total | remove button
const cartGridCols =
	"grid grid-cols-[minmax(0,1fr)_16rem_15rem_14rem_12rem_2.5rem] items-center gap-3";

/**
 * Pre-computed customer lookup map for O(1) access by ID.
 * Rebuilt when allCustomers changes.
 */
const customerMap = computed(() => {
	const map = new Map();
	for (const cust of allCustomers.value) {
		map.set(cust.name, cust);
	}
	return map;
});

/**
 * Instant customer search results with in-memory filtering.
 *
 * Performs zero-latency filtering on the cached customer list.
 * Searches across customer_name, mobile_no, and customer ID.
 * Returns max 20 results to keep dropdown performant.
 *
 * @returns {Array} Filtered customer objects matching search query
 */
const customerResults = computed(() => {
	const searchValue = customerSearch.value.trim().toLowerCase();

	// When focused with no/short search term, show frequent customers (top 5)
	if (searchValue.length < 2) {
		if (customerSearchFocused.value) {
			// Get frequent customer IDs from the store
			// const frequentIds = customerSearchStore.frequentCustomers.slice(0, 5);
			// if (frequentIds.length > 0) {
			// 	const frequentCustomers = [];
			// 	for (const id of frequentIds) {
			// 		const cust = customerMap.value.get(id);
			// 		if (cust) frequentCustomers.push(cust);
			// 	}
			// 	return frequentCustomers;
			// }
			// If no frequent customers, show first 5 from the list
			return allCustomers.value.slice(0, 10);
		}
		return [];
	}

	// Instant in-memory filter
	return allCustomers.value
		.filter((cust) => {
			const name = (cust.customer_name || "").toLowerCase();
			const mobile = (cust.mobile_no || "").toLowerCase();
			const id = (cust.name || "").toLowerCase();

			return (
				name.includes(searchValue) ||
				mobile.includes(searchValue) ||
				id.includes(searchValue)
			);
		})
		.slice(0, 20);
});

/**
 * Reset keyboard selection index when search results change.
 * Ensures the selection doesn't point to a non-existent result.
 */
watch(customerResults, () => {
	selectedIndex.value = -1;
});

/**
 * ============================================================================
 * FUNCTIONS
 * ============================================================================
 */

// ─────────────────────────────────────────────────────────────────────────────
// Customer Search Functions
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Handle customer search input with instant reactivity.
 * Updates the customerSearch ref which triggers computed filtering.
 * @param {Event} event - Input event from search field
 */
function handleSearchInput(event) {
	customerSearch.value = event.target.value;
}

// Track if customer history has been loaded this session
const customerHistoryLoaded = ref(false);

/**
 * Handle search input focus - shows frequent customers dropdown.
 */
function handleSearchFocus() {
	customerSearchFocused.value = true;
	// Load customer history only once per session for faster subsequent focuses
	if (!customerHistoryLoaded.value) {
		customerSearchStore.loadCustomerHistory();
		customerHistoryLoaded.value = true;
	}
}

/**
 * Handle search input blur - hides dropdown after a short delay.
 * Short delay as fallback for keyboard/tab navigation (mousedown.prevent handles click cases).
 */
function handleSearchBlur() {
	// Reduced delay - mousedown.prevent handles most cases, this is just for keyboard nav
	setTimeout(() => {
		customerSearchFocused.value = false;
	}, 100);
}

/**
 * Handle keyboard navigation in customer search dropdown.
 * Supports:
 * - ArrowDown/ArrowUp: Navigate through results
 * - Enter: Select current or auto-select single result
 * - Escape: Clear search
 *
 * @param {KeyboardEvent} event - Keyboard event from search input
 */
function handleKeydown(event) {
	if (customerResults.value.length === 0) return;

	if (event.key === "ArrowDown") {
		event.preventDefault();
		selectedIndex.value = Math.min(selectedIndex.value + 1, customerResults.value.length - 1);
	} else if (event.key === "ArrowUp") {
		event.preventDefault();
		selectedIndex.value = Math.max(selectedIndex.value - 1, -1);
	} else if (event.key === "Enter") {
		event.preventDefault();
		if (selectedIndex.value >= 0 && selectedIndex.value < customerResults.value.length) {
			selectCustomer(customerResults.value[selectedIndex.value]);
		} else if (customerResults.value.length === 1) {
			// Auto-select if only one result
			selectCustomer(customerResults.value[0]);
		}
	} else if (event.key === "Escape") {
		customerSearch.value = "";
	}
}

/**
 * Select a customer from search results.
 * Emits select-customer event and resets search state.
 * Tracks customer selection for frequency-based suggestions.
 * @param {Object} cust - Customer object to select
 */
function selectCustomer(cust) {
	// Track selection for frequent customers feature
	customerSearchStore.trackCustomerSelection(cust.name);
	emit("select-customer", cust);
	customerSearch.value = "";
	selectedIndex.value = -1;
	customerSearchFocused.value = false;
	previousCustomer.value = null;
}

/**
 * Remove the selected customer.
 * Clears the customer and focuses the search input.
 */
async function removeCustomer() {
	previousCustomer.value = null;
	await clearCustomer();
}

/**
 * Clear the currently selected customer.
 * Emits select-customer with null to deselect.
 */
async function clearCustomer() {
	emit("select-customer", null);
	await nextTick();
	const searchInput = document.getElementById("cart-customer-search");
	if (searchInput) {
		searchInput.focus();
	}
}

/**
 * Open customer creation dialog with current search text.
 * Pre-fills the new customer name with the search query.
 */
function createNewCustomer() {
	const searchValue = customerSearch.value;
	// Close dropdown immediately
	customerSearch.value = "";
	customerSearchFocused.value = false;
	// Emit event to open customer creation dialog
	emit("create-customer", searchValue);
}

// ─────────────────────────────────────────────────────────────────────────────
// Utility Functions
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Get initials from a customer name for avatar display.
 * Returns first letter of first two words, or first two letters if single word.
 *
 * @param {String} name - Customer name
 * @returns {String} 2-letter initials (uppercase)
 */
function getInitials(name) {
	if (!name || !name.trim()) return "?";
	const parts = name.trim().split(/\s+/).filter(Boolean);
	if (parts.length === 0) return "?";
	const first = Array.from(parts[0])[0] || "?";
	if (parts.length >= 2) {
		const second = Array.from(parts[1])[0] || "?";
		return (first + second).toUpperCase();
	}
	return Array.from(parts[0]).slice(0, 2).join("").toUpperCase();
}

/**
 * Format a numeric amount as currency string.
 * Uses the component's currency prop for formatting.
 *
 * @param {Number} amount - Amount to format
 * @returns {String} Formatted currency string (e.g., "$1,234.56")
 */
function formatCurrency(amount) {
	return formatCurrencyUtil(Number.parseFloat(amount || 0), props.currency);
}

// ─────────────────────────────────────────────────────────────────────────────
// Quantity Control Functions
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Intelligently determine the step size based on current quantity.
 * - Whole numbers (1, 2, 3): step by 1
 * - Multiples of 0.5 (1.5, 2.5): step by 0.5
 * - Multiples of 0.25 (0.25, 0.75): step by 0.25
 * - Multiples of 0.1 (0.1, 0.3): step by 0.1
 * - Other decimals: step by 0.01
 */
function getSmartStep(quantity) {
	// Check if it's a whole number
	if (quantity === Math.floor(quantity)) {
		return 1;
	}

	// Round to 4 decimal places to avoid floating point errors
	const rounded = Math.round(quantity * 10000) / 10000;

	// Check if it's a multiple of 0.5
	if (Math.abs(rounded % 0.5) < 0.0001) {
		return 0.5;
	}

	// Check if it's a multiple of 0.25
	if (Math.abs(rounded % 0.25) < 0.0001) {
		return 0.25;
	}

	// Check if it's a multiple of 0.1
	if (Math.abs(rounded % 0.1) < 0.0001) {
		return 0.1;
	}

	// For other decimals, use 0.01 for fine control
	return 0.01;
}

/**
 * Increment item quantity using smart step.
 * Uses getSmartStep to determine appropriate increment value.
 *
 * @param {Object} item - Cart item to increment
 */
function incrementQuantity(item) {
	// Prevent editing resolved barcode items
	if (item.is_resolved_barcode) return;

	const step = getSmartStep(item.quantity);
	const newQty = Math.round((item.quantity + step) * 10000) / 10000;
	emit("update-quantity", item.row_id, newQty);
}

/**
 * Decrement item quantity using smart step.
 * Removes item if quantity would become zero or negative.
 *
 * @param {Object} item - Cart item to decrement
 */
function decrementQuantity(item) {
	// Prevent editing resolved barcode items
	if (item.is_resolved_barcode) return;

	const step = getSmartStep(item.quantity);
	const newQty = Math.round((item.quantity - step) * 10000) / 10000;

	if (newQty <= 0) {
		// If quantity would be 0 or negative, remove the item
		emit("remove-item", item.row_id);
	} else {
		emit("update-quantity", item.row_id, newQty);
	}
}

// ─────────────────────────────────────────────────────────────────────────────
// UOM (Unit of Measure) Functions
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Toggle UOM dropdown visibility for an item.
 * Uses unique key combining item_code + uom to handle same item with different UOMs.
 */
function toggleUomDropdown(rowId) {
	openUomDropdown.value = openUomDropdown.value === rowId ? null : rowId;
}

/**
 * Select a UOM from dropdown - changes UOM and closes dropdown
 * Handles merging if target UOM already exists in cart
 */
async function selectUom(item, newUom) {
	if (item.uom === newUom) {
		openUomDropdown.value = null;
		return;
	}

	await cartStore.changeItemUOM(item.row_id, newUom);
	openUomDropdown.value = null;
	emit("update-uom", item.item_code, newUom);
}

// ─────────────────────────────────────────────────────────────────────────────
// Item Edit Dialog Functions
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Open the edit item dialog for an item.
 * Creates a copy of the item to avoid mutating the original.
 * Used for serial number items and advanced editing.
 *
 * @param {Object} item - Cart item to edit
 */
function openEditDialog(item) {
	selectedItem.value = { ...item };
	showEditDialog.value = true;
}

/**
 * Handle item update from edit dialog.
 * Updates item via cart store and emits for parent compatibility.
 *
 * @param {Object} updatedItem - Updated item data from dialog
 */
async function handleUpdateItem(updatedItem) {
	// Use store method to update the line
	await cartStore.updateItemDetails(updatedItem.row_id, updatedItem);
	// Also emit for parent component compatibility
	emit("edit-item", updatedItem);
}

// ─────────────────────────────────────────────────────────────────────────────
// Event Handlers & Lifecycle
// ─────────────────────────────────────────────────────────────────────────────

function selectDocType(type) {
	cartStore.setTargetDoctype(type);
}

/**
 * Handle clicks outside interactive elements.
 * - Closes customer search dropdown when clicking outside
 * - Closes UOM dropdown when clicking outside
 * - Closes cart sort dropdown when clicking outside
 *
 * @param {MouseEvent} event - Click event
 */
function handleOutsideClick(event) {
	const target = event.target;

	// Close customer search if clicking outside
	if (
		customerSearchContainer.value &&
		target instanceof Node &&
		!customerSearchContainer.value.contains(target)
	) {
		customerSearch.value = "";

		// Restore previous customer if set and no customer selected
		if (previousCustomer.value && !props.customer) {
			emit("select-customer", previousCustomer.value);
			previousCustomer.value = null;
		}
	}

	// Close UOM dropdown if clicking outside
	if (openUomDropdown.value !== null) {
		// Check if click is outside all UOM dropdowns
		const clickedInsideUomDropdown =
			target instanceof Element && target.closest(".group\\/uom");
		if (!clickedInsideUomDropdown) {
			openUomDropdown.value = null;
		}
	}

	// Close cart sort dropdown if clicking outside
	if (
		showCartSortDropdown.value &&
		cartSortContainer.value &&
		target instanceof Node &&
		!cartSortContainer.value.contains(target)
	) {
		showCartSortDropdown.value = false;
	}
}

/**
 * Component mounted - register global click listener.
 * Used for click-outside detection on dropdowns.
 */
onMounted(() => {
	if (typeof document === "undefined") return;
	// Use mousedown instead of click to catch events before they are swallowed by other handlers
	document.addEventListener("mousedown", handleOutsideClick);
});

/**
 * Component unmounting - cleanup global click listener.
 * Prevents memory leaks by removing event listener.
 */
onBeforeUnmount(() => {
	if (typeof document === "undefined") return;
	document.removeEventListener("mousedown", handleOutsideClick);
});
</script>
```
