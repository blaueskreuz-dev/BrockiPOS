<template>
	<!-- Numeric password on a large keypad, for registers without a keyboard.
	     Submits by itself once all digits are entered. -->
	<div class="select-none">
		<div
			:class="['flex justify-center gap-4 mb-3', shaking ? 'pin-shake' : '']"
			role="status"
			:aria-label="__('{0} of {1} digits entered', [pin.length, PIN_LENGTH])"
		>
			<span
				v-for="i in PIN_LENGTH"
				:key="i"
				:class="[
					'w-5 h-5 rounded-full border-2 transition-colors duration-75',
					i <= pin.length
						? 'bg-gray-900 border-gray-900 dark:bg-gray-100 dark:border-gray-100'
						: 'border-gray-400 dark:border-gray-500',
				]"
			></span>
		</div>

		<p class="min-h-[1.75rem] mb-2 text-center text-base font-medium text-red-600">
			{{ error || "" }}
		</p>

		<div :class="disabled ? 'opacity-50 pointer-events-none' : ''">
			<NumericKeypad :decimal="false" clearable @press="press" @backspace="backspace" @clear="clear" />
		</div>
	</div>
</template>

<script setup>
import NumericKeypad from "@/components/common/NumericKeypad.vue"
import { PIN_LENGTH } from "@/utils/touchLogin"
import { onBeforeUnmount, onMounted, ref, watch } from "vue"

const props = defineProps({
	/** Error of the last attempt; clears the digits and shakes the dots */
	error: { type: String, default: "" },
	/** Ignore input while the password is being checked */
	disabled: { type: Boolean, default: false },
})

const emit = defineEmits(["complete", "input"])

const pin = ref("")
const shaking = ref(false)

function press(digit) {
	if (props.disabled || pin.value.length >= PIN_LENGTH) return
	pin.value += digit
	emit("input")
	if (pin.value.length === PIN_LENGTH) emit("complete", pin.value)
}

function backspace() {
	if (props.disabled) return
	pin.value = pin.value.slice(0, -1)
	emit("input")
}

function clear() {
	if (props.disabled) return
	pin.value = ""
	emit("input")
}

// A failed attempt: start over with empty digits
watch(
	() => props.error,
	(error) => {
		if (!error) return
		pin.value = ""
		shaking.value = true
		setTimeout(() => {
			shaking.value = false
		}, 400)
	},
)

// A keyboard still works, e.g. for testing on a PC
function onKeydown(event) {
	if (/^[0-9]$/.test(event.key)) press(event.key)
	else if (event.key === "Backspace") backspace()
	else if (event.key === "Escape") clear()
	else return
	event.preventDefault()
}

onMounted(() => window.addEventListener("keydown", onKeydown))
onBeforeUnmount(() => window.removeEventListener("keydown", onKeydown))

defineExpose({ clear })
</script>

<style scoped>
.pin-shake {
	animation: pin-shake 0.4s ease;
}
@keyframes pin-shake {
	0%,
	100% {
		transform: translateX(0);
	}
	20%,
	60% {
		transform: translateX(-10px);
	}
	40%,
	80% {
		transform: translateX(10px);
	}
}
</style>
