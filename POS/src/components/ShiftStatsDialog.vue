<template>
  <Dialog v-model="open" :options="{ size: '3xl' }">
    <template #body>
      <div class="bg-white dark:bg-gray-900 p-5 select-none text-start max-h-[90vh] flex flex-col">
        <div class="flex items-start justify-between gap-4 mb-4">
          <div>
            <h3 class="text-xl font-semibold text-gray-900 dark:text-gray-100">
              {{ __('Shift Statistics') }}
            </h3>
            <p v-if="openedAt" class="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
              {{ __('Since {0}', [openedAt]) }}
            </p>
          </div>
          <button
            type="button"
            class="h-12 px-4 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-gray-100 text-base font-semibold active:bg-gray-200 dark:active:bg-gray-700 disabled:opacity-50 transition-colors duration-75 touch-manipulation"
            :disabled="statsResource.loading || syncStore.isOffline"
            @click="loadStats"
          >
            {{ __('Refresh') }}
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

            <div class="grid grid-cols-2 md:grid-cols-4 gap-2 mb-5">
              <div v-for="tile in tiles" :key="tile.label" class="rounded-xl bg-gray-50 dark:bg-gray-800 px-4 py-3">
                <p class="text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">{{ tile.label }}</p>
                <p class="text-2xl font-bold text-gray-900 dark:text-gray-100 tabular-nums">{{ tile.value }}</p>
                <p v-if="tile.hint" class="text-sm text-gray-500 dark:text-gray-400 tabular-nums">{{ tile.hint }}</p>
              </div>
            </div>

            <p v-if="!stats.sales_count && !stats.returns_count" class="py-8 text-center text-base text-gray-500 dark:text-gray-400">
              {{ __('No sales in this shift yet.') }}
            </p>

            <template v-else>
              <section>
                <h4 class="text-base font-semibold text-gray-900 dark:text-gray-100 mb-2">{{ __('Items') }}</h4>
                <div class="rounded-xl border border-gray-200 dark:border-gray-700 divide-y divide-gray-200 dark:divide-gray-700">
                  <div
                    v-for="(item, index) in visibleItems"
                    :key="item.item_code"
                    class="flex items-center justify-between gap-4 px-4 py-3"
                  >
                    <span class="flex items-baseline gap-3 min-w-0">
                      <span class="text-sm text-gray-400 dark:text-gray-500 tabular-nums w-6 flex-shrink-0">{{ index + 1 }}.</span>
                      <span class="min-w-0">
                        <span class="block text-base font-medium text-gray-900 dark:text-gray-100 truncate">{{ item.item_name }}</span>
                        <span class="block text-sm text-gray-500 dark:text-gray-400 truncate">{{ item.item_group }}</span>
                      </span>
                    </span>
                    <span class="flex items-baseline gap-3 flex-shrink-0 tabular-nums">
                      <span class="text-sm text-gray-500 dark:text-gray-400">{{ __('{0} pcs', [qty(item.qty)]) }}</span>
                      <span class="text-base font-semibold text-gray-900 dark:text-gray-100 w-24 text-end">{{ money(item.amount) }}</span>
                    </span>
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

        <button
          type="button"
          class="mt-4 h-16 w-full rounded-xl bg-primary hover:bg-primary-hover active:bg-primary-active text-white text-lg font-bold transition-colors duration-75 touch-manipulation"
          @click="open = false"
        >
          {{ __('Close') }}
        </button>
      </div>
    </template>
  </Dialog>
</template>

<script setup>
import { Dialog, createResource } from "frappe-ui"
import { computed, ref, watch } from "vue"
import { usePOSShiftStore } from "../stores/posShift"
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

const shiftStore = usePOSShiftStore()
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
		{
			label: __("Revenue"),
			value: money(s.total),
			hint: s.returns_count ? __("{0} returned", [money(s.returns_total)]) : "",
		},
		{
			label: __("Sales"),
			value: s.sales_count,
			hint: s.returns_count ? __("{0} returns", [s.returns_count]) : "",
		},
		{
			label: __("Average Sale"),
			value: money(s.sales_count ? s.sales_total / s.sales_count : 0),
		},
		{
			label: __("Items Sold"),
			value: qty(s.items_sold),
			hint: s.sales_count ? __("{0} per sale", [qty(s.items_sold / s.sales_count)]) : "",
		},
	]
})

const visibleItems = computed(() =>
	showAllItems.value ? stats.value.items : stats.value.items.slice(0, ITEM_LIMIT),
)

const openedAt = computed(() => {
	const value = shiftStore.currentShift?.period_start_date
	if (!value) return ""
	const d = new Date(String(value).replace(" ", "T"))
	if (Number.isNaN(d.getTime())) return ""
	const pad = (n) => String(n).padStart(2, "0")
	return `${pad(d.getHours())}:${pad(d.getMinutes())}`
})

function money(amount) {
	return (Number.parseFloat(amount) || 0).toFixed(2)
}

function qty(value) {
	const n = Number(value) || 0
	return Number.isInteger(n) ? String(n) : n.toFixed(1)
}

</script>
