/**
 * Payment Numpad Composable
 * Handles numeric keypad state, input, and keyboard support for payment dialog
 */

import { KEYPAD_KEYS, isCurrencyAmountDigit } from "@/utils/keypadInput"
import { ref, computed, unref, onMounted, onUnmounted } from "vue"

export function usePaymentNumpad(options = {}) {
	const numpadDisplay = ref("")
	const replaceOnInput = ref(false)

	const numpadValue = computed(() => {
		const val = Number.parseFloat(numpadDisplay.value)
		return Number.isNaN(val) ? 0 : val
	})

	/**
	 * Whether a character can be added to the current numpad display
	 * @param {string} char - Character to add ('0'-'9', '.', '00')
	 */
	function canInput(char, display = replaceOnInput.value ? "" : numpadDisplay.value) {
		// Whole amounts only (e.g. euros, which are taken as notes)
		if (char === "." && !isDecimalAllowed()) {
			return false
		}

		// Prevent multiple decimal points
		if (char === "." && display.includes(".")) {
			return false
		}

		// Limit decimal places to 2 (second one only 0 or 5 for francs)
		if (display.includes(".")) {
			const [, decimal] = display.split(".")
			if (decimal && decimal.length >= 2) {
				return false
			}
			if (isCurrencyAmountsOnly() && !isCurrencyAmountDigit(decimal, char)) {
				return false
			}
		}

		// Limit total length to reasonable amount
		return display.length < 10
	}

	/**
	 * Add a character to the numpad display
	 * @param {string} char - Character to add ('0'-'9', '.', '00')
	 */
	function numpadInput(char) {
		if (!canInput(char)) return
		if (replaceOnInput.value) {
			numpadDisplay.value = ""
			replaceOnInput.value = false
		}
		numpadDisplay.value += char
	}

	// Keypad keys that would currently be rejected, to show them disabled
	const numpadDisabledKeys = computed(() => KEYPAD_KEYS.filter((key) => !canInput(key)))

	/**
	 * Remove the last character from numpad display
	 */
	function numpadBackspace() {
		replaceOnInput.value = false
		numpadDisplay.value = numpadDisplay.value.slice(0, -1)
	}

	/**
	 * Clear the numpad display
	 */
	function numpadClear() {
		replaceOnInput.value = false
		numpadDisplay.value = ""
	}

	/**
	 * Set the numpad display to a specific value
	 * @param {number|string} value - Value to display
	 */
	function setNumpadValue(value) {
		replaceOnInput.value = true
		if (typeof value === "number") {
			numpadDisplay.value = value.toFixed(2)
		} else {
			numpadDisplay.value = String(value)
		}
	}

	// Keyboard input handling
	const {
		isEnabled = ref(true),
		onEnter = null,
	} = options

	function isDecimalAllowed() {
		const { allowDecimal = true } = options
		return typeof allowDecimal === "function" ? allowDecimal() : unref(allowDecimal)
	}

	function isCurrencyAmountsOnly() {
		const { currencyAmountsOnly = false } = options
		return typeof currencyAmountsOnly === "function" ? currencyAmountsOnly() : unref(currencyAmountsOnly)
	}

	/**
	 * Handle keyboard input for physical keyboard support
	 * @param {KeyboardEvent} event
	 */
	function handleKeyboardInput(event) {
		// Check if keyboard input is enabled (e.g., dialog is open)
		const enabled = typeof isEnabled === 'function' ? isEnabled() : isEnabled.value
		if (!enabled) return

		// Don't handle if user is typing in an input field
		const activeElement = document.activeElement
		const isInInput = activeElement && (
			activeElement.tagName === 'INPUT' ||
			activeElement.tagName === 'TEXTAREA' ||
			activeElement.isContentEditable
		)
		if (isInInput) return

		const key = event.key

		// Handle numeric keys (0-9)
		if (/^[0-9]$/.test(key)) {
			event.preventDefault()
			numpadInput(key)
			return
		}

		// Handle decimal point (. or ,)
		if (key === '.' || key === ',') {
			event.preventDefault()
			numpadInput('.')
			return
		}

		// Handle backspace
		if (key === 'Backspace') {
			event.preventDefault()
			numpadBackspace()
			return
		}

		// Handle Delete or Escape to clear
		if (key === 'Delete' || key === 'Escape') {
			event.preventDefault()
			numpadClear()
			return
		}

		// Handle Enter - call custom handler if provided
		if (key === 'Enter') {
			event.preventDefault()
			if (onEnter && typeof onEnter === 'function') {
				onEnter(numpadValue.value)
			}
			return
		}
	}

	// Set up keyboard event listeners
	onMounted(() => {
		window.addEventListener('keydown', handleKeyboardInput)
	})

	onUnmounted(() => {
		window.removeEventListener('keydown', handleKeyboardInput)
	})

	return {
		// State
		numpadDisplay,
		numpadValue,
		numpadDisabledKeys,

		// Actions
		numpadInput,
		numpadBackspace,
		numpadClear,
		setNumpadValue,
	}
}
