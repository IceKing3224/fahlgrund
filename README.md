# Fahlgrund

Düsteres 3D-Fantasy-Survival-Spiel im Browser, allein oder zu viert im Online-Koop.

**Spielen:** https://iceking3224.github.io/fahlgrund/

## Die Welt
Vom Tal führen Wege ins Faulmoor, auf den Frostkamm und in die Glutöde. Jede Gegend hat eigene Tiere, Materialien und Gefahren.
Fünf Höhlen und Dungeons mit Bossen: Wurzelhöhle, Gruft der Wächter, Versunkener Tempel, Eisschlund und Glutschmiede.

Wer der Glut in der Kapelle die Trophäen der Bosse bringt, hält länger im Fahl durch. Nach der Toten Esche weicht der Fahl am Tag und steigt in der Nacht wieder. Nachts können Angreifer das eigene Haus überfallen und Wände einreißen; Dornenwälle halten sie auf, Holz bessert Schäden aus.

Wer kämpft, sammelt und Orte entdeckt, steigt auf und verteilt Punkte auf Fertigkeiten in Kampf, Jagd und Überleben (Taste K). Vier Überlebende warten auf Rettung; mit einem eigenen Lager unter einem Dach ziehen sie ein und bringen neue Rezepte mit. Felder tragen Flachs und Beeren, Rucksäcke vergrößern den Beutel auf bis zu 48 Plätze.

Zwischen eigenen Feuern kann man schnell reisen, nur nicht in den Fahl.
Rüstungen gibt es in Stufen, leicht oder schwer. Drei Teile derselben Art geben einen Bonus.
Im Kampf: linke Maustaste schlägt, rechte Maustaste blockt, im richtigen Moment geblockt ist es eine Parade.

## Gemeinsam spielen
1. Der Gastgeber wählt im Titelbild „Gemeinsam spielen“ und dann „Meine Welt öffnen“.
2. Er schickt den Einladungslink oder den fünfstelligen Code weiter.
3. Mitspieler öffnen den Link, erstellen ihre Figur und treten bei. Ein Konto braucht niemand.

Die Welt läuft im Browser des Gastgebers und wird dort gespeichert. Sie ist offen, solange er spielt.

## Technik
Reine statische Seite ohne Build: three.js für die Darstellung, WebRTC über PeerJS für den Koop (`js/net.js`).
Den Verbindungsaufbau vermittelt der öffentliche PeerJS-Server, danach reden die Browser direkt miteinander.
Modelle, Texturen, Musik (`snd/*.mp3`) und Geräusche (`snd/fx.flac`) sind selbst berechnet, ohne fremde Aufnahmen.
Lizenzen der Bibliotheken und Schriften: `vendor/LIZENZEN.txt`.

Lokal starten: `python3 -m http.server` in diesem Ordner, dann http://localhost:8000 öffnen.
