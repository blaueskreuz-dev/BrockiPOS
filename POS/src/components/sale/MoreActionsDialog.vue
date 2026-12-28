<template>
	<Dialog :model-value="modelValue" :options="{ size: '3xl' }" @update:model-value="emit('update:modelValue', $event)">
		<template #body>
			<div class="min-h-[50vh] bg-white dark:bg-gray-900 p-5 select-none text-start">
				<!-- Header -->
				<div class="flex items-start justify-between mb-5">
					<h3 class="text-2xl font-semibold text-gray-900 dark:text-gray-100">
						{{ __("More actions") }}
					</h3>
					<button
						type="button"
						class="-me-2 -mt-1 p-2 rounded-lg text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 touch-manipulation"
						:aria-label="__('Close')"
						@click="close"
					>
						<FeatherIcon name="x" class="w-7 h-7" />
					</button>
				</div>

				<div class="flex flex-col gap-6">
					<!-- Cash register -->
					<div :class="groupGridClass">
						<button type="button" :class="buttonClass" @click="handleOpenCashDrawer">
							<span :class="labelClass">{{ __("Open cash register") }}</span>
						</button>
						<button v-if="showExpensePayout" type="button" :class="buttonClass" @click="handleExpensePayout">
							<span :class="labelClass">{{ __("Expense Payout") }}</span>
						</button>
					</div>

					<!-- Shift -->
					<div v-if="showShiftStats" :class="groupGridClass">
						<button type="button" :class="buttonClass" @click="handleShowShiftStats">
							<span :class="labelClass">{{ __("Shift Statistics") }}</span>
						</button>
						<button type="button" :class="buttonClass" @click="handleCloseShift">
							<span :class="labelClass">{{ __("Close Shift") }}</span>
						</button>
					</div>
				</div>
			</div>
		</template>
	</Dialog>
</template>

<script setup>
import { useToast } from "@/composables/useToast"
import { usePOSShiftStore } from "@/stores/posShift"
import { REGISTER_EVENTS, logRegisterEvent } from "@/utils/cashDrawerLog"
import { openCashDrawer } from "@/utils/qzTray"
import { Dialog, FeatherIcon } from "frappe-ui"

defineProps({
	modelValue: Boolean,
	showShiftStats: Boolean,
	showExpensePayout: Boolean,
})

const emit = defineEmits(["update:modelValue", "show-shift-stats", "expense-payout", "close-shift"])

const { showError } = useToast()
const shiftStore = usePOSShiftStore()

const groupGridClass = "grid grid-cols-3 gap-2"
// Same shape as the ActionPanel buttons
const buttonClass =
	"h-[5.5rem] flex items-center justify-center p-2 rounded-xl bg-primary hover:bg-primary-hover active:bg-primary-active disabled:bg-primary-disabled disabled:shadow-none disabled:cursor-not-allowed shadow-md text-white touch-manipulation transition-colors duration-75 select-none"
const labelClass = "text-sm sm:text-base font-semibold text-center leading-tight"

function close() {
	emit("update:modelValue", false)
}

async function handleOpenCashDrawer() {
	close()
	logRegisterEvent(REGISTER_EVENTS.drawerOpen, {
		posProfile: shiftStore.profileName,
		posOpeningShift: shiftStore.currentShift?.name,
	})
	try {
		await openCashDrawer()
	} catch (err) {
		showError(err?.message || __("Failed to open cash register"))
	}
}

function handleExpensePayout() {
	close()
	emit("expense-payout")
}

function handleShowShiftStats() {
	close()
	emit("show-shift-stats")
}

function handleCloseShift() {
	close()
	emit("close-shift")
}
</script>
