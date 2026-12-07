<template>
	<Teleport to="body">
		<Transition name="dialog">
			<div
				v-if="show"
				class="fixed inset-0 bg-black/30 dark:bg-black/70 dialog-overlay flex items-center justify-center p-4"
			>
				<div class="w-full max-w-xl max-h-full flex flex-col rounded-2xl bg-white dark:bg-gray-900 shadow-2xl p-5 select-none">
					<div class="flex items-start justify-between mb-4">
						<h3 class="min-w-0 text-xl font-semibold text-gray-900 dark:text-gray-100 truncate">
							{{ __('Settings') }}
						</h3>
						<button
							class="-me-2 -mt-1 p-2 rounded-lg text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 touch-manipulation"
							:aria-label="__('Close')"
							@click="handleClose"
						>
							<FeatherIcon name="x" class="w-6 h-6" />
						</button>
					</div>

					<div class="flex-1 min-h-0 overflow-y-auto flex flex-col gap-5">
						<SelectField
							v-model="selectedLocale"
							:label="__('Language')"
							:options="localeOptions"
						/>

						<template v-if="posSettingsStore.silentPrint">
							<SelectField
								v-model="selectedPrinter"
								:label="__('Printer')"
								:options="printerOptions"
								:description="qzPrinters.length === 0 && !loadingPrinters ? __('No printers found. Is QZ Tray running?') : ''"
							/>

							<div class="divide-y divide-gray-200 dark:divide-gray-700 border-y border-gray-200 dark:border-gray-700">
								<div :class="statusRowClass">
									<span class="flex-1 text-lg font-semibold text-gray-900 dark:text-gray-100">QZ Tray</span>
									<span :class="[dotClass, qzConnecting ? 'bg-amber-500 animate-pulse' : qzConnected ? 'bg-green-500' : 'bg-red-500']" />
									<span class="text-lg text-gray-700 dark:text-gray-300">
										{{ qzConnecting ? __('Connecting...') : qzConnected ? __('Connected') : __('Not connected') }}
									</span>
									<button
										v-if="!qzConnected && !qzConnecting"
										type="button"
										:class="secondaryButtonClass"
										@click="handleQzConnect"
									>
										{{ __('Retry') }}
									</button>
								</div>

								<div :class="statusRowClass">
									<span class="flex-1 text-lg font-semibold text-gray-900 dark:text-gray-100">{{ __('Certificate') }}</span>
									<span :class="[dotClass, qzCertStatus === 'trusted' ? 'bg-green-500' : qzCertStatus === 'untrusted' ? 'bg-red-500' : 'bg-amber-500']" />
									<span class="text-lg text-gray-700 dark:text-gray-300">
										{{ qzCertStatus === 'trusted' ? __('Installed') : qzCertStatus === 'untrusted' ? __('Not installed') : __('Checking...') }}
									</span>
								</div>
							</div>

							<div
								v-if="qzCertStatus !== 'trusted' || qzCertReady"
								class="flex flex-wrap gap-2"
							>
								<button
									v-if="qzCertStatus !== 'trusted'"
									type="button"
									:disabled="qzCertLoading"
									:class="secondaryButtonClass"
									@click="handleSetupQzCertificate"
								>
									{{ qzCertLoading ? __('Generating...') : __('Generate Certificate') }}
								</button>
								<button
									v-if="qzCertReady"
									type="button"
									:class="secondaryButtonClass"
									@click="handleDownloadQzCertificate"
								>
									{{ __('Download Certificate') }}
								</button>
							</div>

							<p
								v-if="!qzConnected && !qzConnecting"
								class="text-base text-gray-500 dark:text-gray-400"
							>
								{{ __('QZ Tray must be installed and running on this computer.') }}
							</p>
							<p
								v-else-if="qzCertReady && qzCertStatus !== 'trusted'"
								class="text-base text-gray-500 dark:text-gray-400"
							>
								{{ __('Download the certificate and import it into QZ Tray, then restart QZ Tray.') }}
							</p>
						</template>
					</div>

					<div class="grid grid-cols-2 gap-2 pt-5">
						<button
							type="button"
							class="h-16 rounded-xl bg-gray-200 dark:bg-gray-700 text-lg font-semibold text-gray-700 dark:text-gray-200 active:bg-gray-300 dark:active:bg-gray-600 transition-colors duration-75 touch-manipulation"
							@click="handleClose"
						>
							{{ __('Cancel') }}
						</button>
						<button
							type="button"
							:disabled="saving"
							class="h-16 rounded-xl bg-secondary hover:bg-secondary-hover active:bg-secondary-active disabled:opacity-60 text-white text-lg font-bold flex items-center justify-center gap-2 transition-colors duration-75 touch-manipulation"
							@click="saveSettings"
						>
							<LoadingIndicator v-if="saving" class="w-5 h-5" />
							{{ saving ? __('Saving...') : __('Save') }}
						</button>
					</div>
				</div>
			</div>
		</Transition>
	</Teleport>
</template>

<script setup>
import SelectField from "@/components/settings/SelectField.vue"
import { useLocale } from "@/composables/useLocale"
import { useQzTray } from "@/composables/useQzTray"
import { useToast } from "@/composables/useToast"
import { usePOSSettingsStore } from "@/stores/posSettings"
import { logger } from "@/utils/logger"
import { FeatherIcon, LoadingIndicator } from "frappe-ui"
import { computed, ref, watch } from "vue"

const log = logger.create("POSSettings")
const { showSuccess, showError } = useToast()
const posSettingsStore = usePOSSettingsStore()

const props = defineProps({
	modelValue: Boolean,
})

const emit = defineEmits(["update:modelValue"])

const show = computed({
	get: () => props.modelValue,
	set: (value) => emit("update:modelValue", value),
})

const statusRowClass = "min-h-16 flex items-center gap-3 py-2"
const dotClass = "w-3 h-3 rounded-full flex-shrink-0"
const secondaryButtonClass =
	"h-14 px-5 inline-flex items-center gap-2 rounded-xl bg-gray-200 dark:bg-gray-700 text-lg font-semibold text-gray-700 dark:text-gray-200 active:bg-gray-300 dark:active:bg-gray-600 disabled:opacity-60 transition-colors duration-75 touch-manipulation"

const saving = ref(false)

const {
	qzConnected,
	qzConnecting,
	qzCertStatus,
	printers: qzPrinters,
	selectedPrinter,
	loadingPrinters,
	printerOptions,
	certLoading: qzCertLoading,
	certReady: qzCertReady,
	handleConnect: handleQzConnect,
	generateCertificate: handleSetupQzCertificate,
	downloadCertificate: handleDownloadQzCertificate,
} = useQzTray()

const { locale, supportedLocales, changeLocale } = useLocale()
const selectedLocale = ref(locale.value)
const localeOptions = computed(() =>
	Object.entries(supportedLocales.value).map(([code, config]) => ({
		value: code,
		label: config.nativeName,
	})),
)

watch(
	() => props.modelValue,
	(open) => {
		if (open) selectedLocale.value = locale.value
	},
)

function handleClose() {
	show.value = false
}

async function saveSettings() {
	saving.value = true
	try {
		if (selectedLocale.value && selectedLocale.value !== locale.value) {
			await changeLocale(selectedLocale.value)
		}
		showSuccess(__("Settings saved successfully"))
		handleClose()
	} catch (error) {
		log.error("Error saving settings:", error)
		showError(error.message || __("Failed to save settings"))
	} finally {
		saving.value = false
	}
}
</script>
