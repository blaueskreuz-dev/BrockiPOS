# Copyright (c) 2025, BrainWise and contributors
# For license information, please see license.txt

"""
QZ Tray Signing API

Provides the certificates for QZ Tray silent printing.
"""

import base64
import os
from datetime import datetime, timedelta, timezone

import frappe
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.x509.oid import NameOID
from frappe import _


CERT_VALIDITY = timedelta(days=11499)


# ---------------------------------------------------------------------------
# Paths
# ---------------------------------------------------------------------------

def _qz_dir():
	return frappe.get_site_path("private", "qz")


def _cert_path():
	return os.path.join(_qz_dir(), "digital-certificate.crt")


def _key_path():
	return os.path.join(_qz_dir(), "private-key.pem")


def _read(path, mode="r"):
	if not os.path.exists(path):
		frappe.throw(
			_("QZ Tray certificate not found. Ask an administrator to run Setup QZ Certificate."),
			title=_("QZ Certificate Missing"),
		)
	with open(path, mode) as f:
		return f.read()


def _subject(common_name):
	return x509.Name([
		x509.NameAttribute(NameOID.COMMON_NAME, common_name),
		x509.NameAttribute(NameOID.ORGANIZATION_NAME, frappe.db.get_default("company") or "POS Next"),
	])


def _build_certificate(subject, public_key, signing_key, issuer=None):
	now = datetime.now(timezone.utc)
	builder = (
		x509.CertificateBuilder()
		.subject_name(subject)
		.issuer_name(issuer or subject)
		.public_key(public_key)
		.serial_number(x509.random_serial_number())
		.not_valid_before(now - timedelta(days=1))
		.not_valid_after(now + CERT_VALIDITY)
	)
	if not issuer:
		builder = builder.add_extension(
			x509.BasicConstraints(ca=True, path_length=0), critical=True
		).add_extension(
			x509.KeyUsage(
				digital_signature=True, key_cert_sign=True, crl_sign=True,
				content_commitment=False, key_encipherment=False, data_encipherment=False,
				key_agreement=False, encipher_only=False, decipher_only=False,
			),
			critical=True,
		)
	return builder.sign(signing_key, hashes.SHA256())


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------

@frappe.whitelist(allow_guest=True)
def get_certificate():
	"""Return the public certificate PEM text for QZ Tray signing."""
	return _read(_cert_path())


@frappe.whitelist()
def get_certificate_download():
	"""Return the certificate PEM and company name for download."""
	return {"pem": _read(_cert_path()), "company": frappe.db.get_default("company") or ""}


@frappe.whitelist()
def issue_register_certificate(public_key):
	server_key = serialization.load_pem_private_key(_read(_key_path(), "rb"), password=None)
	server_cert = x509.load_pem_x509_certificate(_read(_cert_path(), "rb"))
	register_key = serialization.load_der_public_key(base64.b64decode(public_key))
	cert = _build_certificate(
		_subject(f"BrockiPOS {frappe.session.user}"), register_key, server_key, issuer=server_cert.subject
	)
	return cert.public_bytes(serialization.Encoding.PEM).decode("utf-8")


@frappe.whitelist()
def setup_qz_certificate():
	"""Generate a self-signed certificate + private key for QZ Tray signing.

	System Manager only. Skips generation if both files already exist.
	Returns the path to the certificate file so the admin can download
	and import it into QZ Tray on each POS machine.
	"""
	if "System Manager" not in frappe.get_roles():
		frappe.throw(_("Only System Managers can set up QZ certificates."), frappe.PermissionError)

	cert_path = _cert_path()
	key_path = _key_path()

	if os.path.exists(cert_path) and os.path.exists(key_path):
		return {
			"status": "exists",
			"message": _("QZ certificate already exists."),
			"cert_path": cert_path,
		}

	os.makedirs(_qz_dir(), exist_ok=True)

	key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
	with open(key_path, "wb") as f:
		f.write(key.private_bytes(
			encoding=serialization.Encoding.PEM,
			format=serialization.PrivateFormat.PKCS8,
			encryption_algorithm=serialization.NoEncryption(),
		))
	os.chmod(key_path, 0o600)

	cert = _build_certificate(_subject("POS Next QZ Tray Signing"), key.public_key(), key)
	with open(cert_path, "wb") as f:
		f.write(cert.public_bytes(serialization.Encoding.PEM))

	frappe.msgprint(
		_("QZ Tray certificate generated successfully.<br><br>"
		  "Download the certificate from POS Settings and import it into "
		  "QZ Tray on each POS machine, then restart QZ Tray."),
		title=_("QZ Certificate Ready"),
		indicator="green",
	)

	return {
		"status": "created",
		"message": _("QZ certificate generated successfully."),
		"cert_path": cert_path,
	}
