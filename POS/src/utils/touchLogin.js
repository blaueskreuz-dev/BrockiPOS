// Touch login: the registers have no keyboard, so cashier logins use a
// numeric password typed on a keypad (login screen and lock screen).
//
// The last chosen location and register are remembered per device. This is a
// device setting, so logout does not clear it (see sessionCleanup.js).

// Must match TOUCH_LOGIN_PIN_LENGTH in pos_next/overrides/user.py, which
// exempts these users from the password policy and requires exactly 4 digits
export const PIN_LENGTH = 4

const LAST_LOGIN_KEY = "pos_touch_login_last"

/** @returns {{ pos_profile: string, user: string } | null} */
export function getLastTouchLogin() {
	try {
		const data = JSON.parse(localStorage.getItem(LAST_LOGIN_KEY) || "null")
		return data?.pos_profile && data?.user ? data : null
	} catch {
		return null
	}
}

export function setLastTouchLogin(pos_profile, user) {
	try {
		localStorage.setItem(LAST_LOGIN_KEY, JSON.stringify({ pos_profile, user }))
	} catch {
		// Storage full or blocked: the register just asks again next time
	}
}

/** True if this user last signed in on this device with the keypad */
export function isTouchLoginUser(user) {
	return Boolean(user) && getLastTouchLogin()?.user === user
}
