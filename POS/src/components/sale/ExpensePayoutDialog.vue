<template>
	<PriceKeypadDialog
		v-model="show"
		:title="__('Expense Payout')"
		:confirm-label="__('Pay out')"
		@confirm="payOut"
	/>
</template>

<script setup>
import PriceKeypadDialog from "@/components/sale/PriceKeypadDialog.vue"
import { useReturnInvoice } from "@/composables/useReturnInvoice"
import { useToast } from "@/composables/useToast"
import { usePOSShiftStore } from "@/stores/posShift"
import { computed } from "vue"

const props = defineProps({
	modelValue: Boolean,
})

const emit = defineEmits(["update:modelValue", "completed"])

const show = computed({
	get: () => props.modelValue,
	set: (value) => emit("update:modelValue", value),
})

const { showError, showSuccess } = useToast()
const { submitReturnInvoice } = useReturnInvoice()
const shiftStore = usePOSShiftStore()

async function payOut(amount) {
	try {
		const line = {
			item_code: shiftStore.profileExpenseItem,
			rate: amount,
			price_list_rate: amount,
			quantity: -1,
		}
		const result = await submitReturnInvoice([line], { isExpense: true })
		if (result.offline) {
			showSuccess(__("Expense payout saved offline. Will sync when online"))
		}
		emit("completed", result)
	} catch (error) {
		showError(
			error?.messages?.[0] ||
				error?.message ||
				__("Failed to complete expense payout"),
		)
	}
}
</script>
