<!-- SPDX-License-Identifier: AGPL-3.0-or-later -->

# Téléchargements factices des E2E

Monté en lecture seule dans `e2e-app` sur `/media/downloads` (`compose.dev.yml`) :
le faux qBittorrent range les livres audio sous `/downloads/audiobooks`, et
l'import dans BookOrbit (#511) lit `audiobooks/audio-1.m4b` (octets aléatoires)
par la correspondance `/downloads` → `/media/downloads`.
