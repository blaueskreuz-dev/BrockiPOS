import os

from cryptography import x509
from cryptography.hazmat.primitives import serialization

from pos_next.api.qz import _build_certificate, _cert_path, _key_path


def execute():
	if not (os.path.exists(_cert_path()) and os.path.exists(_key_path())):
		return

	with open(_cert_path(), "rb") as f:
		cert = x509.load_pem_x509_certificate(f.read())
	try:
		if cert.extensions.get_extension_for_class(x509.BasicConstraints).value.ca:
			return
	except x509.ExtensionNotFound:
		pass

	with open(_key_path(), "rb") as f:
		key = serialization.load_pem_private_key(f.read(), password=None)
	new_cert = _build_certificate(cert.subject, key.public_key(), key)
	with open(_cert_path(), "wb") as f:
		f.write(new_cert.public_bytes(serialization.Encoding.PEM))
