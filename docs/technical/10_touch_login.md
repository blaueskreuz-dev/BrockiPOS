# Touch login

The cash registers have a touch screen and no keyboard. Typing an e-mail address on the Windows touch keyboard at every shift change is slow and error prone, so register users sign in by tapping their location and register and typing a numeric password on a keypad.

## How it works

The login is still Frappe's normal `/api/method/login` with username and password. Only the screen in front of it changes, so lockout after failed attempts, "Restrict IP" and the session cookie work as usual. The login stays inside the POS (`pages/Login.vue`) instead of a separate page, because the POS caches the password hash there for the offline unlock of the lock screen, and the shift dialog follows right after.

1. Before login, the screen calls `pos_next.api.auth.get_login_registers` (guest, rate limited). It returns every enabled POS Profile with its users from "Applicable for Users" that have the role "Brocki Touch Login". The role keeps admins and Brocki desk users off the screen.
2. The cashier taps the location, then the register if the location has more than one, and types the password on `PinEntry`. After the last digit it signs in by itself.
3. On success the choice is stored in `localStorage` (`pos_touch_login_last`). It is a device setting and survives logout, so the next login starts at the keypad.
4. The chosen POS Profile is handed to the shift dialog, which opens the shift for it without another tap. An existing open shift is resumed as before.

The lock screen shows the same keypad when the locked user last signed in on this device with the touch login.

If the list is empty (no touch login users, or the device is outside `brocki_login_ips`), or it can't be loaded, the screen falls back to username and password. "Sign in with username" switches to it at any time.

## Language before login

Before login there is no user and so no user language. `get_app_translations` is open to guests and returns the language of System Settings for them, not the browser's. All registers therefore show the login in German, even if Edge on a register is set to another language. After login the user's own language applies as before.

The translations are kept on the cash register for 24 hours, so they also work offline. A new build of the POS loads them again right away, so new texts are translated after an update without waiting a day.

## Why the password length is fixed

The keypad signs in after `PIN_LENGTH` (4) digits, so there is no confirm key. All touch login users therefore need a password of exactly 4 digits. The length is set in `utils/touchLogin.js` and `TOUCH_LOGIN_PIN_LENGTH` in `overrides/user.py`; both must match.

## Password policy

ERPNext rates passwords with zxcvbn, and a 4 digit number never reaches the minimum score. `overrides/user.py` (`override_doctype_class` for User) therefore replaces `password_strength_test` for users with the role "Brocki Touch Login": instead of the policy it requires exactly 4 digits, and it warns when the user has no Restrict IP. All other users keep the normal policy.

`User.validate` runs the password test before it takes over the roles of the role profile. With a role profile the override therefore looks at the profile's roles, otherwise at the user's own.

Only one app can override a DocType class. If another installed app also overrides User, the one installed last wins and this check is skipped or lost.

## Limiting who sees the list

The list is shown before login, so it reveals location names, register names and their user IDs. The optional site config `brocki_login_ips` (list of IP prefixes) returns the list only to those networks. "Restrict IP" on the users is what actually keeps the short passwords usable only inside the Brockis; with 4 digits it is required.
