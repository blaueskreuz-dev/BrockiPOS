<template>
	<Dialog disable-outside-click-to-close v-model="show" :options="{ size: '5xl' }">
		<template #body>
			<div class="h-[70vh] flex flex-col bg-white dark:bg-gray-900 p-5 select-none">
				<div class="flex items-start justify-between mb-4">
					<h3 class="text-2xl font-semibold text-gray-900 dark:text-gray-100">
						{{ __("Cancel Invoice") }}
					</h3>
					<button
						class="-me-2 -mt-1 p-2 rounded-lg text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 touch-manipulation"
						:aria-label="__('Close')"
						@click="show = false"
					>
						<FeatherIcon name="x" class="w-7 h-7" />
					</button>
				</div>

				<div class="flex-1 min-h-0 flex gap-5">
					<div class="flex-1 min-w-0 flex flex-col rounded-xl bg-gray-100 dark:bg-gray-800 p-2">
						<div
							v-if="isOffline"
							class="flex-1 flex items-center justify-center text-center px-6 text-lg text-gray-600 dark:text-gray-400"
						>
							{{ __("Invoices can only be cancelled while online") }}
						</div>
						<div
							v-else-if="loading && matches.length === 0"
							class="flex-1 flex items-center justify-center"
						>
							<div class="animate-spin rounded-full h-10 w-10 border-b-2 border-primary"></div>
						</div>
						<div
							v-else-if="matches.length === 0"
							class="flex-1 flex items-center justify-center text-center px-6 text-lg text-gray-600 dark:text-gray-400"
						>
							{{
								number
									? __("No invoice with this number in the current shift")
									: __("Enter the invoice number from the receipt")
							}}
						</div>
						<div v-else class="flex-1 min-h-0 overflow-y-auto flex flex-col gap-2">
							<div
								v-for="invoice in matches"
								:key="invoice.name"
								class="flex items-center gap-4 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 shadow-sm px-4 py-3"
							>
								<div class="flex-1 min-w-0">
									<div class="text-lg font-semibold text-gray-900 dark:text-gray-100 truncate">
										{{ invoice.name }}
										<span v-if="invoice.is_return" class="ms-2 text-base font-medium text-gray-500">
											{{ __("Return") }}
										</span>
									</div>
									<div class="text-base text-gray-600 dark:text-gray-400 tabular-nums">
										{{ formatPostingDateTime(invoice.posting_date, invoice.posting_time) }}
									</div>
								</div>
								<span class="text-2xl font-bold text-gray-900 dark:text-gray-100 tabular-nums">
									{{ formatCurrency(invoice.grand_total) }}
								</span>
								<span v-if="invoice.docstatus !== 1" class="w-40 text-center text-lg font-semibold text-gray-500">
									{{ __(invoice.status) }}
								</span>
								<button
									v-else
									type="button"
									class="w-40 h-14 px-5 rounded-xl bg-primary hover:bg-primary-hover active:bg-primary-active text-white text-lg font-semibold shadow-sm transition-colors duration-75 touch-manipulation"
									@click="invoiceToCancel = invoice"
								>
									{{ __("Cancel Invoice") }}
								</button>
							</div>
						</div>
					</div>

					<div class="w-96 shrink-0 flex flex-col gap-3">
						<!-- inputmode="none": keypad instead of the OS keyboard; scanners and hardware keyboards still work -->
						<input
							v-model="number"
							type="text"
							inputmode="none"
							:disabled="isOffline"
							:placeholder="__('Invoice Number')"
							class="w-full h-16 px-4 rounded-xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-2xl font-semibold tabular-nums text-gray-900 dark:text-gray-100 placeholder:text-lg placeholder:font-normal placeholder:text-gray-400 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
						/>
						<NumericKeypad
							:decimal="false"
							clearable
							@press="number += $event"
							@backspace="number = number.slice(0, -1)"
							@clear="number = ''"
						/>
					</div>
				</div>
			</div>
		</template>
	</Dialog>

	<!-- Cancelling can't be undone, so it needs a confirmation -->
	<Dialog
		disable-outside-click-to-close
		:model-value="Boolean(invoiceToCancel)"
		:options="{ size: 'md' }"
		@update:model-value="(open) => !open && !cancelling && (invoiceToCancel = null)"
	>
		<template #body>
			<div v-if="invoiceToCancel" class="bg-white dark:bg-gray-900 p-5 select-none text-start">
				<h3 class="mb-4 text-2xl font-bold text-gray-900 dark:text-gray-100">
					{{ __("Cancel Invoice?") }}
				</h3>
				<p class="mb-6 text-lg text-gray-700 dark:text-gray-300">
					{{
						__("Invoice {0} over {1} will be cancelled and no longer counted in the shift", [
							invoiceToCancel.name,
							formatCurrency(invoiceToCancel.grand_total),
						])
					}}
				</p>
				<div class="grid grid-cols-2 gap-3">
					<button
						type="button"
						:disabled="cancelling"
						class="h-20 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-gray-100 text-xl font-semibold hover:bg-gray-200 active:bg-gray-300 dark:hover:bg-gray-700 dark:active:bg-gray-600 disabled:opacity-60 transition-colors duration-75 touch-manipulation"
						@click="invoiceToCancel = null"
					>
						{{ __("Back") }}
					</button>
					<button
						type="button"
						:disabled="cancelling"
						class="h-20 rounded-xl bg-primary hover:bg-primary-hover active:bg-primary-active disabled:opacity-60 text-white text-xl font-bold shadow-lg transition-colors duration-75 touch-manipulation"
						@click="confirmCancel"
					>
						{{ cancelling ? __("Cancelling...") : __("Cancel Invoice") }}
					</button>
				</div>
			</div>
		</template>
	</Dialog>
</template>

<script setup>
import NumericKeypad from "@/components/common/NumericKeypad.vue"
import { useToast } from "@/composables/useToast"
import { DEFAULT_CURRENCY, formatCurrency as formatCurrencyUtil } from "@/utils/currency"
import { formatPostingDateTime } from "@/utils/dateTime"
import { searchInvoices } from "@/utils/invoiceSearch"
import { Dialog, FeatherIcon, call } from "frappe-ui"
import { computed, onBeforeUnmount, ref, watch } from "vue"

const SEARCH_DEBOUNCE_MS = 300

const props = defineProps({
	modelValue: Boolean,
	posOpeningShift: String,
	isOffline: Boolean,
	currency: {
		type: String,
		default: DEFAULT_CURRENCY,
	},
})

const emit = defineEmits(["update:modelValue", "cancelled"])

const { showSuccess, showError } = useToast()

const show = computed({
	get: () => props.modelValue,
	set: (value) => emit("update:modelValue", value),
})

const number = ref("")
const matches = ref([])
const loading = ref(false)
const invoiceToCancel = ref(null)
const cancelling = ref(false)

// Ignore responses of searches that were overtaken by a newer one
let requestSeq = 0
let searchTimeout = null

function formatCurrency(amount) {
	return formatCurrencyUtil(Number.parseFloat(amount || 0), props.currency)
}

function serverMessage(error, fallback) {
	return error?.messages?.[0] || error?.message || fallback
}

async function search() {
	clearTimeout(searchTimeout)
	const seq = ++requestSeq
	const term = number.value.trim()

	if (!term || props.isOffline) {
		matches.value = []
		loading.value = false
		return
	}

	loading.value = true
	try {
		const rows = await searchInvoices({ term, posOpeningShift: props.posOpeningShift })
		if (seq !== requestSeq) return
		matches.value = rows
	} catch (error) {
		if (seq !== requestSeq) return
		matches.value = []
		showError(serverMessage(error, __("Failed to load invoices")))
	} finally {
		if (seq === requestSeq) loading.value = false
	}
}

async function confirmCancel() {
	const invoice = invoiceToCancel.value
	if (!invoice || cancelling.value) return

	cancelling.value = true
	try {
		await call("pos_next.api.invoices.cancel_invoice", {
			invoice_name: invoice.name,
		})
		showSuccess(__("Invoice {0} cancelled", [invoice.name]))
		emit("cancelled", invoice)
		invoiceToCancel.value = null
		show.value = false
	} catch (error) {
		showError(serverMessage(error, __("Failed to cancel invoice")))
	} finally {
		cancelling.value = false
	}
}

watch(number, () => {
	clearTimeout(searchTimeout)
	searchTimeout = setTimeout(search, SEARCH_DEBOUNCE_MS)
})

watch(show, (open) => {
	if (!open) return
	clearTimeout(searchTimeout)
	number.value = ""
	matches.value = []
	invoiceToCancel.value = null
})

onBeforeUnmount(() => clearTimeout(searchTimeout))
</script>
