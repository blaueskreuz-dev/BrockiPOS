<template>
	<aside class="flex flex-col gap-2 p-2 bg-white border-s border-gray-200 overflow-y-auto">
		<div class="flex-1 min-h-0 mb-4 grid grid-cols-2 grid-rows-[1fr_1rem_1fr_1fr_1rem_1fr_1fr] gap-2">
			<button
				type="button"
				:class="secondaryButtonClass"
				@click="lockSession()"
			>
				<span class="text-sm sm:text-base font-semibold text-center leading-tight">
					{{ __("Lock") }}
				</span>
			</button>
			<button
				type="button"
				:class="secondaryButtonClass"
				@click="emit('show-more-actions')"
			>
				<span class="text-sm sm:text-base font-semibold text-center leading-tight">
					{{ __("More actions") }}
				</span>
			</button>

			<div class="col-span-2" aria-hidden="true"></div>

			<button
				v-if="!cartDiscountApplied"
				type="button"
				:disabled="cartEmpty"
				:class="buttonClass"
				@click="emit('show-discount')"
			>
				<span class="text-sm sm:text-base font-semibold text-center leading-tight">
					{{ __("Discount", null, "cart") }}
				</span>
			</button>
			<button
				v-else
				type="button"
				:class="dangerButtonClass"
				@click="emit('remove-discount')"
			>
				<span class="text-sm sm:text-base font-semibold text-center leading-tight">
					{{ __("Remove Discount") }}
				</span>
			</button>
			<button
				type="button"
				:class="buttonClass"
				@click="emit('show-return')"
			>
				<span class="text-sm sm:text-base font-semibold text-center leading-tight">
					{{ __("Return", null, "cart") }}
				</span>
			</button>
			<button
				type="button"
				:disabled="cartEmpty"
				:class="buttonClass"
				@click="emit('save-draft')"
			>
				<span class="text-sm sm:text-base font-semibold text-center leading-tight">
					{{ __("Hold", null, "cart") }}
				</span>
			</button>
			<button
				type="button"
				:class="buttonClass"
				@click="emit('show-drafts')"
			>
				<span class="text-sm sm:text-base font-semibold text-center leading-tight">
					{{ __("Drafts", null, "cart") }}
				</span>
			</button>

			<div class="col-span-2" aria-hidden="true"></div>

			<button
				type="button"
				:class="buttonClass"
				@click="emit('show-cancel-invoice')"
			>
				<span class="text-sm sm:text-base font-semibold text-center leading-tight">
					{{ __("Cancel Invoice") }}
				</span>
			</button>
			<button
				type="button"
				:class="buttonClass"
				@click="emit('show-history')"
			>
				<span class="text-sm sm:text-base font-semibold text-center leading-tight">
					{{ __("Invoice History") }}
				</span>
			</button>
			<button
				v-if="allowReprint"
				type="button"
				:class="['col-span-2', buttonClass]"
				@click="emit('reprint-last')"
			>
				<span class="text-sm sm:text-base font-semibold text-center leading-tight">
					{{ __("Reprint Invoice") }}
				</span>
			</button>
		</div>
		<div class="mt-auto shrink-0">
			<!-- Totals Summary -->
			<div class="h-[calc(6*1.15em+5*0.25rem)] flex flex-col justify-end gap-1 px-2.5 mb-2 text-xl text-gray-900">
				<template v-if="!cartEmpty">
					<div class="flex items-center justify-between">
						<span>{{ __("Total Quantity") }}</span>
						<span class="text-end">{{ formatQuantity(totalQuantity) }}</span>
					</div>
					<div class="flex items-center justify-between">
						<span>{{ __("Subtotal") }}</span>
						<span class="text-end">{{ formatCurrency(displaySubtotal) }}</span>
					</div>
					<div v-if="discountAmount > 0" class="flex items-center justify-between text-red-600">
						<span>{{ __("Discount") }}</span>
						<span class="text-end">{{ formatCurrency(discountAmount) }}</span>
					</div>
					<div class="flex items-center justify-between">
						<span>{{ __("Tax") }}</span>
						<span class="text-end">{{ formatCurrency(taxAmount) }}</span>
					</div>
					<div v-if="roundingAdjustment !== 0" class="flex items-center justify-between">
						<span>{{ __("Rounding Adjustment") }}</span>
						<span class="text-end">{{ formatCurrency(roundingAdjustment) }}</span>
					</div>
				</template>
				<div class="flex items-center justify-between font-bold">
					<span>{{ __("Grand Total") }}</span>
					<span class="text-end">{{ formatCurrency(displayGrandTotal) }}</span>
				</div>
			</div>

			<button
				type="button"
				:disabled="cartEmpty"
				class="w-full h-24 flex items-center justify-center p-2 rounded-xl bg-danger hover:bg-danger-hover active:bg-danger-active disabled:bg-danger-disabled disabled:shadow-none disabled:cursor-not-allowed shadow-lg text-white touch-manipulation transition-colors duration-75 select-none"
				:aria-label="__('Proceed to payment')"
				@click="emit('checkout')"
			>
				<span class="text-lg sm:text-xl font-bold">{{ __("Checkout") }}</span>
			</button>
		</div>
	</aside>
</template>

<script setup>
	import { computed } from "vue"
	import { useFormatters } from "@/composables/useFormatters"
	import { useSessionLock } from "@/composables/useSessionLock"
	import { computeDisplayTotals } from "@/utils/cartTotals"
	import { DEFAULT_CURRENCY, formatCurrency as formatCurrencyUtil } from "@/utils/currency"

	const { lock: lockSession } = useSessionLock()

	const props = defineProps({
		cartEmpty: Boolean,
		cartDiscountApplied: Boolean,
		allowReprint: Boolean,
		items: { type: Array, default: () => [] },
		subtotal: { type: Number, default: 0 },
		taxAmount: { type: Number, default: 0 },
		discountAmount: { type: Number, default: 0 },
		roundingAdjustment: { type: Number, default: 0 },
		currency: { type: String, default: DEFAULT_CURRENCY }
	})

	const buttonClass =
		"flex items-center justify-center p-2 rounded-xl bg-primary hover:bg-primary-hover active:bg-primary-active disabled:bg-primary-disabled disabled:shadow-none disabled:cursor-not-allowed shadow-md text-white touch-manipulation transition-colors duration-75 select-none"

	const secondaryButtonClass =
		"flex items-center justify-center p-2 rounded-xl bg-gray-500 hover:brightness-90 active:brightness-75 shadow-md text-white touch-manipulation transition-[filter] duration-75 select-none"

	const dangerButtonClass =
		"flex items-center justify-center p-2 rounded-xl bg-danger hover:bg-danger-hover active:bg-danger-active disabled:bg-danger-disabled disabled:shadow-none disabled:cursor-not-allowed shadow-md text-white touch-manipulation transition-colors duration-75 select-none"

	const { formatQuantity } = useFormatters()

	function formatCurrency(amount) {
		return formatCurrencyUtil(Number.parseFloat(amount || 0), props.currency)
	}

	const totals = computed(() => computeDisplayTotals(props))
	const totalQuantity = computed(() => totals.value.totalQuantity)
	const displaySubtotal = computed(() => totals.value.displaySubtotal)
	const displayGrandTotal = computed(() => totals.value.displayGrandTotal)

	const emit = defineEmits(["save-draft", "show-drafts", "show-discount", "remove-discount", "show-return", "show-history", "reprint-last", "show-cancel-invoice", "show-more-actions", "checkout"])
</script>
