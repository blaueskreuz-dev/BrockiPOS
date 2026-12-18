# Register login

The registers have no keyboard. Register users therefore sign in with a keypad: tap the Brocki, tap the register if there are several, type an 8 digit password. The register remembers the last choice.

## Setting up a register user

1. Create the user, e.g. "Kasse Wil 1". The full name shows as the register on the login screen.
2. Password: exactly 8 random digits. ERPNext rejects sequences like `12345678`, `11111111` or dates as too weak.
3. Give the role "Brocki Touch Login", in addition to the cashier roles.
4. Add the user to the POS Profile under "Applicable for Users".
5. Under "Settings > Restrict IP" enter the IP addresses of the location.

If a Brocki has only one register user, the register choice is skipped.

Admins and Brocki users don't get the role. They use "Sign in with username".

## Security

An 8 digit numeric password is short. It is only acceptable because:

- register users only work in the POS and have no desk access,
- the login locks after a few failed attempts (System Settings: "Allow Consecutive Login Attempts", e.g. 5, and "Allow Login After Fail", e.g. 300 seconds),
- the user can only sign in from the location's network ("Restrict IP").

If a password policy is active in System Settings, the minimum password score has to be 2. A numeric password can't reach a higher score. 6 digits don't reach score 2 either, which is why it is 8.

Without further settings, the login screen shows the locations and registers to anyone who opens it. With `brocki_login_ips` in `site_config.json` they only show in the Brocki networks, e.g.:

```json
"brocki_login_ips": ["203.0.113.10", "198.51.100."]
```

Everywhere else only the username login shows.
