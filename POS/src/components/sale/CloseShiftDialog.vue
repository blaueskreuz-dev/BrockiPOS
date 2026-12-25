<template>
	<Dialog disable-outside-click-to-close :model-value="modelValue" :options="{ size: 'md' }" :dismissable="!closing"
		@update:model-value="emit('update:modelValue', $event)">
		<template #body>
			<div class="bg-white dark:bg-gray-900 p-5 select-none text-start">
				<h3 class="mb-4 text-2xl font-bold text-gray-900 dark:text-gray-100">
					{{ __("Close Shift?") }}
				</h3>
				<p class="mb-6 text-lg text-gray-700 dark:text-gray-300">
					{{ offlineStore.isOffline
						? __("The shift can only be closed while the cash register is online.")
						: __("The cash is counted later on the PC. The next sale opens a new shift.") }}
				</p>

				<div class="grid grid-cols-2 gap-3">
					<button type="button" :disabled="closing"
						class="h-20 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-gray-100 text-xl font-semibold hover:bg-gray-200 active:bg-gray-300 dark:hover:bg-gray-700 dark:active:bg-gray-600 disabled:opacity-50 transition-colors duration-75 touch-manipulation"
						@click="emit('update:modelValue', false)">
						{{ __("Cancel") }}
					</button>
					<button type="button" :disabled="closing || offlineStore.isOffline"
						class="h-20 rounded-xl bg-primary hover:bg-primary-hover active:bg-primary-active disabled:bg-primary-disabled disabled:shadow-none text-white text-xl font-bold shadow-lg transition-colors duration-75 touch-manipulation"
						@click="closeShift">
						{{ closing ? __("Closing Shift...") : __("Close Shift") }}
					</button>
				</div>
			</div>
		</template>
	</Dialog>
</template>

<script setup>
import { useToast } from "@/composables/useToast"
import { usePOSShiftStore } from "@/stores/posShift"
import { usePOSSyncStore } from "@/stores/posSync"
import { Dialog, call } from "frappe-ui"
import { ref } from "vue"

defineProps({
	modelValue: Boolean,
})

const emit = defineEmits(["update:modelValue"])

const { showError, showSuccess } = useToast()
const shiftStore = usePOSShiftStore()
const offlineStore = usePOSSyncStore()
const closing = ref(false)

async function closeShift() {
	closing.value = true
	try {
		await call("pos_next.api.shifts.close_shift", {
			opening_shift: shiftStore.currentShift?.name,
		})
		emit("update:modelValue", false)
		showSuccess(__("Shift closed"))
		await shiftStore.checkShift()
	} catch (error) {
		showError(
			error?.messages?.[0] || error?.message || __("Failed to close the shift"),
		)
	} finally {
		closing.value = false
	}
}
</script>
