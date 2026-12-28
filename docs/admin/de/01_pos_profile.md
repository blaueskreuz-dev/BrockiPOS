# Verkaufsstellen-Profil

Ein Verkaufsstellen-Profil pro Standort. Alle Kassen des Standorts teilen es.

| Feld | Was es bewirkt |
|---|---|
| Firma | Name und MWST-Nummer auf dem Bon. |
| Kunde | Jeder Verkauf wird auf diesen Kunden gebucht. Pflichtfeld. |
| Anschrift des Unternehmens | Adresse auf dem Bon. |
| Bon-Logo (SVG) | Logo auf dem Bon. Leer druckt das Blaues-Kreuz-Logo. |
| PIN Weitere Funktionen | 4 Ziffern, die an der Kasse für "Weitere Funktionen" eingegeben werden. Leer öffnet sie ohne PIN. Eine Änderung gilt, sobald der POS neu geladen wird. |
| Anwendbar für Benutzer | Kassen-Logins, die hier eine Schicht eröffnen können. |
| Zahlungsarten | Zahlungsarten beim Bezahlen. Retouren werden mit der Standard-Zahlungsart ausbezahlt. "Restbetrag vorausfüllen" füllt den offenen Betrag ein. |
| Artikelgruppen | Kategorien im POS, mit ihren Untergruppen. |
| Spesenartikel | Artikel für Spesenauszahlungen. Gehört in eine eigene Artikelgruppe, die nicht im Profil ist. Leer blendet die Auszahlungstaste aus. |
| Kassendifferenzkonto | Konto für die Differenz zwischen gezähltem und erwartetem Betrag beim Buchen des Schichtabschlusses. Ohne Konto lässt sich ein Schichtabschluss mit Differenz nicht buchen. |
| Steuern und Gebühren | Steuervorlage. |
| Allow Delete Draft Invoices | Löscht übrig gebliebene Entwürfe beim Schichtabschluss. |
