/**
 * Payment utility functions
 */

export function isCashPaymentMethod(method) {
	if (!method) return false
	const accountType = (method.account_type || "").toLowerCase()
	const type = (method.type || "").toLowerCase()
	const name = (method.mode_of_payment || "").toLowerCase()
	return accountType === "cash" || type === "cash" || name.includes("cash")
}
