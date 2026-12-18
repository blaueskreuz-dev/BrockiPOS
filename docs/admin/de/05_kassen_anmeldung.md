# Kassen-Anmeldung

Die Kassen haben keine Tastatur. Kassen-Benutzer melden sich darum mit einem Zahlenfeld an: Brocki antippen, bei mehreren Kassen die Kasse antippen, 6-stelliges Passwort eintippen. Die Kasse merkt sich die letzte Auswahl.

## Einen Kassen-Benutzer einrichten

1. Benutzer anlegen, z. B. "Kasse Wil 1". Der volle Name erscheint als Kasse auf dem Anmeldebildschirm.
2. Passwort: genau 6 Ziffern.
3. Rolle "Brocki Touch Login" geben, zusätzlich zu den Kassen-Rollen.
4. Im Verkaufsstellen-Profil unter "Anwendbar für Benutzer" eintragen.
5. Im Benutzer unter "Einstellungen" im Feld "Restrict IP" die IP-Adresse(n) des Standorts eintragen.

Hat eine Brocki nur einen Kassen-Benutzer, entfällt die Auswahl der Kasse.

Admins und Brocki-Benutzer bekommen die Rolle nicht. Sie melden sich mit "Mit Benutzername anmelden" an.

## Sicherheit

Ein 6-stelliges Passwort ist kurz. Es ist nur vertretbar, weil:

- die Kassen-Benutzer nur in der Kasse arbeiten und keinen Zugang zum Desk haben,
- die Anmeldung nach wenigen Fehlversuchen gesperrt wird (Systemeinstellungen: "Allow Consecutive Login Attempts", z. B. 5, und "Allow Login After Fail", z. B. 300 Sekunden),
- der Benutzer nur aus dem Netz des Standorts anmelden kann ("Restrict IP").

Ist in den Systemeinstellungen eine Passwort-Richtlinie aktiv, lehnt ERPNext ein 6-stelliges Passwort beim Speichern ab. Die minimale Passwortstärke muss dafür tief genug sein.

Ohne weitere Einstellung zeigt der Anmeldebildschirm die Standorte und Kassen jedem, der die Seite aufruft. Mit `brocki_login_ips` in der `site_config.json` erscheinen sie nur in den Netzen der Brockis, z. B.:

```json
"brocki_login_ips": ["203.0.113.10", "198.51.100."]
```

Überall sonst erscheint nur die Anmeldung mit Benutzername.
