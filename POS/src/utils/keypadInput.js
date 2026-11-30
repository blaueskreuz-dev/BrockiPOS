import { isCurrencyAmount } from "@/utils/currency"

const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"]

export const KEYPAD_KEYS = [...DIGITS, "."]

/**
 * Keys `appendDecimalKey` would reject for the given buffer and options,
 * so the keypad can show them disabled.
 *
 * @param {string} current - Current buffer
 * @param {Parameters<typeof appendDecimalKey>[2]} [options]
 * @returns {string[]}
 */
export function rejectedDecimalKeys(current, options) {
	return KEYPAD_KEYS.filter((key) => appendDecimalKey(current, key, options) === null)
}

/**
 * Append a keypad key to a decimal input buffer.
 *
 * @param {string} current - Current buffer, e.g. "12.5"
 * @param {string} key - "0"-"9" or "."
 * @param {{ maxIntegerDigits?: number, max?: number, currencyAmountsOnly?: boolean }} [options]
 * @returns {string|null}
 */
export function appendDecimalKey(
	current,
	key,
	{ maxIntegerDigits = 6, max = Number.POSITIVE_INFINITY, currencyAmountsOnly = false } = {},
) {
	const [integer, decimals] = current.split(".")

	if (key === ".") {
		return decimals === undefined ? `${current || "0"}.` : null
	}

	let next
	if (decimals !== undefined) {
		if (decimals.length >= 2) return null
		if (currencyAmountsOnly && !isCurrencyAmountDigit(decimals, key)) return null
		next = current + key
	} else {
		next = (integer + key).replace(/^0+(?=\d)/, "")
		if (next.length > maxIntegerDigits) return null
	}

	if (Number.parseFloat(next) > max) return null
	return next
}

/**
 * Whether a decimal digit can still lead to a multiple of the smallest
 * currency fraction once the remaining decimals are typed
 * (with 0.05: second decimal only 0 or 5).
 *
 * @param {string} decimals - Decimals typed so far (without the point)
 * @param {string} key - Digit about to be appended
 */
export function isCurrencyAmountDigit(decimals, key) {
	const typed = decimals + key
	if (typed.length > 2) return false
	if (typed.length === 2) return isCurrencyAmount(`0.${typed}`)
	return DIGITS.some((next) => isCurrencyAmount(`0.${typed}${next}`))
}
