<template>
	<Dialog disable-outside-click-to-close v-model="show" :options="{ size: '5xl' }">
		<template #body>
			<div class="h-[85vh] flex flex-col bg-white dark:bg-gray-900 p-5 select-none">
				<!-- Header -->
				<div class="flex items-start justify-between mb-4">
					<h3 class="text-2xl font-semibold text-gray-900 dark:text-gray-100">
						{{ __('Offline Invoices') }}
					</h3>
					<button
						class="-me-2 -mt-1 p-2 rounded-lg text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 touch-manipulation"
						:aria-label="__('Close')"
						@click="show = false"
					>
						<FeatherIcon name="x" class="w-7 h-7" />
					</button>
				</div>

				<!-- Empty State -->
				<div
					v-if="invoices.length === 0"
					class="flex-1 flex flex-col items-center justify-center text-center"
				>
					<p class="text-lg font-semibold text-gray-900 dark:text-gray-100">
						{{ __('No pending offline invoices') }}
					</p>
				</div>

				<!-- Invoices table (same look as the draft invoices dialog) -->
				<div
					v-else
					class="flex-1 min-h-0 overflow-y-auto flex flex-col gap-2 rounded-xl bg-gray-100 dark:bg-gray-800 p-2 pt-0"
				>
					<div
						:class="[
							gridCols,
							'sticky top-0 z-[1] bg-gray-100 dark:bg-gray-800 border border-transparent px-3 pt-3 pb-1 text-base font-semibold text-gray-600 dark:text-gray-400',
						]"
					>
						<span>{{ __('Date') }}</span>
						<span class="text-end">{{ __('Items') }}</span>
						<span class="text-end">{{ __('Total') }}</span>
						<span></span>
					</div>

					<div
						v-for="invoice in invoices"
						:key="invoice.id"
						:class="[
							gridCols,
							'rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 shadow-sm px-4 py-3',
						]"
					>
						<div class="min-w-0">
							<div class="text-xl font-semibold text-gray-900 dark:text-gray-100 tabular-nums truncate">
								{{ formatDateTime(invoice.timestamp) }}
							</div>
							<div v-if="invoice.retry_count > 0" class="text-base text-gray-500">
								{{ __('{0} failed', [invoice.retry_count]) }}
							</div>
						</div>
						<span class="text-lg text-gray-700 dark:text-gray-300 tabular-nums text-end">
							{{ invoice.data.items?.length || 0 }}
						</span>
						<span class="text-xl font-bold text-gray-900 dark:text-gray-100 tabular-nums text-end">
							{{ formatCurrency(invoice.data.grand_total || 0) }}
						</span>
						<div class="flex items-center justify-end">
							<button
								type="button"
								:class="[actionButtonClass, 'bg-primary hover:bg-primary-hover active:bg-primary-active']"
								@click="viewDetails(invoice)"
							>
								{{ __('Details') }}
							</button>
						</div>
					</div>
				</div>

				<!-- Footer -->
				<div v-if="!isOffline && invoices.length > 0" class="pt-4">
					<button
						type="button"
						:disabled="isSyncing"
						class="h-16 px-10 rounded-xl bg-primary hover:bg-primary-hover active:bg-primary-active disabled:opacity-60 text-white text-xl font-bold shadow-md transition-colors duration-75 touch-manipulation"
						@click="$emit('sync-all')"
					>
						{{ isSyncing ? __('Syncing...') : __('Sync All') }}
					</button>
				</div>
			</div>
		</template>
	</Dialog>

	<!-- Details Dialog -->
	<Dialog disable-outside-click-to-close v-model="showDetails" :options="{ title: __('Invoice Details'), size: 'lg' }">
		<template #body-content>
			<div v-if="selectedInvoice" class="flex flex-col gap-3 sm:flex flex-col gap-4">
				<div class="bg-gray-50 p-3 sm:p-4 rounded-lg">
					<h4 class="font-semibold text-gray-900 mb-2 text-sm sm:text-base">{{ __('Items') }}</h4>
					<div class="flex flex-col gap-2">
						<div
							v-for="(item, idx) in selectedInvoice.data.items"
							:key="idx"
							class="flex justify-between text-xs sm:text-sm gap-2"
						>
							<span class="truncate">{{ item.item_name || item.item_code }} × {{ item.quantity || item.qty }}</span>
							<span class="font-semibold flex-shrink-0">{{ formatCurrency(item.amount || 0) }}</span>
						</div>
					</div>
				</div>

				<div class="bg-gray-50 p-3 sm:p-4 rounded-lg">
					<div class="flex justify-between mb-1 text-xs sm:text-sm">
						<span class="text-gray-600">{{ __('Subtotal') }}</span>
						<span>{{ formatCurrency(selectedInvoice.data.total || 0) }}</span>
					</div>
					<div v-if="selectedInvoice.data.total_tax" class="flex justify-between mb-1 text-xs sm:text-sm">
						<span class="text-gray-600">{{ __('Tax') }}</span>
						<span>{{ formatCurrency(selectedInvoice.data.total_tax) }}</span>
					</div>
					<div v-if="selectedInvoice.data.total_discount" class="flex justify-between mb-1 text-xs sm:text-sm">
						<span class="text-gray-600">{{ __('Discount') }}</span>
						<span class="text-red-600">-{{ formatCurrency(selectedInvoice.data.total_discount) }}</span>
					</div>
					<div class="flex justify-between font-semibold text-base sm:text-lg pt-2 border-t">
						<span>{{ __('Grand Total') }}</span>
						<span>{{ formatCurrency(selectedInvoice.data.grand_total || 0) }}</span>
					</div>
				</div>
			</div>
		</template>
		<template #actions>
			<Button variant="subtle" @click="showDetails = false" class="w-full sm:w-auto">{{ __('Close') }}</Button>
		</template>
	</Dialog>
</template>

<script setup>
import { DEFAULT_CURRENCY, formatCurrency as formatCurrencyUtil } from "@/utils/currency"
import { Button, Dialog, FeatherIcon } from "frappe-ui"
import { computed, ref } from "vue"

const props = defineProps({
	modelValue: Boolean,
	isOffline: {
		type: Boolean,
		default: false,
	},
	pendingInvoices: {
		type: Array,
		default: () => [],
	},
	isSyncing: {
		type: Boolean,
		default: false,
	},
	currency: {
		type: String,
		default: DEFAULT_CURRENCY,
	},
})

const emit = defineEmits(["update:modelValue", "sync-all", "refresh"])

const gridCols = "grid grid-cols-[minmax(0,1fr)_6rem_10rem_8rem] items-center gap-3"

const actionButtonClass =
	"w-28 h-14 flex items-center justify-center rounded-xl text-white text-lg font-semibold shadow-sm transition-colors duration-75 touch-manipulation"

const show = computed({
	get: () => props.modelValue,
	set: (val) => emit("update:modelValue", val),
})

const invoices = computed(() => props.pendingInvoices)
const selectedInvoice = ref(null)
const showDetails = ref(false)

function formatCurrency(amount) {
	return formatCurrencyUtil(amount, props.currency)
}

const pad = (n) => String(n).padStart(2, "0")

function formatDateTime(timestamp) {
	const date = new Date(timestamp)
	return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}, ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function viewDetails(invoice) {
	selectedInvoice.value = invoice
	showDetails.value = true
}
</script>
