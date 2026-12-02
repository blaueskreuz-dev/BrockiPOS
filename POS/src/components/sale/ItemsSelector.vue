<template>
	<div class="flex flex-col h-full bg-gray-50">
		<!-- Initial Loading State -->
		<div v-if="loading && filteredItems.length === 0" class="flex-1 flex items-center justify-center p-3">
			<div class="text-center py-8">
				<div class="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto"></div>
				<p class="mt-3 text-xs text-gray-500">{{ __('Loading items...') }}</p>
			</div>
		</div>

		<!-- Empty State -->
		<div v-else-if="filteredItems.length === 0" class="flex-1 flex items-center justify-center p-3">
			<p class="text-xs text-gray-500">{{ __('No items available') }}</p>
		</div>

		<!-- Item Grid -->
		<div v-else class="flex-1 overflow-y-auto p-1.5 sm:p-3" style="min-height: 0;">
			<div class="grid grid-cols-6 gap-2 sm:gap-3">
				<div v-for="item in filteredItems" :key="item.item_code"
					@touchstart.passive="getOptimizedClickHandler(item).touchstart"
					@touchmove.passive="getOptimizedClickHandler(item).touchmove"
					@touchend.passive="getOptimizedClickHandler(item).touchend"
					@click="getOptimizedClickHandler(item).click" :class="[
						item.brocki_pos_button_color ? '' : 'bg-gray-500',
						'h-40 flex items-center justify-center p-2 rounded-xl shadow-md text-white hover:brightness-90 active:brightness-75 touch-manipulation transition-[filter] duration-75 cursor-pointer select-none'
					]" :style="item.brocki_pos_button_color ? { backgroundColor: item.brocki_pos_button_color } : null">
					<h3 class="text-sm sm:text-base font-semibold text-center leading-tight line-clamp-3 break-words">
						{{ item.item_name }}
					</h3>
				</div>
			</div>
		</div>
	</div>
</template>

<script setup>
import { useItemSearchStore } from "@/stores/itemSearch"
import { usePOSSettingsStore } from "@/stores/posSettings"
import { useToast } from "@/composables/useToast"
import { storeToRefs } from "pinia"
import { onUnmounted, watch } from "vue"
import { createOptimizedClickHandler } from "@/utils/lowEndOptimizations"
import { shouldValidateItemStock } from "@/utils/stockValidator"

const props = defineProps({
	posProfile: String,
	cartItems: {
		type: Array,
		default: () => [],
	},
})

const emit = defineEmits(["item-selected"])

const settingsStore = usePOSSettingsStore()
const { showError } = useToast()

const itemStore = useItemSearchStore()
const { filteredItems, loading } = storeToRefs(itemStore)

// Watch for cart items changes (uses length + hash instead of deep watch)
// Tracks: length, item_code, quantity, and amount to detect all cart changes including array replacements
watch(
	() =>
		`${props.cartItems.length}-${props.cartItems.map((i) => `${i.item_code}:${i.quantity || 0}:${i.amount || 0}`).join("|")}`,
	() => {
		itemStore.setCartItems(props.cartItems)
	},
	{ immediate: true, flush: 'sync' }, // Synchronous to ensure immediate stock updates
)

watch(
	() => props.posProfile,
	(newProfile) => {
		if (newProfile) {
			itemStore.setPosProfile(newProfile)
		}
	},
	{ immediate: true },
)

onUnmounted(() => {
	itemStore.cleanup()
	optimizedClickHandlers.clear()
})

// Optimized click handlers for better touch response
const optimizedClickHandlers = new Map()

function getOptimizedClickHandler(item) {
	const key = item.item_code
	if (!optimizedClickHandlers.has(key)) {
		const handler = createOptimizedClickHandler(() => {
			handleItemClick(item.item_code)
		}, {
			feedback: true
		})
		optimizedClickHandlers.set(key, handler)
	}
	return optimizedClickHandlers.get(key)
}

/**
 * Validates stock and emits item-selected if valid
 * @param {Object} item - Item to select
 * @returns {boolean} - True if item was emitted, false if blocked
 */
function selectItem(item) {
	if (!item) return false

	// Early out-of-stock guard — full qty validation happens in cartStore.addItem()
	if (!item.has_variants && settingsStore.shouldEnforceStockValidation() && shouldValidateItemStock(item)) {
		const qty = item.actual_qty ?? item.stock_qty ?? 0
		if (qty <= 0) {
			showError(__('"{0}" is out of stock in warehouse "{1}".', [item.item_name, item.warehouse || '']))
			return false
		}
	}

	emit("item-selected", item)
	return true
}

function handleItemClick(itemCode) {
	const item = filteredItems.value.find(i => i.item_code === itemCode)
	selectItem(item)
}

// Expose methods for parent component
defineExpose({
	loadItems: () => itemStore.loadAllItems(props.posProfile),
})
</script>

<style scoped>
/* Performance optimizations for low-end devices */
[class*="grid-cols-"]>div {
	will-change: opacity;
	transform: translateZ(0);
	backface-visibility: hidden;
}

.overflow-y-auto {
	-webkit-overflow-scrolling: touch;
	transform: translateZ(0);
	will-change: scroll-position;
}
</style>
