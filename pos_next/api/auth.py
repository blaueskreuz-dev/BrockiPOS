# -*- coding: utf-8 -*-
import frappe
from frappe import _
from frappe.rate_limiter import rate_limit
from frappe.utils.password import check_password


@frappe.whitelist()
@rate_limit(limit=5, seconds=60)
def verify_session_password(password=None):
    """Verify the current session user's password for session lock re-authentication.

    NOTE: We must NOT raise frappe.AuthenticationError here because Frappe's
    error handler (app.py) calls login_manager.clear_cookies() for that
    exception type, which would destroy the user's session on a wrong password.
    Instead, we return a structured response indicating success or failure.
    """
    if not password:
        return {"verified": False, "message": _("Password is required")}

    try:
        check_password(frappe.session.user, password)
        return {"verified": True}
    except frappe.AuthenticationError:
        return {"verified": False, "message": _("Incorrect password")}


TOUCH_LOGIN_ROLE = "Brocki Touch Login"


@frappe.whitelist(allow_guest=True)
@rate_limit(limit=30, seconds=60)
def get_login_registers():
    """Locations and their cash register logins for the touch login screen.

    The registers have no keyboard, so cashiers pick their location and register
    and type a numeric password on a keypad. This runs before login, so it only
    returns what the screen needs, and only users with the role
    "Brocki Touch Login" (never admins or Brocki desk users).

    Optional site_config `brocki_login_ips` (list of IP prefixes) limits the
    list to the Brocki networks; other clients get an empty list and use the
    normal username/password login.
    """
    allowed_ips = frappe.conf.get("brocki_login_ips")
    if allowed_ips:
        request_ip = frappe.local.request_ip or ""
        if not any(request_ip.startswith(str(ip).strip()) for ip in allowed_ips):
            return []

    rows = frappe.db.sql(
        """
        SELECT p.name AS pos_profile, u.user, usr.full_name
        FROM `tabPOS Profile` p
        INNER JOIN `tabPOS Profile User` u
            ON u.parent = p.name AND u.parenttype = 'POS Profile'
        INNER JOIN `tabUser` usr ON usr.name = u.user
        INNER JOIN `tabHas Role` r
            ON r.parent = usr.name AND r.parenttype = 'User' AND r.role = %s
        WHERE p.disabled = 0 AND usr.enabled = 1
        ORDER BY p.name, usr.full_name
        """,
        TOUCH_LOGIN_ROLE,
        as_dict=True,
    )

    profiles = {}
    for row in rows:
        profile = profiles.setdefault(
            row.pos_profile, {"pos_profile": row.pos_profile, "registers": []}
        )
        if not any(r["user"] == row.user for r in profile["registers"]):
            profile["registers"].append(
                {"user": row.user, "label": row.full_name or row.user}
            )

    return list(profiles.values())
