<template>
	<Dialog disable-outside-click-to-close v-model="show" :options="{ title: 'return', size: dynamicDialogSize }">
		<template #body>
			<div class="bg-white dark:bg-gray-900 p-5 select-none">
				<div class="flex items-center justify-between mb-4">
					<h3 class="text-2xl font-semibold text-gray-900 dark:text-gray-100">
						{{ __("Return") }}
					</h3>
					<button
						class="-me-2 p-2 rounded-lg text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 touch-manipulation"
						:aria-label="__('Close')"
						:disabled="submitting"
						@click="show = false"
					>
						<FeatherIcon name="x" class="w-7 h-7" />
					</button>
				</div>

				<div class="h-[75vh] grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_22rem] gap-3 lg:gap-6">
					<div class="flex flex-col gap-3 min-h-0">
						<div class="flex-1 min-h-0 flex flex-col bg-white rounded-xl border border-gray-200 overflow-hidden">
							<div class="flex items-center justify-between px-4 py-3 border-b border-gray-200 text-lg font-semibold text-gray-600">
								<span>{{ __("Item") }}</span>
								<span class="pe-12">{{ __("Amount") }}</span>
							</div>
							<div class="flex-1 min-h-0 overflow-y-auto divide-y divide-gray-100">
								<div
									v-for="line in lines"
									:key="line.row_id"
									class="flex items-center justify-between gap-2 ps-4 pe-1 h-16 text-xl"
								>
									<span class="flex-1 min-w-0 truncate text-gray-900">{{ line.item_name }}</span>
									<span class="font-semibold text-gray-900 tabular-nums">{{ formatCurrency(line.rate) }}</span>
									<button
										type="button"
										:disabled="submitting"
										class="w-12 h-12 flex items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 active:bg-gray-200 transition-colors touch-manipulation"
										:aria-label="__('Remove')"
										@click="removeLine(line.row_id)"
									>
										<FeatherIcon name="x" class="w-5 h-5" />
									</button>
								</div>
							</div>
						</div>

						<div class="shrink-0 max-h-[60%] overflow-y-auto">
							<div
								v-if="returnableItems.length === 0"
								class="py-6 text-center text-lg text-gray-600 dark:text-gray-400"
							>
								{{ __('No item allows returns. Enable "Allow Returns" on the item.') }}
							</div>
							<div v-else class="grid grid-cols-5 gap-3 p-1">
								<ItemButton
									v-for="item in returnableItems"
									:key="item.item_code"
									:item="item"
									class="h-32"
									@click="openPriceKeypad(item)"
								/>
							</div>
						</div>
					</div>

					<div class="flex flex-col justify-end gap-3">
						<div class="flex items-baseline justify-between px-2.5 text-2xl font-bold text-gray-900 dark:text-gray-100">
							<span>{{ __("Refund") }}</span>
							<span class="tabular-nums">{{ formatCurrency(total) }}</span>
						</div>
						<button
							type="button"
							:disabled="lines.length === 0 || submitting"
							class="h-24 rounded-xl bg-danger hover:bg-danger-hover active:bg-danger-active disabled:bg-danger-disabled disabled:cursor-not-allowed shadow-lg text-white text-xl font-bold transition-colors duration-75 touch-manipulation"
							@click="complete"
						>
							{{ submitting ? __("Processing...") : __("Complete Return") }}
						</button>
					</div>
				</div>
			</div>

			<PriceKeypadDialog v-model="showPriceKeypad" :item="priceKeypadItem" @confirm="addLine" />
		</template>
	</Dialog>
</template>

<script setup>
import ItemButton from "@/components/sale/ItemButton.vue"
import PriceKeypadDialog from "@/components/sale/PriceKeypadDialog.vue"
import { useResponsivePayment } from "@/composables/useResponsivePayment"
import { useToast } from "@/composables/useToast"
import { usePOSCartStore } from "@/stores/posCart"
import { usePOSShiftStore } from "@/stores/posShift"
import { usePOSSyncStore } from "@/stores/posSync"
import { useItemSearchStore } from "@/stores/itemSearch"
import {
	DEFAULT_CURRENCY,
	formatCurrency as formatCurrencyUtil,
	roundCurrency,
} from "@/utils/currency"
import { offlineWorker } from "@/utils/offline/workerClient"
import { generateUUID } from "@/utils/offline/uuid"
import { openCashDrawer } from "@/utils/qzTray"
import { Dialog, FeatherIcon, call } from "frappe-ui"
import { computed, ref, watch } from "vue"

const props = defineProps({
	modelValue: Boolean,
	currency: {
		type: String,
		default: DEFAULT_CURRENCY,
	},
})

const emit = defineEmits(["update:modelValue", "completed"])

const show = computed({
	get: () => props.modelValue,
	set: (value) => emit("update:modelValue", value),
})

const { showError, showSuccess } = useToast()
const { dynamicDialogSize } = useResponsivePayment()
const cartStore = usePOSCartStore()
const shiftStore = usePOSShiftStore()
const offlineStore = usePOSSyncStore()
const itemStore = useItemSearchStore()

const returnableItems = computed(() =>
	itemStore.filteredItems.filter((item) => item.brocki_pos_allow_returns),
)

const priceKeypadItem = ref(null)
const showPriceKeypad = ref(false)

const lines = ref([])
const total = computed(() =>
	roundCurrency(lines.value.reduce((sum, line) => sum + line.rate, 0)),
)
const submitting = ref(false)

function formatCurrency(value) {
	return formatCurrencyUtil(Number.parseFloat(value || 0), props.currency)
}

function openPriceKeypad(item) {
	priceKeypadItem.value = item
	showPriceKeypad.value = true
}

function addLine(price) {
	const item = priceKeypadItem.value
	if (!item) return
	lines.value.push({
		row_id: generateUUID(),
		item_code: item.item_code,
		item_name: item.item_name,
		item_group: item.item_group,
		uom: item.stock_uom,
		rate: price,
		price_list_rate: price,
		quantity: -1,
	})
}

function removeLine(rowId) {
	lines.value = lines.value.filter((line) => line.row_id !== rowId)
}

// Every return is refunded with the profile's default payment method
async function getRefundModeOfPayment() {
	const methods = await offlineWorker.getCachedPaymentMethods(
		shiftStore.profileName,
	)
	return methods.find((method) => method.default)?.mode_of_payment
}

async function complete() {
	if (submitting.value || lines.value.length === 0) return

	const customer = shiftStore.profileCustomer
	const refundMode = await getRefundModeOfPayment()
	if (!customer) {
		showError(__("The POS Profile has no default customer"))
		return
	}
	if (!refundMode) {
		showError(__("The POS Profile has no default payment method"))
		return
	}

	submitting.value = true
	const refund = total.value
	const payments = [{ mode_of_payment: refundMode, amount: -refund }]
	const invoice = {
		doctype: "Sales Invoice",
		pos_profile: shiftStore.profileName,
		posa_pos_opening_shift: shiftStore.currentShift?.name,
		customer,
		is_pos: 1,
		is_return: 1,
		update_stock: 1,
		items: cartStore.formatItemsForSubmission(lines.value),
		payments,
	}

	try {
		let name
		if (offlineStore.isOffline) {
			await offlineStore.saveInvoiceOffline({
				...invoice,
				grand_total: -refund,
			})
			name = `OFFLINE-${Date.now()}`
			showSuccess(__("Return saved offline. Will sync when online"))
		} else {
			const result = await call("pos_next.api.invoices.submit_invoice", {
				data: JSON.stringify({ invoice, data: {} }),
			})
			name = result?.name
		}

		openCashDrawer().catch((err) =>
			showError(err?.message || __("Failed to open cash register")),
		)
		emit("completed", { name, total: -refund, items: lines.value, payments })
		show.value = false
	} catch (error) {
		showError(
			error?.messages?.[0] || error?.message || __("Failed to complete return"),
		)
	} finally {
		submitting.value = false
	}
}

watch(show, (open) => {
	if (!open) return
	lines.value = []
})
</script>

<style>
@media (min-width: 1024px) {
	.dialog-overlay[data-dialog="return"] .dialog-content {
		max-width: 112rem;
	}
}
</style>
