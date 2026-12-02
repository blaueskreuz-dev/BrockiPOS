<template>
	<!-- 3 digit columns + an action column (backspace, optional clear, optional confirm) -->
	<div class="grid grid-cols-4 auto-rows-[5rem] gap-3 select-none">
		<button
			v-for="key in digitKeys"
			:key="key.value"
			type="button"
			:style="key.style"
			:disabled="disabledKeys.includes(key.value)"
			class="rounded-xl bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 text-3xl font-semibold text-gray-900 dark:text-gray-100 active:bg-gray-200 dark:active:bg-gray-700 disabled:bg-gray-100 disabled:text-gray-300 disabled:border-gray-200 dark:disabled:bg-gray-900 dark:disabled:text-gray-600 dark:disabled:border-gray-800 transition-colors duration-75 touch-manipulation"
			@click="emit('press', key.value)"
		>
			{{ key.value }}
		</button>

		<button
			type="button"
			:style="{ gridColumn: 4, gridRow: backspaceRows }"
			class="rounded-xl bg-primary text-white flex items-center justify-center hover:bg-primary-hover active:bg-primary-active transition-colors duration-75 touch-manipulation"
			:aria-label="__('Backspace')"
			@click="emit('backspace')"
		>
			<FeatherIcon name="delete" class="w-8 h-8" />
		</button>
		<button
			v-if="clearable"
			type="button"
			:style="{ gridColumn: 4, gridRow: hasConfirm ? 2 : '3 / span 2' }"
			class="rounded-xl bg-primary text-xl font-semibold text-white hover:bg-primary-hover active:bg-primary-active transition-colors duration-75 touch-manipulation"
			@click="emit('clear')"
		>
			{{ __('Clear') }}
		</button>

		<!-- The slotted button stretches to fill the remaining rows of the action column -->
		<div v-if="hasConfirm" class="grid" :style="{ gridColumn: 4, gridRow: clearable ? '3 / span 2' : '2 / span 3' }">
			<slot name="confirm" />
		</div>
	</div>
</template>

<script setup>
import { FeatherIcon } from "frappe-ui"
import { computed, useSlots } from "vue"

const props = defineProps({
	/** Show the "." key */
	decimal: {
		type: Boolean,
		default: true,
	},
	/** Keys shown greyed out and not clickable, e.g. ["1", "."] */
	disabledKeys: {
		type: Array,
		default: () => [],
	},
	/** Show a "Clear" key in the action column (emits "clear") */
	clearable: {
		type: Boolean,
		default: false,
	},
})

const emit = defineEmits(["press", "backspace", "clear"])

const slots = useSlots()
const hasConfirm = computed(() => Boolean(slots.confirm))

// Backspace takes the first row next to confirm, otherwise the top half
// (with clear) or the whole action column
const backspaceRows = computed(() => {
	if (hasConfirm.value) return 1
	return props.clearable ? "1 / span 2" : "1 / span 4"
})

const digitKeys = computed(() => {
	const rows = ["7", "8", "9", "4", "5", "6", "1", "2", "3"].map(
		(value, i) => ({
			value,
			style: { gridColumn: (i % 3) + 1, gridRow: Math.floor(i / 3) + 1 },
		}),
	)

	// Bottom row: first column stays empty, "0" sits under "2", "." under "3" when shown
	rows.push({ value: "0", style: { gridColumn: 2, gridRow: 4 } })
	if (props.decimal) {
		rows.push({ value: ".", style: { gridColumn: 3, gridRow: 4 } })
	}
	return rows
})
</script>
