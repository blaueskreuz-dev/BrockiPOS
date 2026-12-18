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

## Why the password length is fixed

The keypad signs in after `PIN_LENGTH` (8) digits, so there is no confirm key. All touch login users therefore need a password of exactly 8 digits. The length is set in `utils/touchLogin.js`.

It is 8 and not 6 because of ERPNext's password policy. It rates passwords with zxcvbn, and a purely numeric password of 6 digits never reaches the minimum score of 2, however random it is. 8 random digits do.

## Limiting who sees the list

The list is shown before login, so it reveals location names, register names and their user IDs. The optional site config `brocki_login_ips` (list of IP prefixes) returns the list only to those networks. Together with "Restrict IP" on the users this keeps the short passwords usable only inside the Brockis.
