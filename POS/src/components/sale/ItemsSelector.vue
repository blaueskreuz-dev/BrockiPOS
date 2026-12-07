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
				<ItemButton v-for="item in filteredItems" :key="item.item_code" :item="item" class="h-40"
					@touchstart.passive="getOptimizedClickHandler(item).touchstart"
					@touchmove.passive="getOptimizedClickHandler(item).touchmove"
					@touchend.passive="getOptimizedClickHandler(item).touchend"
					@click="getOptimizedClickHandler(item).click" />
			</div>
		</div>
	</div>
</template>

<script setup>
import ItemButton from "@/components/sale/ItemButton.vue"
import { useItemSearchStore } from "@/stores/itemSearch"
import { storeToRefs } from "pinia"
import { onUnmounted, watch } from "vue"
import { createOptimizedClickHandler } from "@/utils/lowEndOptimizations"

const props = defineProps({
	posProfile: String,
})

const emit = defineEmits(["item-selected"])

const itemStore = useItemSearchStore()
const { filteredItems, loading } = storeToRefs(itemStore)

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

function handleItemClick(itemCode) {
	const item = filteredItems.value.find(i => i.item_code === itemCode)
	if (item) emit("item-selected", item)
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
