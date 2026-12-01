<template>
	<!-- Slightly smaller than the invoice history dialog so it reads as being in front of it;
	     size "full" isn't a frappe-ui size, the width cap lives in the <style> below -->
	<Dialog disable-outside-click-to-close v-model="show" :options="{ title: 'invoice-detail', size: 'full' }">
		<template #body>
				<div class="h-[78vh] bg-white dark:bg-gray-900 flex flex-col p-5 gap-5 text-start select-none">
					<!-- Header -->
					<div class="flex items-center justify-between shrink-0">
						<h3 class="text-2xl font-semibold text-gray-900 dark:text-gray-100">{{ __('Invoice Details') }}</h3>
						<button
							class="-me-2 p-2 rounded-lg text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 touch-manipulation"
							:aria-label="__('Close')"
							@click="show = false"
						>
							<FeatherIcon name="x" class="w-7 h-7" />
						</button>
					</div>

					<div v-if="loading" class="flex-1 flex flex-col items-center justify-center">
						<div class="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
						<p class="mt-3 text-lg text-gray-500">{{ __('Loading invoice details...') }}</p>
					</div>

					<template v-else-if="invoiceData">
						<!-- General data -->
						<div class="grid grid-cols-1 sm:grid-cols-3 gap-4 shrink-0">
							<div class="rounded-xl border border-gray-200 px-5 py-4">
								<div class="text-base font-semibold text-gray-600">{{ __('Invoice') }}</div>
								<div class="text-3xl font-bold text-gray-900 truncate">{{ invoiceData.name }}</div>
							</div>
							<div class="rounded-xl border border-gray-200 px-5 py-4">
								<div class="text-base font-semibold text-gray-600">{{ __('Date') }}</div>
								<div class="text-3xl font-bold text-gray-900">
									{{ postingDateTime }}
								</div>
							</div>
							<div class="rounded-xl border border-gray-200 px-5 py-4">
								<div class="text-base font-semibold text-gray-600">{{ __('Total') }}</div>
								<div class="text-3xl font-bold text-gray-900 tabular-nums">{{ formatCurrency(grandTotal) }}</div>
							</div>
						</div>

						<!-- Body: items + payments stacked on the left (scrolling), totals bottom right -->
						<div class="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_28rem] gap-5 overflow-y-auto lg:overflow-hidden">
							<div class="flex flex-col gap-10 min-h-0 lg:overflow-y-auto">
							<!-- Items (same look as the cart) -->
							<div class="flex flex-col gap-1.5">
								<div :class="[itemGridCols, 'sticky top-0 z-[1] bg-gray-50 border border-transparent rounded-lg px-4 py-2 text-base font-semibold text-gray-600']">
									<span>{{ __('Item') }}</span>
									<span class="text-end">{{ __('Qty') }}</span>
									<span class="text-end">{{ __('Rate') }}</span>
									<span class="text-end">{{ __('Discount') }}</span>
									<span class="text-end">{{ __('Total') }}</span>
								</div>
								<div
									v-for="(item, idx) in invoiceData.items"
									:key="idx"
									:class="[itemGridCols, 'rounded-lg border border-gray-200 bg-white px-4 h-14 shrink-0 text-lg']"
								>
									<span class="min-w-0 truncate font-bold text-gray-900">{{ item.item_name }}</span>
									<span class="text-end tabular-nums text-gray-900">{{ item.quantity }}</span>
									<span class="text-end tabular-nums text-gray-900">{{ formatCurrency(item.discount_percentage && item.price_list_rate ? item.price_list_rate : item.rate) }}</span>
									<span :class="['text-end tabular-nums', item.discount_percentage ? 'text-red-600' : 'text-gray-600']">
										{{ item.discount_percentage ? `${item.discount_percentage}%` : '-' }}
									</span>
									<span class="text-end tabular-nums font-semibold text-gray-900">{{ formatCurrency(item.amount) }}</span>
								</div>
							</div>

								<!-- Payments (same look as the payment dialog) -->
								<div class="bg-white rounded-xl border border-gray-200 overflow-hidden shrink-0">
									<div class="flex items-center justify-between px-4 py-2 border-b border-gray-200 text-base font-semibold text-gray-600">
										<span>{{ __('Payment Method') }}</span>
										<span class="text-end">{{ __('Amount') }}</span>
									</div>
									<div class="divide-y divide-gray-100">
										<div
											v-for="(payment, idx) in invoiceData.payments"
											:key="idx"
											class="flex items-center justify-between gap-2 px-4 h-14 text-lg"
										>
											<span class="flex-1 min-w-0 truncate text-gray-900">{{ __(payment.mode_of_payment) }}</span>
											<span class="font-semibold text-gray-900 text-end tabular-nums">{{ formatCurrency(payment.amount) }}</span>
										</div>
										<div v-if="!invoiceData.payments?.length" class="px-4 h-14 flex items-center text-lg text-gray-500">-</div>
									</div>
								</div>
							</div>

							<!-- Right column: totals (same look as the action panel), pinned to the bottom -->
							<div class="flex flex-col min-h-0">
								<div class="mt-auto flex flex-col gap-1 px-2.5 text-xl text-gray-900 shrink-0">
									<div class="flex items-center justify-between">
										<span>{{ __('Total Quantity') }}</span>
										<span class="text-end tabular-nums">{{ invoiceData.total_qty }}</span>
									</div>
									<div class="flex items-center justify-between">
										<span>{{ __('Subtotal') }}</span>
										<span class="text-end tabular-nums">{{ formatCurrency(invoiceData.total) }}</span>
									</div>
									<div v-if="invoiceData.discount_amount" class="flex items-center justify-between text-red-600">
										<span>{{ __('Discount') }}</span>
										<span class="text-end tabular-nums">{{ formatCurrency(invoiceData.discount_amount) }}</span>
									</div>
									<div class="flex items-center justify-between">
										<span>{{ __('Tax') }}</span>
										<span class="text-end tabular-nums">{{ formatCurrency(customerVat) }}</span>
									</div>
									<div v-if="roundingAdjustment" class="flex items-center justify-between">
										<span>{{ __('Rounding Adjustment') }}</span>
										<span class="text-end tabular-nums">{{ formatCurrency(roundingAdjustment) }}</span>
									</div>
									<div class="flex items-center justify-between font-bold text-2xl">
										<span>{{ __('Grand Total') }}</span>
										<span class="text-end tabular-nums">{{ formatCurrency(grandTotal) }}</span>
									</div>
								</div>
							</div>
						</div>
					</template>

					<div v-else class="flex-1 flex items-center justify-center">
						<p class="text-lg text-gray-500">{{ __('Failed to load invoice details') }}</p>
					</div>
				</div>
		</template>
	</Dialog>
</template>

<script setup>
import { DEFAULT_CURRENCY, formatCurrency as formatCurrencyUtil } from "@/utils/currency"
import { logger } from "@/utils/logger"
import { customerVatRows } from "@/utils/vat"
import { Dialog, FeatherIcon, call } from "frappe-ui"
import { computed, ref, watch } from "vue"

const log = logger.create('InvoiceDetailDialog')

const props = defineProps({
	modelValue: Boolean,
	invoiceName: String,
	posProfile: String,
	currency: {
		type: String,
		default: DEFAULT_CURRENCY,
	},
})

const emit = defineEmits(["update:modelValue"])

// Item / Qty / Rate / Discount / Total
const itemGridCols = "grid grid-cols-[minmax(0,1fr)_6rem_10rem_8rem_10rem] items-center gap-4"

function formatCurrency(amount) {
	return formatCurrencyUtil(Number.parseFloat(amount || 0), props.currency)
}

const show = ref(props.modelValue)
const loading = ref(false)
const invoiceData = ref(null)

const roundingAdjustment = computed(() =>
	invoiceData.value?.disable_rounded_total ? 0 : invoiceData.value?.rounding_adjustment || 0,
)

// European format, always with the full date: "30.11.2026 11:10"
const postingDateTime = computed(() => {
	const inv = invoiceData.value
	if (!inv) return ""
	const [year, month, day] = String(inv.posting_date || "").split("-")
	const [h = "0", m = "0"] = String(inv.posting_time || "").split(":")
	return `${day}.${month}.${year} ${h.padStart(2, "0")}:${m.padStart(2, "0")}`
})

const grandTotal = computed(() => {
	const inv = invoiceData.value
	if (!inv) return 0
	return !inv.disable_rounded_total && inv.rounded_total ? inv.rounded_total : inv.grand_total
})

const customerVat = computed(() =>
	customerVatRows(invoiceData.value).reduce((sum, row) => sum + row.tax, 0),
)

watch(
	() => props.modelValue,
	(val) => {
		show.value = val
		if (val && props.invoiceName) {
			loadInvoiceDetails()
		}
	},
)

watch(show, (val) => {
	emit("update:modelValue", val)
	if (!val) invoiceData.value = null
})

async function loadInvoiceDetails() {
	if (!props.invoiceName) return

	loading.value = true
	try {
		const result = await call("pos_next.api.invoices.get_invoice", {
			invoice_name: props.invoiceName,
		})

		// Map server 'qty' to 'quantity' for internal consistency
		if (result && result.items) {
			result.items = result.items.map((item) => ({
				...item,
				quantity: item.qty,
			}))
		}
		invoiceData.value = result
	} catch (error) {
		log.error("Error loading invoice details:", error)
		invoiceData.value = null
	} finally {
		loading.value = false
	}
}
</script>

<style>
.dialog-overlay[data-dialog="invoice-detail"] .dialog-content {
	max-width: 84rem;
}
</style>
