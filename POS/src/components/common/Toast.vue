<template>
	<Teleport to="body">
		<Transition :name="isRTL ? 'toast-slide-rtl' : 'toast-slide-ltr'">
			<div
				v-if="showToast && toastNotification"
				class="fixed top-4 end-4 z-[9999] w-[32rem] max-w-[calc(100vw-2rem)]"
			>
				<!-- Tap anywhere on the toast to dismiss it -->
				<div
					:class="[
						'rounded-xl shadow-xl px-6 py-5 cursor-pointer select-none touch-manipulation',
						toastStyles.container
					]"
					@click="hideToast"
				>
					<p :class="['text-xl font-bold', toastStyles.titleColor]">
						{{ toastNotification.title }}
					</p>
					<p :class="['text-lg mt-1', toastStyles.messageColor]">
						{{ toastNotification.message }}
					</p>
				</div>
			</div>
		</Transition>
	</Teleport>
</template>

<script setup>
import { computed } from "vue"
import { useToast } from "@/composables/useToast"
import { useLocale } from "@/composables/useLocale"

const { toastNotification, showToast, hideToast } = useToast()
const { isRTL } = useLocale()

// Toast type to style mapping
const TOAST_TYPE_STYLES = {
	success: {
		container: "bg-green-50 border-s-8 border-green-500",
		titleColor: "text-green-900",
		messageColor: "text-green-700",
	},
	error: {
		container: "bg-red-50 border-s-8 border-red-500",
		titleColor: "text-red-900",
		messageColor: "text-red-700",
	},
	warning: {
		container: "bg-orange-50 border-s-8 border-orange-500",
		titleColor: "text-orange-900",
		messageColor: "text-orange-700",
	},
	info: {
		container: "bg-blue-50 border-s-8 border-blue-500",
		titleColor: "text-blue-900",
		messageColor: "text-blue-700",
	},
}

// Default styles fallback
const DEFAULT_STYLES = TOAST_TYPE_STYLES.info

const toastStyles = computed(() => {
	if (!toastNotification.value) return DEFAULT_STYLES
	return TOAST_TYPE_STYLES[toastNotification.value.type] || DEFAULT_STYLES
})
</script>

<style scoped>
/* Common transition timing */
.toast-slide-ltr-enter-active,
.toast-slide-ltr-leave-active,
.toast-slide-rtl-enter-active,
.toast-slide-rtl-leave-active {
	transition: all 0.3s ease;
}

/* LTR: slide from right (end side) */
.toast-slide-ltr-enter-from,
.toast-slide-ltr-leave-to {
	opacity: 0;
	transform: translateX(100%);
}

/* RTL: slide from left (end side in RTL) */
.toast-slide-rtl-enter-from,
.toast-slide-rtl-leave-to {
	opacity: 0;
	transform: translateX(-100%);
}
</style>
