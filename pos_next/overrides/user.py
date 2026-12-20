# Copyright (c) 2026, Blaues Kreuz Schweiz and contributors
# For license information, please see license.txt

"""
User Override: short numeric passwords for touch login users

Register users sign in on a keypad (see docs/technical/10_touch_login.md).
Frappe's password policy rejects a 4 digit password, so for users with the
role "Brocki Touch Login" it is replaced by a check for exactly 4 digits.
Their protection is Restrict IP and the login lockout, not the password.
All other users keep the normal password policy.
"""

import re

import frappe
from frappe import _
from frappe.core.doctype.user.user import User

from pos_next.api.auth import TOUCH_LOGIN_ROLE

# Must match PIN_LENGTH in POS/src/utils/touchLogin.js
TOUCH_LOGIN_PIN_LENGTH = 4


class BrockiUser(User):
	def password_strength_test(self):
		if not self.is_touch_login_user():
			return super().password_strength_test()

		# Set by User.validate from the "Set New Password" field
		new_password = getattr(self, "_User__new_password", None)
		if not new_password:
			return

		if not re.fullmatch(rf"\d{{{TOUCH_LOGIN_PIN_LENGTH}}}", new_password):
			frappe.throw(
				_("Users with the role {0} need a password of exactly {1} digits.").format(
					TOUCH_LOGIN_ROLE, TOUCH_LOGIN_PIN_LENGTH
				),
				title=_("Invalid Password"),
			)

		if not self.restrict_ip:
			frappe.msgprint(
				_(
					"This register user has no Restrict IP. Without it, the short password can be tried from anywhere."
				),
				indicator="orange",
				alert=True,
			)

	def is_touch_login_user(self):
		# User.validate tests the password before it takes over the roles of
		# the role profile, so with a role profile only its roles count
		if self.role_profile_name:
			roles = frappe.get_all(
				"Has Role",
				filters={"parent": self.role_profile_name, "parenttype": "Role Profile"},
				pluck="role",
			)
		else:
			roles = [row.role for row in self.get("roles", [])]
		return TOUCH_LOGIN_ROLE in roles
