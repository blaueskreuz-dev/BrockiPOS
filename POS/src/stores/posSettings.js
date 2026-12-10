import { createResource } from "frappe-ui"
import { defineStore } from "pinia"
import { computed, ref } from "vue"
import { useBootstrapStore } from "./bootstrap"

export const usePOSSettingsStore = defineStore("posSettings", () => {
	// State
	const settings = ref({
		pos_profile: "",
		enabled: 0,
		// General Settings
		max_discount_allowed: 0,
		allow_user_to_edit_rate: 0, // Allow rate editing in edit dialog
		disable_rounded_total: 1, // Disable rounding for accurate totals
		allow_write_off_change: 0,
		// Printing
		allow_print_last_invoice: 1,
		silent_print: 1,
	})

	const isLoading = ref(false)
	const isLoaded = ref(false)

	// Computed - General Settings
	const isEnabled = computed(() => Boolean(settings.value.enabled))
	const maxDiscountAllowed = computed(
		() => Number.parseFloat(settings.value.max_discount_allowed) || 0,
	)
	const allowUserToEditRate = computed(() =>
		Boolean(settings.value.allow_user_to_edit_rate),
	)
	const disableRoundedTotal = computed(() =>
		Boolean(settings.value.disable_rounded_total),
	)
	const allowWriteOffChange = computed(() =>
		Boolean(settings.value.allow_write_off_change),
	)

	// Computed - Printing
	const allowPrintLastInvoice = computed(() =>
		Boolean(settings.value.allow_print_last_invoice),
	)
	const silentPrint = computed(() => Boolean(settings.value.silent_print))

	// Resource
	const settingsResource = createResource({
		url: "pos_next.pos_next.doctype.pos_settings.pos_settings.get_pos_settings",
		onSuccess(data) {
			if (data) {
				Object.assign(settings.value, data)
				isLoaded.value = true
			}
			isLoading.value = false
		},
		onError(error) {
			isLoading.value = false
		},
	})

	// Actions
	async function loadSettings(posProfile) {
		if (!posProfile) {
			return false
		}

		isLoading.value = true
		settings.value.pos_profile = posProfile

		// OPTIMIZATION: Check if bootstrap has preloaded the settings
		try {
			const bootstrapStore = useBootstrapStore()
			const preloadedSettings = bootstrapStore.getPreloadedPOSSettings()
			if (preloadedSettings && Object.keys(preloadedSettings).length > 0) {
				Object.assign(settings.value, preloadedSettings)
				isLoaded.value = true
				isLoading.value = false
				return true
			}
		} catch {
			// Bootstrap store may not be available, fall through to API call
		}

		// Fallback to API call
		try {
			await settingsResource.submit({ pos_profile: posProfile })
			return true
		} catch {
			return false
		}
	}

	function resetSettings() {
		settings.value = {
			pos_profile: "",
			enabled: 0,
			// General Settings
			max_discount_allowed: 0,
			allow_user_to_edit_rate: 0,
			disable_rounded_total: 1,
			allow_write_off_change: 0,
			allow_print_last_invoice: 1,
			silent_print: 1,
		}
		isLoaded.value = false
	}

	/**
	 * Validate discount amount against max discount setting
	 * @param {number} discountPercentage - The discount percentage to validate
	 * @returns {boolean} - True if discount is allowed, false otherwise
	 */
	function validateDiscount(discountPercentage) {
		if (!isEnabled.value || maxDiscountAllowed.value === 0) {
			return true // No restriction if settings disabled or max = 0
		}

		return discountPercentage <= maxDiscountAllowed.value
	}

	/**
	 * Force reload settings from server
	 * This is called when settings are changed in the settings dialog
	 * to ensure all components have the latest settings immediately
	 */
	async function reloadSettings() {
		if (!settings.value.pos_profile) {
			return false
		}

		isLoading.value = true

		try {
			// Use submit with pos_profile to ensure proper reload
			await settingsResource.submit({ pos_profile: settings.value.pos_profile })
			return true
		} catch {
			return false
		}
	}

	return {
		// State
		settings,
		isLoading,
		isLoaded,

		// Computed - General Settings
		isEnabled,
		maxDiscountAllowed,
		allowUserToEditRate,
		disableRoundedTotal,
		allowWriteOffChange,

		// Computed - Printing
		allowPrintLastInvoice,
		silentPrint,

		// Computed - Security

		// Actions
		loadSettings,
		reloadSettings,
		resetSettings,
		validateDiscount,
	}
})
