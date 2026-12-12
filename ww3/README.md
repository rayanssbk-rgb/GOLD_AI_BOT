# « Et si une troisième guerre mondiale se déclenchait ? » — TikTok 40 s

Scénario **hypothétique** au format documentaire : vertical 9:16, 2160 × 3840 (4K natif), 30 i/s, H.264, 40 s.
La seule piste audio est la voix **Mark** (ElevenLabs). Il n'y a ni musique, ni bruitage, ni ambiance.

## Contenu du dossier

| Élément | Emplacement |
|---|---|
| Vidéo finale | `video/troisieme-guerre-mondiale-4k.mp4` |
| Voix ElevenLabs (prise retenue, brute) | `audio/priseC_s7.mp3` + minutage `audio/priseC_s7_alignement.json` |
| Voix finale (décalée de 0,3 s, normalisée à −14 LUFS) | `audio/voix_mark_finale.wav` |
| Sous-titres | `sous-titres/sous-titres.srt` (+ `le-sommet-3d/src/ww3_captions.json` pour l'incrustation) |
| Texte de la narration | `texte.txt` |
| Ressources visuelles | `ressources/` (textures du globe, carte du monde, photos et crédits) |
| Code du montage | `code/` (copie) ; la version active est dans `le-sommet-3d/src/TroisiemeGuerre.tsx` et `Drapeaux.tsx` |
| Scripts | `scripts/voix.py` (voix et contrôle Whisper), `scripts/sous_titres.py`, `scripts/carte.mjs` (frontières) |

## Refaire la vidéo

```bash
# 1. Voix Mark (clé lue dans ELEVENLABS_API_KEY, jamais écrite dans le code)
cd ww3 && TAG=C SEEDS=7 python3 scripts/voix.py
# 2. Sous-titres
python3 scripts/sous_titres.py audio/priseC_s7_alignement.json 0.3 ../le-sommet-3d/src/ww3_captions.json sous-titres/sous-titres.srt
# 3. Image (Remotion, 1440x2560 rendu à l'échelle 1,5 = 2160x3840)
cd ../le-sommet-3d && npx remotion render src/index.ts TroisiemeGuerre sortie.mp4 --scale=1.5
# 4. Son : uniquement la voix
ffmpeg -i ../ww3/audio/priseC_s7.mp3 -af "adelay=300:all=1,apad,loudnorm=I=-14:TP=-1.5" -t 40 voix.wav
```

## Découpage

| Temps | Séquence | Contenu |
|---|---|---|
| 0–5 s | Introduction | Terre de nuit vue de l'espace, zoom, frontières qui se dessinent, « SCÉNARIO FICTIF » |
| 5–13 s | Grandes puissances | États-Unis, OTAN (32 membres, article 5), Russie et Chine |
| 13–21 s | Europe | Ukraine, Pologne, Allemagne, France et Royaume-Uni (puissances nucléaires) |
| 21–28 s | Asie | Chine, Taïwan (puces avancées), Japon et Corée du Sud (alliés des États-Unis), Inde |
| 28–35 s | Conséquences | Marchés, commerce, routes maritimes, transport aérien, métropoles, civils (la ville s'éteint) |
| 35–40 s | Conclusion | Recul sur la Terre, question finale, appel au commentaire |

## Faits affichés et sources

- **OTAN, 32 membres, article 5 :** traité de l'Atlantique Nord (1949). La Suède est le 32ᵉ membre depuis mars 2024.
- **Partenariat Russie–Chine « sans limites » :** déclaration commune du 4 février 2022.
- **Invasion russe à grande échelle de l'Ukraine :** depuis le 24 février 2022.
- **France et Royaume-Uni :** les deux puissances nucléaires européennes de l'OTAN.
- **Taïwan, plus de 90 % des puces les plus avancées :** rapport BCG / SIA, 2021 (capacités sous 10 nm).
- **Alliances :** traité de défense mutuelle États-Unis–Corée du Sud (1953) et traité de sécurité États-Unis–Japon (1960).
- **Inde, pays le plus peuplé du monde :** ONU, 2023.
- **80 % du commerce mondial (en volume) passe par la mer :** CNUCED.
- **8,2 milliards d'humains :** ONU, *World Population Prospects*, 2025.

## Cartes et drapeaux

- **Frontières :** Natural Earth 1:50m (domaine public), via le paquet npm `world-atlas`. Natural Earth trace la Crimée dans la Russie (situation de fait). Le script `scripts/carte.mjs` la rattache à l'Ukraine, comme le reconnaissent l'ONU (résolution 68/262) et la France.
- **Drapeaux :** dessinés en SVG d'après leurs spécifications officielles de proportions, de couleurs et d'étoiles (`le-sommet-3d/src/Drapeaux.tsx`). Taïwan et l'OTAN n'ont qu'une étiquette, sans drapeau ni emblème.

## Crédits images

- **Globe :**
  - *Blue Marble* (NASA, domaine public), via le paquet `basemap-data`.
  - *Black Marble*, lumières nocturnes (NASA, domaine public), via le paquet npm `three-globe`.
  - Champ d'étoiles, via le paquet npm `three-globe`.
- **Photos Wikimedia Commons :**
  - `bourse.jpg` : *Frankfurt Stock Exchange (Ank Kumar) 02*, Ank Kumar, CC BY-SA 4.0.
  - `port.jpg` : *Aerial image of the Eurogate and Burchardkai container terminals*, Carsten Steger, CC BY-SA 4.0.
  - `cargo.jpg` : *Container ship in Koper 2013*, Martin Dörsch, CC0.
  - `avions.jpg` : *Airplanes inbound to Schiphol runway 06 during sundown*, Magnus Bäck, domaine public.
  - `ville.jpg` : *Night in Toronto (Unsplash)*, Al x alx_andru, CC0.
  
Les licences CC BY-SA demandent de citer l'auteur. Mettez ces crédits dans la description TikTok ou en commentaire épinglé.

La photo de foule prévue n'a pas pu être téléchargée (Wikimedia limitait les requêtes). Le plan « populations civiles » réutilise donc la photo de Toronto la nuit, avec des lumières qui s'éteignent.
