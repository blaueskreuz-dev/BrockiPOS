<template>
	<Dialog :model-value="modelValue" :options="{ size: 'sm' }" @update:model-value="emit('update:modelValue', $event)">
		<template #body>
			<div class="bg-white dark:bg-gray-900 p-5 select-none text-start">
				<div class="flex items-start justify-between mb-4">
					<h3 class="text-2xl font-semibold text-gray-900 dark:text-gray-100">
						{{ __("Enter PIN") }}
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
				<p class="mb-4 text-base text-gray-600 dark:text-gray-400">
					{{ __("More actions are protected with a PIN.") }}
				</p>
				<PinEntry v-if="modelValue" :error="error" @input="error = ''" @complete="check" />
			</div>
		</template>
	</Dialog>
</template>

<script setup>
import PinEntry from "@/components/common/PinEntry.vue"
import { Dialog, FeatherIcon } from "frappe-ui"
import { ref, watch } from "vue"

const props = defineProps({
	modelValue: Boolean,
	pin: { type: String, default: "" },
})

const emit = defineEmits(["update:modelValue", "unlocked"])

const error = ref("")

watch(
	() => props.modelValue,
	(open) => {
		if (open) error.value = ""
	},
)

function close() {
	emit("update:modelValue", false)
}

function check(entered) {
	if (entered === String(props.pin).trim()) {
		close()
		emit("unlocked")
	} else {
		error.value = __("Wrong PIN")
	}
}
</script>
