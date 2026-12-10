<template>
	<Dialog disable-outside-click-to-close v-model="show" :options="{ title: 'payment', size: dynamicDialogSize }">
		<template #body>
			<div class="bg-white dark:bg-gray-900 p-5 select-none">
			<!-- Header (same look as the other Brocki dialogs) -->
			<div class="flex items-center justify-between mb-4">
				<h3 class="text-2xl font-semibold text-gray-900 dark:text-gray-100">
					{{ __('Payment') }}
				</h3>
				<button
					class="-me-2 p-2 rounded-lg text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 touch-manipulation"
					:aria-label="__('Close')"
					@click="show = false"
				>
					<FeatherIcon name="x" class="w-7 h-7" />
				</button>
			</div>
			<!-- Two Column Layout - auto-sized on mobile, constrained on desktop -->
			<div
				:class="[
					'grid grid-cols-1 lg:grid-cols-2 items-stretch lg:gap-6',
					dynamicGap,
					isMobileView ? '' : 'overflow-hidden'
				]"
				:style="isMobileView ? {} : { maxHeight: dialogContentMaxHeight }"
			>
				<!-- Left Column (2/5): Invoice Summary -->
				<div
					:class="[
						'flex flex-col min-h-0',
						isSmallMobile ? 'gap-1' : 'gap-1.5',
						isMobileView ? 'overflow-visible' : 'overflow-hidden'
					]"
					:style="{ maxHeight: isMobileView ? 'none' : dynamicLeftColumnHeight }"
				>

					<!-- Invoice Summary (payments + totals, the cart behind the dialog shows the items) -->
					<div class="bg-white rounded-xl border border-gray-200 overflow-hidden flex flex-col flex-1 min-h-0">
						<!-- Payments List Header -->
						<div class="flex items-center justify-between px-4 py-3 border-b border-gray-200 text-lg font-semibold text-gray-600">
							<span class="text-start">{{ __('Payment Method') }}</span>
							<span class="text-end pe-12">{{ __('Amount') }}</span>
						</div>

						<!-- Payments List (one row per logged payment, scrollable) -->
						<div class="flex-1 overflow-y-auto divide-y divide-gray-100 min-h-0">
							<div
								v-for="(payment, index) in paymentLog"
								:key="payment.id"
								class="flex items-center justify-between gap-2 ps-4 pe-1 h-16 text-xl"
							>
								<span class="flex-1 min-w-0 truncate text-start text-gray-900">{{ __(payment.mode_of_payment) }}</span>
								<span v-if="payment.foreign_amount != null" class="flex flex-col items-end leading-tight tabular-nums">
									<span class="font-semibold text-gray-900">{{ formatCurrencyUtil(payment.foreign_amount, 'EUR') }}</span>
									<span class="text-base text-gray-500">{{ formatCurrency(payment.amount) }}</span>
								</span>
								<span v-else class="font-semibold text-gray-900 text-end tabular-nums">{{ formatCurrency(payment.amount) }}</span>
								<button
									@click="removeLoggedPayment(index)"
									class="w-12 h-12 flex items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 active:bg-gray-200 transition-colors touch-manipulation"
									:title="__('Remove payment')"
								>
									<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
										<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
									</svg>
								</button>
							</div>
						</div>

							<!-- Totals: Total / Paid.
							     Amounts share the right edge of the payment rows above (pe-12 = width of the remove button). -->
							<div class="border-t border-gray-200 divide-y divide-gray-200">
								<!-- Total -->
								<div class="bg-gray-50 ps-4 pe-12 py-4">
									<div class="flex items-baseline justify-between gap-2">
										<span class="text-xl font-semibold text-gray-900">{{ isPartiallyPaid ? __('Remaining') : __('Total') }}</span>
										<span class="text-3xl font-bold text-gray-900 tabular-nums">{{ formatDisplay(displayedTotal) }}</span>
									</div>
									<!-- EUR mode: rate used and the CHF total -->
									<div v-if="isEurMode" class="flex items-baseline justify-between gap-2 text-sm text-gray-500">
										<span>{{ formatRate(eurRate) }}</span>
										<span class="tabular-nums">{{ formatCurrency(displayedTotal) }}</span>
									</div>
								</div>

								<!-- Paid -->
								<div class="flex items-baseline justify-between gap-2 ps-4 pe-12 py-4 bg-white">
									<span class="text-xl font-semibold text-gray-600">{{ __('Paid') }}</span>
									<span class="text-3xl font-bold text-gray-900 tabular-nums">{{ totalPaidDisplay }}</span>
								</div>

								<!-- Write-off Applied -->
								<div v-if="applyWriteOff && canWriteOff" class="flex items-baseline justify-between gap-2 ps-4 pe-12 py-4 bg-gray-50">
									<span class="text-xl font-semibold text-gray-600">{{ __('Write Off') }}</span>
									<span class="text-3xl font-bold text-gray-900 tabular-nums">{{ formatCurrency(writeOffAmount) }}</span>
								</div>
							</div>

						<!-- Write-Off Toggle -->
						<div v-if="canWriteOff" class="border-t border-gray-200 px-4 py-3 bg-white">
							<div class="flex items-center justify-between mb-1.5">
								<span class="text-xs font-medium text-gray-500 uppercase tracking-wider">{{ __('Write Off') }}</span>
								<span class="text-xs text-gray-400">{{ __('Max') }}: {{ formatCurrency(writeOffLimit) }}</span>
							</div>
							<div
								class="relative h-12 rounded-lg overflow-hidden select-none cursor-pointer border"
								:class="applyWriteOff ? 'bg-teal-500 border-teal-500' : 'bg-gray-100 border-gray-200'"
								@click="applyWriteOff = !applyWriteOff"
								style="transition: all 0.25s ease"
							>
								<!-- Center Text -->
								<div class="absolute inset-0 flex items-center justify-center z-10">
									<span
										class="text-base font-semibold tracking-wide"
										:class="applyWriteOff ? 'text-white' : 'text-gray-700'"
									>
										{{ formatCurrency(remainingAmount) }}
									</span>
								</div>

								<!-- Toggle Handle -->
								<div
									class="absolute top-1.5 bottom-1.5 w-11 rounded-md flex items-center justify-center z-20 bg-white border border-gray-200"
									:style="{
										left: applyWriteOff ? 'calc(100% - 3rem)' : '0.375rem',
										transition: 'left 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
										boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
									}"
								>
									<svg v-if="applyWriteOff" class="w-5 h-5 text-teal-500" fill="currentColor" viewBox="0 0 20 20">
										<path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd"/>
									</svg>
									<svg v-else class="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
										<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/>
									</svg>
								</div>
							</div>
						</div>
					</div>
				</div>
				<!-- End Left Column -->

				<!-- Right Column (3/5): Payment Methods + Quick Amounts + Numpad -->
				<div
					ref="rightColumnRef"
					:class="[
						'flex flex-col',
						isCompactMode ? 'lg:gap-2' : 'lg:gap-3'
					]"
					:style="isMobileView ? {} : { minHeight: rightColumnMinHeight }"
				>
					<!-- Payment Methods -->
					<div :class="isSmallMobile ? 'mb-1' : 'mb-1.5 lg:mb-0'">
						<div v-if="loadingPaymentMethods" class="flex items-center gap-2">
							<div :class="['animate-spin rounded-full border-b-2 border-blue-500', isSmallMobile ? 'h-4 w-4' : 'h-5 w-5']"></div>
							<span :class="['text-gray-500', isSmallMobile ? 'text-xs' : 'text-sm']">{{ __('Loading...') }}</span>
						</div>
						<!-- Payment method tiles (same look as the item selector tiles) -->
						<div v-else-if="paymentMethods.length > 0" :class="['grid grid-cols-2 lg:grid-cols-4', isSmallMobile ? 'gap-1.5' : 'gap-2', !isCompactMode && 'lg:gap-3']">
							<button
								v-for="method in paymentMethods"
								:key="method.mode_of_payment"
								@pointerdown="onPaymentMethodDown(method, $event)"
								@pointerup="onPaymentMethodUp(method)"
								@pointerleave="onPaymentMethodCancel"
								@pointercancel="onPaymentMethodCancel"
								:disabled="isEurMethod(method) && !(eurRate > 0)"
								:class="[
									paymentTileClass,
									paymentTileStateClass(lastSelectedMethod?.mode_of_payment === method.mode_of_payment)
								]"
							>
								<span class="text-base sm:text-lg lg:text-xl font-semibold text-center leading-tight line-clamp-2 break-words">{{ __(method.mode_of_payment) }}</span>
								<!-- EUR rate used for this shift -->
								<span v-if="isEurMethod(method)" class="text-xs tabular-nums opacity-80">
									{{ eurRate > 0 ? formatRate(eurRate, 2) : __('No exchange rate') }}
								</span>
							</button>
						</div>
						<div v-else :class="['text-gray-500', isSmallMobile ? 'text-xs' : 'text-sm']">{{ __('No payment methods available') }}</div>
					</div>

					<div v-if="!lastSelectedMethod && remainingAmount > 0" class="hidden lg:block bg-gray-100 rounded-xl text-center p-3">
						<p class="text-lg text-gray-700">{{ __('Select a payment method to start') }}</p>
					</div>

					<!-- Mobile Payment Section - Dynamic & Responsive -->
					<div class="lg:hidden flex flex-col" :class="isSmallMobile ? 'gap-1' : 'gap-1.5'">
						<!-- Mobile Custom Input -->
						<div v-if="lastSelectedMethod && remainingAmount > 0" :class="['space-y-1 flex-shrink-0', isSmallMobile ? 'mb-1' : 'mb-1.5']">
							<div :class="['flex', isSmallMobile ? 'gap-0.5' : 'gap-1']">
								<div class="relative flex-1">
									<span :class="[
										'absolute start-2 top-1/2 -translate-y-1/2',
										isSmallMobile ? 'text-[10px]' : 'text-xs',
										'text-gray-400'
									]">{{ inputCurrencySymbol }}</span>
									<input
										v-model="mobileCustomAmount"
										type="number"
										:inputmode="isEurMode ? 'numeric' : 'decimal'"
										:placeholder="__('Custom')"
										min="0"
										:step="isEurMode ? 5 : getSmallestCurrencyFraction() || 0.01"
										:class="[
											'w-full border rounded focus:outline-none font-semibold',
											isSmallMobile ? 'h-7 ps-5 pe-1.5 text-xs' : 'h-8 ps-6 pe-2 text-sm',
											'bg-white border-gray-200 focus:ring-1 focus:ring-blue-500'
										]"
									/>
								</div>
								<button
									@click="addMobileCustomPayment"
									:disabled="!mobileCustomAmount || mobileCustomAmount <= 0"
									:class="[
										'font-semibold rounded transition-all flex-shrink-0',
										isSmallMobile ? 'h-7 px-2 text-[10px]' : 'h-8 px-3 text-xs',
										!mobileCustomAmount || mobileCustomAmount <= 0
											? 'bg-gray-100 text-gray-400'
											: 'bg-blue-500 text-white active:bg-blue-600'
									]"
								>
									{{ __('Add') }}
								</button>
							</div>
						</div>

						<!-- Mobile: Select payment method prompt -->
						<div v-else-if="!lastSelectedMethod && remainingAmount > 0"
							:class="['bg-blue-50 rounded text-center', isSmallMobile ? 'p-1.5 mb-1' : 'p-2 mb-1.5']">
							<p :class="isSmallMobile ? 'text-[10px]' : 'text-xs'" class="text-blue-600">{{ __('Select a payment method') }}</p>
						</div>

						<!-- Mobile Action Buttons - Always visible at bottom -->
						<div :class="['flex-shrink-0', isSmallMobile ? 'space-y-1' : 'space-y-1.5']">
							<button
								v-if="lastSelectedMethod && remainingAmount > 0"
								@click="addCustomPayment(lastSelectedMethod, remainingInInputCurrency)"
								:disabled="isSubmitting"
								:class="[
									'w-full font-bold rounded-lg flex items-center justify-center',
									isSubmitting
										? 'bg-secondary-disabled text-white cursor-not-allowed'
										: 'bg-secondary text-white active:bg-secondary-active',
									mobileButtonSize.height, mobileButtonSize.text, mobileButtonSize.gap
								]"
							>
								<span>{{ __('Pay') }} {{ remainingInputDisplay }}</span>
							</button>

							<!-- Complete Payment Button -->
							<button
								v-if="(remainingAmount === 0 || (applyWriteOff && canWriteOff)) && totalPaid > 0"
								@click="completePayment"
								:disabled="isSubmitting || !canComplete"
								:class="[
									'w-full font-bold rounded-lg flex items-center justify-center',
									isSubmitting
										? 'bg-danger-disabled text-white cursor-not-allowed'
										: 'bg-danger text-white hover:bg-danger-hover active:bg-danger-active',
									mobileButtonSize.height, 'text-lg'
								]"
							>
								<span>{{ isSubmitting ? __('Processing...') : __('Complete Payment') }}</span>
							</button>
						</div>
					</div>
					<!-- End Mobile Payment Section -->

					<!-- Numeric Keypad (Desktop only, same keypad as the other Brocki dialogs) -->
					<div class="hidden lg:block select-none">
						<!-- Amount Display -->
						<div dir="ltr" class="mb-3 rounded-xl bg-gray-100 dark:bg-gray-800 px-5 py-5 text-end tabular-nums">
							<span class="text-xl font-medium text-gray-500 dark:text-gray-400 me-2">{{ inputCurrencySymbol }}</span>
							<span
								:class="[
									'text-[48px] leading-none font-bold',
									numpadDisplay ? 'text-gray-900 dark:text-gray-100' : 'text-gray-400 dark:text-gray-500',
								]"
							>{{ numpadDisplay || '0.00' }}</span>
						</div>

						<NumericKeypad
							:decimal="!isEurMode"
							:disabled-keys="numpadDisabledKeys"
							clearable
							@press="numpadInput"
							@backspace="numpadBackspace"
							@clear="numpadClear"
						>
							<template #confirm>
								<button
									type="button"
									:disabled="!numpadValue || numpadValue <= 0 || !lastSelectedMethod"
									class="rounded-xl bg-secondary text-white text-xl font-bold flex flex-col items-center justify-center gap-1 hover:bg-secondary-hover active:bg-secondary-active disabled:bg-gray-200 disabled:text-gray-400 dark:disabled:bg-gray-800 dark:disabled:text-gray-600 transition-colors duration-75 touch-manipulation"
									@click="numpadAddPayment"
								>
									<FeatherIcon name="check" class="w-8 h-8" />
									{{ __('Add') }}
								</button>
							</template>
						</NumericKeypad>
					</div>

					<!-- Action Buttons - Below Keypad (Desktop only) -->
					<div class="hidden lg:flex items-center gap-3">
						<button
							@click="completePayment"
							:disabled="!canComplete || isSubmitting"
							class="flex-1 h-20 rounded-xl bg-danger hover:bg-danger-hover active:bg-danger-active disabled:bg-danger-disabled disabled:cursor-not-allowed text-white text-2xl font-bold transition-colors duration-75 touch-manipulation"
						>
							{{ isSubmitting ? __('Processing...') : __('Complete Payment') }}
						</button>
					</div>
				</div>
				<!-- End Right Column -->
			</div>
			<!-- End Two Column Layout -->
			</div>
		</template>
	</Dialog>

</template>

<script setup>
import { usePOSShiftStore } from "@/stores/posShift"
import {
	DEFAULT_CURRENCY,
	formatCurrency as formatCurrencyUtil,
	getCurrencySymbol,
	isCurrencyAmount,
	roundCurrency,
	roundToSmallestFraction,
	getSmallestCurrencyFraction,
} from "@/utils/currency"
import { offlineWorker } from "@/utils/offline/workerClient"
import { logger } from "@/utils/logger"
import { isCashPaymentMethod } from "@/utils/payment"
import { openCashDrawer } from "@/utils/qzTray"
import NumericKeypad from "@/components/common/NumericKeypad.vue"
import { Dialog, FeatherIcon, createResource } from "frappe-ui"
import { computed, ref, watch, nextTick } from "vue"
import { useToast } from "@/composables/useToast"
import { useLongPress } from "@/composables/useLongPress"
import { usePaymentNumpad } from "@/composables/usePaymentNumpad"
import { useResponsivePayment } from "@/composables/useResponsivePayment"
import { useExchangeRate, getPaymentMethodCurrency } from "@/composables/useExchangeRate"

const log = logger.create("PaymentDialog")
const { showWarning, showError } = useToast()

const props = defineProps({
	modelValue: Boolean,
	grandTotal: {
		type: Number,
		default: 0,
	},
	posProfile: String,
	currency: {
		type: String,
		default: DEFAULT_CURRENCY,
	},
	isOffline: {
		type: Boolean,
		default: false,
	},
	isSubmitting: {
		type: Boolean,
		default: false,
	},
	writeOffLimit: {
		type: Number,
		default: 0,
	},
	allowWriteOff: {
		type: Boolean,
		default: false,
	},
})

const emit = defineEmits([
	"update:modelValue",
	"payment-completed",
])

const show = computed({
	get: () => props.modelValue,
	set: (val) => emit("update:modelValue", val),
})

const paymentMethods = ref([])
const loadingPaymentMethods = ref(false)
const lastSelectedMethod = ref(null)
const customAmount = ref("")
const paymentEntries = ref([])
// Every individual payment as entered, for display. paymentEntries stays
// consolidated per mode of payment because that is what gets submitted.
const paymentLog = ref([])
let paymentLogId = 0

// Column refs for height matching
const rightColumnRef = ref(null)
const rightColumnMinHeight = ref("auto")

// Use responsive payment composable for viewport tracking and dynamic sizing
const {
	dynamicDialogSize,
	isMobileView,
	dialogContentMaxHeight,
	dynamicLeftColumnHeight,
	isCompactMode,
	isSmallMobile,
	dynamicGap,
	mobileButtonSize,
} = useResponsivePayment()

// Payment method tiles share the item selector tile look
const paymentTileClass = computed(() => [
	isSmallMobile.value ? "h-14" : "h-16 lg:h-20",
	"flex flex-col items-center justify-center gap-1 p-2 rounded-xl border-2 shadow-sm touch-manipulation transition-colors duration-75 select-none disabled:opacity-50 disabled:cursor-not-allowed",
])

function paymentTileStateClass(isActive) {
	return isActive
		? "bg-primary border-primary text-white"
		: "bg-white border-gray-300 text-gray-800 hover:bg-gray-50 active:bg-gray-100"
}

// Calculate and sync column heights when dialog opens
function syncColumnHeights() {
	nextTick(() => {
		if (rightColumnRef.value) {
			const rightHeight = rightColumnRef.value.offsetHeight
			// Preserve initial height to prevent shrinking when the method prompt is hidden
			rightColumnMinHeight.value = `${rightHeight}px`
		}
	})
}

// Watch for dialog open to sync heights
watch(
	() => props.modelValue,
	(isOpen) => {
		if (isOpen) {
			// Reset min height when dialog opens so we can measure fresh
			rightColumnMinHeight.value = "auto"
			// Small delay to ensure DOM is rendered
			setTimeout(syncColumnHeights, 100)
		}
	},
)

// Handle Enter key from numpad keyboard input
function handleNumpadEnter(value) {
	if (value > 0 && lastSelectedMethod.value) {
		numpadAddPayment()
	} else if (
		remainingAmount.value === 0 &&
		totalPaid.value > 0 &&
		canComplete.value
	) {
		// If fully paid and can complete, trigger complete payment
		completePayment()
	}
}

// Use numpad composable for keypad input handling with keyboard support
const {
	numpadDisplay,
	numpadValue,
	numpadDisabledKeys,
	numpadInput,
	numpadBackspace,
	numpadClear,
	setNumpadValue,
} = usePaymentNumpad({
	isEnabled: computed(() => props.modelValue), // Only enabled when dialog is open
	onEnter: handleNumpadEnter,
	allowDecimal: () => !isEurMode.value,
	currencyAmountsOnly: true,
})

// Mobile custom amount state
const mobileCustomAmount = ref("")

function addMobileCustomPayment() {
	const amount = Number.parseFloat(mobileCustomAmount.value)
	if (amount > 0 && lastSelectedMethod.value) {
		addCustomPayment(lastSelectedMethod.value, amount)
		mobileCustomAmount.value = ""
	}
}

function numpadAddPayment() {
	if (numpadValue.value > 0 && lastSelectedMethod.value) {
		addCustomPayment(lastSelectedMethod.value, numpadValue.value)
		numpadClear()
	}
}

const paymentMethodsResource = createResource({
	url: "pos_next.api.pos_profile.get_payment_methods",
	makeParams() {
		return {
			pos_profile: props.posProfile,
		}
	},
	auto: false,
	onSuccess(data) {
		paymentMethods.value = data?.message || data || []
		// Preselect the first method so the numpad is ready to use
		if (paymentMethods.value.length > 0) {
			const defaultMethod = paymentMethods.value.find((m) => m.default)
			lastSelectedMethod.value = defaultMethod || paymentMethods.value[0]
		}
	},
})

// Load payment methods - from cache if offline, from server if online
async function loadPaymentMethods() {
	// Guard: Don't load if posProfile is not set or already loading
	if (!props.posProfile) {
		log.warn(
			"PaymentDialog: Cannot load payment methods - posProfile is not set",
		)
		return
	}

	// Skip if already loading or already loaded for this profile
	if (loadingPaymentMethods.value) {
		return
	}

	loadingPaymentMethods.value = true

	try {
		if (props.isOffline) {
			// Load from cache when offline using worker
			const cached = await offlineWorker.getCachedPaymentMethods(
				props.posProfile,
			)
			if (cached && cached.length > 0) {
				paymentMethods.value = cached
				if (paymentMethods.value.length > 0) {
					const defaultMethod = paymentMethods.value.find((m) => m.default)
					lastSelectedMethod.value = defaultMethod || paymentMethods.value[0]
				}
			}
		} else {
			// Load from server when online
			await paymentMethodsResource.fetch()
		}
	} catch (error) {
		log.error("Error loading payment methods:", error)
	} finally {
		loadingPaymentMethods.value = false
	}
}

// ===========================================
// Foreign cash (Bar EUR) - see README "Paying in euros (Bar EUR)"
// Everything is stored and submitted in company currency (CHF). EUR only
// changes how amounts are entered and displayed while a EUR method is
// selected. Change is always given (and shown) in CHF.
// ===========================================
// One rate per shift: fetched once when the shift is known, cached in the browser
const shiftStore = usePOSShiftStore()
const { rate: eurRate, ensureShiftRate } = useExchangeRate("EUR")
watch(
	() => shiftStore.currentShift?.name,
	(shiftName) => ensureShiftRate(shiftName, props.currency),
	{ immediate: true },
)

function isEurMethod(method) {
	return !!method && getPaymentMethodCurrency(method.mode_of_payment) === "EUR"
}

// EUR mode: a EUR method is selected and we have a rate to convert with
const isEurMode = computed(() => isEurMethod(lastSelectedMethod.value) && eurRate.value > 0)
const inputCurrency = computed(() => (isEurMode.value ? "EUR" : props.currency))

// Any change of payment method clears the typed amount
watch(
	() => lastSelectedMethod.value?.mode_of_payment,
	() => {
		numpadClear()
		mobileCustomAmount.value = ""
	},
)

const inputCurrencySymbol = computed(() => getCurrencySymbol(inputCurrency.value))

// Format a company-currency amount in the currently selected input currency
function formatDisplay(amount) {
	const value = Number.parseFloat(amount || 0)
	return isEurMode.value
		? formatCurrencyUtil(value / eurRate.value, "EUR")
		: formatCurrency(value)
}

function chfToEur(chf) {
	return roundCurrency(chf / eurRate.value)
}

// Convert entered EUR to CHF. Paying exactly the displayed EUR remaining
// settles the invoice exactly, so no 0.01 CHF leftovers from conversion.
function eurToChf(eur) {
	if (remainingAmount.value > 0 && Math.abs(eur - chfToEur(remainingAmount.value)) < 0.005) {
		return remainingAmount.value
	}
	return roundToSmallestFraction(eur * eurRate.value)
}

const EUR_SMALLEST_NOTE = 5

function isWholeEurNotes(eur) {
	const notes = eur / EUR_SMALLEST_NOTE
	return Math.abs(notes - Math.round(notes)) < 1e-9
}

function roundUpToEurNotes(eur) {
	return Math.ceil(roundCurrency(eur) / EUR_SMALLEST_NOTE) * EUR_SMALLEST_NOTE
}

const remainingInInputCurrency = computed(() =>
	isEurMode.value ? roundUpToEurNotes(chfToEur(remainingAmount.value)) : remainingAmount.value,
)

const remainingInputDisplay = computed(() =>
	isEurMode.value
		? formatCurrencyUtil(remainingInInputCurrency.value, "EUR")
		: formatCurrency(remainingAmount.value),
)

// Display only, calculations always use the full rate
function formatRate(rate, digits = 4) {
	return `1 € = ${Number(rate).toFixed(digits)} ${props.currency}`
}

const totalPaid = computed(() => {
	const sum = paymentEntries.value.reduce(
		(sum, entry) => sum + (entry.amount || 0),
		0,
	)
	return roundCurrency(sum)
})

const totalPaidDisplay = computed(() => {
	if (!isEurMode.value) return formatCurrency(totalPaid.value)
	const eur = paymentEntries.value.reduce(
		(sum, entry) => sum + (entry.foreign_amount ?? chfToEur(entry.amount || 0)),
		0,
	)
	return formatCurrencyUtil(roundCurrency(eur), "EUR")
})

const remainingAmount = computed(() => {
	const remaining = roundCurrency(props.grandTotal) - totalPaid.value
	return remaining > 0 ? roundCurrency(remaining) : 0
})

const isPartiallyPaid = computed(() => totalPaid.value > 0 && remainingAmount.value > 0)

const displayedTotal = computed(() => (isPartiallyPaid.value ? remainingAmount.value : props.grandTotal))

const changeAmount = computed(() => {
	const change = totalPaid.value - roundCurrency(props.grandTotal)
	return change > 0 ? roundCurrency(change) : 0
})

// ===========================================
// Write-Off Logic
// When enabled, allows small remaining amounts to be written off
// ===========================================

// Check if write-off is possible for the current remaining amount
const canWriteOff = computed(() => {
	// Write-off is only possible if:
	// 1. Write-off is allowed (setting enabled and limit > 0)
	// 2. There is a remaining amount to write off
	// 3. Remaining amount is within the write-off limit
	// 4. There is at least one payment entry
	return (
		props.allowWriteOff &&
		props.writeOffLimit > 0 &&
		remainingAmount.value > 0 &&
		remainingAmount.value <= props.writeOffLimit &&
		paymentEntries.value.length > 0
	)
})

// State to track if user wants to write off
const applyWriteOff = ref(false)

// Slide track ref for write-off slider
const slideTrack = ref(null)

// Slide position (0-100%)
const slidePosition = ref(0)
const isDragging = ref(false)

// Watch applyWriteOff to sync with slidePosition
watch(applyWriteOff, (newVal) => {
	if (!isDragging.value) {
		slidePosition.value = newVal ? 100 : 0
	}
})

// Smooth slide to activate write-off
const startSlide = (e) => {
	e.preventDefault()
	const track = slideTrack.value
	if (!track) return

	isDragging.value = true
	const rect = track.getBoundingClientRect()
	const trackWidth = rect.width
	const handleWidth = 48 // w-12 = 3rem = 48px

	const getX = (event) => {
		if (event.touches && event.touches.length > 0) {
			return event.touches[0].clientX - rect.left
		}
		return event.clientX - rect.left
	}

	const startX = getX(e)
	const startPosition = slidePosition.value

	const onMove = (event) => {
		event.preventDefault()
		const currentX = event.touches
			? event.touches[0].clientX - rect.left
			: event.clientX - rect.left
		const deltaX = currentX - startX
		const deltaPercent = (deltaX / (trackWidth - handleWidth)) * 100

		let newPosition = startPosition + deltaPercent
		newPosition = Math.max(0, Math.min(100, newPosition))
		slidePosition.value = newPosition
	}

	const onEnd = () => {
		isDragging.value = false

		// Snap to activated or deactivated based on threshold
		if (slidePosition.value > 40) {
			slidePosition.value = 100
			applyWriteOff.value = true
		} else {
			slidePosition.value = 0
			applyWriteOff.value = false
		}

		document.removeEventListener("mousemove", onMove)
		document.removeEventListener("mouseup", onEnd)
		document.removeEventListener("touchmove", onMove)
		document.removeEventListener("touchend", onEnd)
	}

	document.addEventListener("mousemove", onMove)
	document.addEventListener("mouseup", onEnd)
	document.addEventListener("touchmove", onMove, { passive: false })
	document.addEventListener("touchend", onEnd)
}

// The amount to be written off (0 if not applying write-off)
const writeOffAmount = computed(() => {
	if (canWriteOff.value && applyWriteOff.value) {
		return remainingAmount.value
	}
	return 0
})

// Effective remaining amount after write-off
const effectiveRemainingAmount = computed(() => {
	if (applyWriteOff.value && canWriteOff.value) {
		return 0
	}
	return remainingAmount.value
})

const canComplete = computed(() => {
	// If write-off is applied and covers the remaining amount, can complete
	if (applyWriteOff.value && canWriteOff.value) {
		return paymentEntries.value.length > 0
	}

	// Otherwise require full payment
	return remainingAmount.value === 0 && paymentEntries.value.length > 0
})

watch(
	() => props.posProfile,
	(newProfile) => {
		if (newProfile) loadPaymentMethods()
	},
	{ immediate: true },
)

function prefillKeypad() {
	const amount = remainingInInputCurrency.value
	if (lastSelectedMethod.value?.prefill_checkout_amount && amount > 0) {
		setNumpadValue(amount)
		return true
	}
	return false
}

watch(lastSelectedMethod, () => {
	if (show.value && !prefillKeypad()) numpadClear()
})

watch(remainingInInputCurrency, () => {
	if (show.value) prefillKeypad()
})

watch(show, (newVal) => {
	if (newVal) {
		// Reset state when dialog opens
		paymentEntries.value = []
		paymentLog.value = []
		customAmount.value = ""
		numpadClear()
		mobileCustomAmount.value = ""
		lastSelectedMethod.value = null
		applyWriteOff.value = false // Reset write-off state
		// Retry the shift's EUR rate if it couldn't be fetched yet (no-op once cached)
		if (!props.isOffline) ensureShiftRate(shiftStore.currentShift?.name, props.currency)

		// Debug logging
		log.debug("[PaymentDialog] Dialog opened with props:", {
			allowWriteOff: props.allowWriteOff,
			writeOffLimit: props.writeOffLimit,
			posProfile: props.posProfile,
		})

		// Set default payment method if already loaded
		if (paymentMethods.value.length > 0 && !lastSelectedMethod.value) {
			const defaultMethod = paymentMethods.value.find((m) => m.default)
			lastSelectedMethod.value = defaultMethod || paymentMethods.value[0]
		}
		prefillKeypad()
	}
})

// ===========================================
// Payment Method Press Handler (Long Press Support)
// Uses composable for clean, reusable press handling
// ===========================================

// Select payment method (tap action)
function selectPaymentMethod(method) {
	lastSelectedMethod.value = method
	log.debug("[PaymentDialog] Selected payment method:", method.mode_of_payment)
}

// Consolidate payment entries: if a row with the same mode already exists,
// add to it instead of creating a duplicate row.
// amt is always company currency (CHF). foreignAmount is the EUR actually
// handed over, kept for display only (the invoice is booked in CHF).
function _upsertPaymentEntry(method, amt, foreignAmount = null) {
	const existing = paymentEntries.value.find(
		(e) => e.mode_of_payment === method.mode_of_payment,
	)
	if (existing) {
		existing.amount = roundCurrency((existing.amount || 0) + amt)
		if (foreignAmount != null) {
			existing.foreign_amount = roundCurrency((existing.foreign_amount || 0) + foreignAmount)
		}
	} else {
		paymentEntries.value.push({
			mode_of_payment: method.mode_of_payment,
			amount: roundCurrency(amt),
			type: method.type || __("Cash"),
			...(foreignAmount != null && {
				foreign_currency: "EUR",
				foreign_amount: roundCurrency(foreignAmount),
				exchange_rate: eurRate.value,
			}),
		})
	}
	_logPayment(method.mode_of_payment, amt, foreignAmount)
}

// Open the cash drawer on "Complete Payment" with a cash payment
function handleOpenCashDrawer() {
	openCashDrawer().catch((err) =>
		showError(err?.message || __("Failed to open cash register")),
	)
}

function _logPayment(modeOfPayment, amt, foreignAmount = null) {
	paymentLog.value.push({
		id: ++paymentLogId,
		mode_of_payment: modeOfPayment,
		amount: roundCurrency(amt),
		foreign_amount: foreignAmount != null ? roundCurrency(foreignAmount) : null,
	})
}

// Remove a single logged payment and subtract it from its consolidated entry
function removeLoggedPayment(index) {
	const [payment] = paymentLog.value.splice(index, 1)
	if (!payment) return
	const entryIndex = paymentEntries.value.findIndex(
		(e) => e.mode_of_payment === payment.mode_of_payment,
	)
	if (entryIndex === -1) return
	const entry = paymentEntries.value[entryIndex]
	entry.amount = roundCurrency((entry.amount || 0) - payment.amount)
	if (payment.foreign_amount != null) {
		entry.foreign_amount = roundCurrency((entry.foreign_amount || 0) - payment.foreign_amount)
	}
	if (entry.amount <= 0) {
		paymentEntries.value.splice(entryIndex, 1)
	}
}

// Quick add payment (long press action)
function quickAddPayment(method) {
	if (remainingAmount.value <= 0) return

	lastSelectedMethod.value = method

	let amt = remainingAmount.value

	if (isEurMethod(method)) {
		if (!(eurRate.value > 0)) {
			showWarning(__("No EUR exchange rate available"))
			return
		}
		// Notes only: round the euros up, the overpayment comes back as CHF change
		const eur = roundUpToEurNotes(chfToEur(amt))
		_upsertPaymentEntry(method, eurToChf(eur), eur)
	} else {
		_upsertPaymentEntry(method, roundCurrency(amt))
	}
	log.debug("[PaymentDialog] Long press payment added:", method.mode_of_payment)
}

// Initialize long press composable with callbacks
const {
	onPointerDown: handlePointerDown,
	onPointerUp: handlePointerUp,
	onPointerCancel: handlePointerCancel,
} = useLongPress({
	duration: 500,
	onTap: selectPaymentMethod,
	onLongPress: quickAddPayment,
})

// Wrapper handlers to pass method to composable
function onPaymentMethodDown(method, event) {
	handlePointerDown(event, method)
}

function onPaymentMethodUp(method) {
	handlePointerUp(method)
}

function onPaymentMethodCancel() {
	handlePointerCancel()
}

// Add custom amount for a method. `amount` is in the method's currency
// (EUR for Bar EUR, otherwise company currency).
function addCustomPayment(method, amount) {
	log.debug("[PaymentDialog] Add custom payment:", {
		method: method.mode_of_payment,
		amount: amount,
		currentEntries: paymentEntries.value.length,
	})

	let amt = Number.parseFloat(amount)
	if (!amt || amt <= 0) return

	// EUR cash: convert the entered euros to CHF, keep the euros for display
	let foreignAmount = null
	if (isEurMethod(method)) {
		if (!(eurRate.value > 0)) {
			showWarning(__("No EUR exchange rate available"))
			return
		}
		if (!isWholeEurNotes(amt)) {
			showWarning(__("Euros are accepted in notes only"))
			return
		}
		foreignAmount = amt
		amt = eurToChf(amt)
	} else if (!isCurrencyAmount(amt) && roundCurrency(amt) !== roundCurrency(remainingAmount.value)) {
		showWarning(__("Franc amounts must be in steps of {0}", [getSmallestCurrencyFraction().toFixed(2)]))
		return
	}

	_upsertPaymentEntry(method, amt, foreignAmount)

	log.debug("[PaymentDialog] Payment added, new entries:", paymentEntries.value)
	customAmount.value = ""
}

function completePayment() {
	log.debug("[PaymentDialog] Complete payment called:", {
		canComplete: canComplete.value,
		totalPaid: totalPaid.value,
		grandTotal: props.grandTotal,
		paymentEntries: paymentEntries.value,
		writeOff: {
			canWriteOff: canWriteOff.value,
			applyWriteOff: applyWriteOff.value,
			writeOffAmount: writeOffAmount.value,
		},
	})

	if (!canComplete.value) {
		log.warn("[PaymentDialog] Cannot complete - validation failed")
		return
	}

	const paymentData = {
		payments: paymentEntries.value,
		change_amount: changeAmount.value,
		paid_amount: totalPaid.value,
		// Write-off data
		write_off_amount: writeOffAmount.value,
		is_write_off: writeOffAmount.value > 0,
	}

	log.debug("[PaymentDialog] Emitting payment-completed:", paymentData)

	const hasCashPayment = paymentEntries.value.some((entry) =>
		isCashPaymentMethod(
			paymentMethods.value.find((m) => m.mode_of_payment === entry.mode_of_payment),
		),
	)
	if (hasCashPayment) {
		handleOpenCashDrawer()
	}

	emit("payment-completed", paymentData)

	show.value = false
}

function formatCurrency(amount) {
	return formatCurrencyUtil(Number.parseFloat(amount || 0), props.currency)
}

</script>

<style>
@media (min-width: 1024px) {
	.dialog-overlay[data-dialog="payment"] .dialog-content {
		max-width: 96rem;
	}
}
</style>
