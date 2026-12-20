# Register login

The registers have no keyboard. Register users therefore sign in with a keypad: tap the Brocki, tap the register if there are several, type a 4 digit password. The register remembers the last choice.

## Setting up a register user

1. Create the user, e.g. "Kasse Wil 1". The full name shows as the register on the login screen.
2. Password: exactly 4 digits. ERPNext's password policy does not apply to users with the role "Brocki Touch Login"; BrockiPOS checks for exactly 4 digits instead. Still avoid sequences like `1234` or `0000`.
3. Give the role "Brocki Touch Login", in addition to the cashier roles.
4. Add the user to the POS Profile under "Applicable for Users".
5. **Required:** under "Settings > Restrict IP" enter the IP addresses of the location. If it is missing, ERPNext points it out when the password is saved.

If a Brocki has only one register user, the register choice is skipped.

Admins and Brocki users don't get the role. They use "Sign in with username".

## Security

A 4 digit password has only 10,000 combinations. It is only acceptable because:

- register users only work in the POS and have no desk access,
- the login locks after a few failed attempts (System Settings: "Allow Consecutive Login Attempts", e.g. 5, and "Allow Login After Fail", e.g. 300 seconds),
- the user can only sign in from the location's network ("Restrict IP"). From outside, signing in is impossible, even with the right password.

Without "Restrict IP" someone outside could try all 10,000 combinations. The lockout makes that slow, but not impossible. That is why "Restrict IP" is required for register users.

The password policy in System Settings still applies to all other users. The minimum password score can go back to the value you want, e.g. 3.

Without further settings, the login screen shows the locations and registers to anyone who opens it. With `brocki_login_ips` in `site_config.json` they only show in the Brocki networks, e.g.:

```json
"brocki_login_ips": ["203.0.113.10", "198.51.100."]
```

Everywhere else only the username login shows.
