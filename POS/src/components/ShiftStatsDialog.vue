<template>
  <Dialog v-model="open" :options="{ size: '3xl' }">
    <template #body>
      <div class="bg-white dark:bg-gray-900 p-5 select-none text-start max-h-[90vh] flex flex-col">
        <div class="flex items-start justify-between mb-4">
          <h3 class="text-xl font-semibold text-gray-900 dark:text-gray-100">
            {{ __('Shift Statistics') }}
          </h3>
          <button
            class="-me-2 -mt-1 p-2 rounded-lg text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 touch-manipulation"
            :aria-label="__('Close')"
            @click="open = false"
          >
            <FeatherIcon name="x" class="w-6 h-6" />
          </button>
        </div>

        <div class="flex-1 min-h-0 overflow-y-auto -mx-1 px-1">
          <div v-if="syncStore.isOffline && !stats" class="rounded-xl bg-gray-50 dark:bg-gray-800 px-4 py-4">
            <p class="text-base text-gray-700 dark:text-gray-300">{{ __('Statistics are only available online.') }}</p>
          </div>

          <div v-else-if="statsResource.loading && !stats" class="py-12 flex justify-center">
            <div class="animate-spin rounded-full h-10 w-10 border-b-4 border-primary"></div>
          </div>

          <div v-else-if="errorMessage" class="rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 px-4 py-3">
            <p class="text-base text-red-700 dark:text-red-400">{{ errorMessage }}</p>
          </div>

          <template v-else-if="stats">
            <div v-if="syncStore.pendingInvoicesCount > 0" class="mb-4 rounded-xl bg-orange-50 dark:bg-orange-900/20 px-4 py-3">
              <p class="text-base text-orange-800 dark:text-orange-300">
                {{ __('{0} offline invoice(s) are not included yet.', [syncStore.pendingInvoicesCount]) }}
              </p>
            </div>

            <div class="grid grid-cols-3 gap-2 mb-5">
              <div v-for="tile in tiles" :key="tile.label" class="rounded-xl bg-gray-50 dark:bg-gray-800 px-4 py-3">
                <p class="text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">{{ tile.label }}</p>
                <p class="text-2xl font-bold text-gray-900 dark:text-gray-100 tabular-nums">{{ tile.value }}</p>
              </div>
            </div>

            <p v-if="!stats.items.length" class="py-8 text-center text-base text-gray-500 dark:text-gray-400">
              {{ __('No sales in this shift yet.') }}
            </p>

            <template v-else>
              <section>
                <div class="rounded-xl border border-gray-200 dark:border-gray-700 divide-y divide-gray-200 dark:divide-gray-700">
                  <div class="flex items-center gap-4 px-4 py-2 bg-gray-50 dark:bg-gray-800 rounded-t-xl text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">
                    <span class="flex-1">{{ __('Item') }}</span>
                    <span class="w-20 text-end">{{ __('Quantity') }}</span>
                    <span class="w-24 text-end">{{ __('Amount') }}</span>
                  </div>
                  <div
                    v-for="item in visibleItems"
                    :key="item.item_code"
                    class="flex items-center gap-4 px-4 py-3"
                  >
                    <span class="flex-1 min-w-0 text-base font-medium text-gray-900 dark:text-gray-100 truncate">{{ item.item_name }}</span>
                    <span class="w-20 text-end text-base text-gray-700 dark:text-gray-300 tabular-nums">{{ qty(item.qty) }}</span>
                    <span class="w-24 text-end text-base font-semibold text-gray-900 dark:text-gray-100 tabular-nums">{{ money(item.amount) }}</span>
                  </div>
                </div>
                <button
                  v-if="stats.items.length > ITEM_LIMIT"
                  type="button"
                  class="mt-2 w-full h-12 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-gray-100 text-base font-semibold active:bg-gray-200 dark:active:bg-gray-700 transition-colors duration-75 touch-manipulation"
                  @click="showAllItems = !showAllItems"
                >
                  {{ showAllItems ? __('Show less') : __('Show all {0} items', [stats.items.length]) }}
                </button>
              </section>
            </template>
          </template>
        </div>
      </div>
    </template>
  </Dialog>
</template>

<script setup>
import { Dialog, FeatherIcon, createResource } from "frappe-ui"
import { computed, ref, watch } from "vue"
import { usePOSSyncStore } from "../stores/posSync"

const ITEM_LIMIT = 12

const props = defineProps({
	modelValue: {
		type: Boolean,
		required: true,
	},
	openingShift: {
		type: String,
		default: "",
	},
})

const emit = defineEmits(["update:modelValue"])

const open = computed({
	get: () => props.modelValue,
	set: (value) => emit("update:modelValue", value),
})

const syncStore = usePOSSyncStore()

const statsResource = createResource({
	url: "pos_next.api.shifts.get_shift_stats",
	auto: false,
})

const stats = ref(null)
const errorMessage = ref("")
const showAllItems = ref(false)

watch(open, (isOpen) => {
	if (isOpen) {
		syncStore.updatePendingCount()
		loadStats()
	} else {
		stats.value = null
		errorMessage.value = ""
		showAllItems.value = false
	}
})

watch(
	() => syncStore.isOffline,
	(isOffline) => {
		if (open.value && !isOffline && !stats.value) loadStats()
	},
)

async function loadStats() {
	if (!props.openingShift || syncStore.isOffline) return
	errorMessage.value = ""
	try {
		stats.value = await statsResource.submit({ opening_shift: props.openingShift })
	} catch (error) {
		console.error("Error loading shift stats:", error)
		errorMessage.value = __("Unable to load shift data. Please check your connection and try again.")
	}
}

const tiles = computed(() => {
	const s = stats.value
	return [
		{ label: __("Revenue"), value: money(s.total) },
		{ label: __("Sales"), value: s.sales_count },
		{ label: __("Items Sold"), value: qty(s.items_sold) },
	]
})

const visibleItems = computed(() =>
	showAllItems.value ? stats.value.items : stats.value.items.slice(0, ITEM_LIMIT),
)

function money(amount) {
	return (Number.parseFloat(amount) || 0).toFixed(2)
}

function qty(value) {
	const n = Number(value) || 0
	return Number.isInteger(n) ? String(n) : n.toFixed(1)
}
</script>
