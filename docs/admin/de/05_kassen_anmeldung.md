# Kassen-Anmeldung

Die Kassen haben keine Tastatur. Kassen-Benutzer melden sich darum mit einem Zahlenfeld an: Brocki antippen, bei mehreren Kassen die Kasse antippen, 4-stelliges Passwort eintippen. Die Kasse merkt sich die letzte Auswahl.

## Einen Kassen-Benutzer einrichten

1. Benutzer anlegen, z. B. "Kasse Wil 1". Der volle Name erscheint als Kasse auf dem Anmeldebildschirm.
2. Passwort: genau 4 Ziffern. Für Benutzer mit der Rolle "Brocki Touch Login" gilt die Passwort-Richtlinie von ERPNext nicht, stattdessen prüft BrockiPOS, dass es genau 4 Ziffern sind. Vermeidet trotzdem Folgen wie `1234` oder `0000`.
3. Rolle "Brocki Touch Login" geben, zusätzlich zu den Kassen-Rollen.
4. Im Verkaufsstellen-Profil unter "Anwendbar für Benutzer" eintragen.
5. **Pflicht:** Im Benutzer unter "Einstellungen" im Feld "Restrict IP" die IP-Adresse(n) des Standorts eintragen. Fehlt der Eintrag, weist ERPNext beim Speichern des Passworts darauf hin.

Hat eine Brocki nur einen Kassen-Benutzer, entfällt die Auswahl der Kasse.

Admins und Brocki-Benutzer bekommen die Rolle nicht. Sie melden sich mit "Mit Benutzername anmelden" an.

## Sicherheit

Ein 4-stelliges Passwort hat nur 10'000 Möglichkeiten. Es ist nur vertretbar, weil:

- die Kassen-Benutzer nur in der Kasse arbeiten und keinen Zugang zum Desk haben,
- die Anmeldung nach wenigen Fehlversuchen gesperrt wird (Systemeinstellungen: "Allow Consecutive Login Attempts", z. B. 5, und "Allow Login After Fail", z. B. 300 Sekunden),
- der Benutzer nur aus dem Netz des Standorts anmelden kann ("Restrict IP"). Von aussen ist eine Anmeldung damit gar nicht möglich, auch mit richtigem Passwort nicht.

Ohne "Restrict IP" könnte jemand von aussen die 10'000 Möglichkeiten durchprobieren. Mit der Login-Sperre dauert das zwar lange, ist aber möglich. Darum ist "Restrict IP" für Kassen-Benutzer Pflicht.

Die Passwort-Richtlinie in den Systemeinstellungen gilt für alle anderen Benutzer unverändert. Die minimale Passwortstärke kann wieder auf den gewünschten Wert, z. B. 3.

Ohne weitere Einstellung zeigt der Anmeldebildschirm die Standorte und Kassen jedem, der die Seite aufruft. Mit `brocki_login_ips` in der `site_config.json` erscheinen sie nur in den Netzen der Brockis, z. B.:

```json
"brocki_login_ips": ["203.0.113.10", "198.51.100."]
```

Überall sonst erscheint nur die Anmeldung mit Benutzername.
