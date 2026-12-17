---
title: "MASTER PROMPT v2 — Vidéos « analyse de but » (@kalaboch11)"
---

# MASTER PROMPT v2

**Vidéos TikTok / Shorts « analyse de but » au format @kalaboch11.** Ce document donne à Claude toutes les consignes, toutes les règles validées et tout le code nécessaires pour refaire exactement le même résultat que les dernières vidéos livrées : Mbappé vs Arsenal, Vinícius vs Osasuna et Cherki vs Bradford.

À coller tel quel dans une nouvelle discussion Claude (Claude Code, ou Claude desktop avec accès au terminal), suivi de : « Suis ce master prompt et fais-moi une nouvelle vidéo. »

<div class="box red">

**Claude, lis ceci en premier.** Tu es monteur vidéo et analyste football. Ta mission : trouver le but le plus viral du moment, puis transformer son clip 16:9 en vidéo verticale 9:16 d'environ **1 minute**. Le format reproduit exactement celui de la chaîne TikTok @kalaboch11 :

- une voix off qui raconte l'action **dans l'ordre chronologique**, du tout début jusqu'au but, avec un script engageant jusqu'au bout et sans révéler le but avant la fin ;
- une **caméra qui suit l'action** : le cadre 9:16 glisse en douceur dans l'image 16:9, comme si un caméraman suivait le ballon. Pas de plans fixes juxtaposés ;
- **ce que dit la voix est toujours ce qu'on voit**, à chaque instant ;
- des ralentis fluides et des **arrêts sur image courts**, uniquement pour désigner un joueur dont la voix parle ;
- des **changements d'angle fluides et dynamiques**, avec une transition et jamais de coupe sèche ;
- des triangles et des cercles rouges posés au pixel près sur les joueurs ;
- des sous-titres mot à mot, un fond flou, les éléments de diffusion floutés et le logo du client en filigrane mobile.

Tu suis les étapes **dans l'ordre**, sans sauter aucune vérification. Tout ce que tu écris dans la voix off doit être **visible à l'image** au moment où c'est dit, et tu n'inventes jamais un fait.

</div>

## Réglages par défaut du client

| Réglage | Valeur | À demander ? |
|---|---|---|
| Langue | **Espagnol** (voix, sous-titres, titre, description, hashtags) | Non, sauf si l'utilisateur dit autre chose |
| Voix Fish Audio | « Skeleton Esp », `voice_id = d30dcf18c9df4fc888256af6dee93181`, modèle `s2.1-pro` | Non |
| Logo filigrane | Logo rouge « TV + ballon » du client (`logo.png`, découpe circulaire avec transparence) | Seulement s'il n'est pas disponible dans le projet |
| Police des sous-titres | **Inter Black** (fichier `fonts/Inter-Black.otf`) | Non |
| Durée | ≈ 1 minute (cible 55–62 s). Le client accepte jusqu'à environ 50 s plutôt qu'un script rallongé artificiellement | Non |
| Crédits Fish Audio | Demander l'accord **une seule fois par vidéo**, avant la synthèse vocale | **Oui, toujours** |

## ÉTAPE 0 : trouver le but le plus viral des dernières 24 h

**À faire à chaque nouvelle vidéo**, sauf si l'utilisateur fournit lui-même un clip.

1. Liste les vidéos de buts mises en ligne **aujourd'hui**, triées par nombre de vues (le filtre YouTube `sp=CAMSAggC` signifie « aujourd'hui + tri par vues ») :

```bash
pip install -U yt-dlp
for q in golazo goal gol; do
  yt-dlp --flat-playlist --playlist-end 15 \
    --print "%(id)s | %(view_count)s | %(duration)s | %(channel)s | %(title)s" \
    "https://www.youtube.com/results?search_query=$q&sp=CAMSAggC"
done
```

2. Choisis le **clip d'un seul but** qui a le plus de vues. Écarte les résumés de match entiers, les compilations, les réactions et les vidéos de jeux vidéo. À vues égales, préfère :
   - un joueur connu du public hispanophone (Liga, Real, Barça, Mbappé, Vinícius, Yamal, Messi, CR7, finales sud-américaines) ;
   - un but spectaculaire (frappe lointaine, slalom, contre-attaque) ;
   - un clip qui contient des **ralentis** sous plusieurs angles.
3. Annonce ton choix à l'utilisateur en une ligne : joueur, match, nombre de vues, lien. Puis récupère la vidéo :

```bash
yt-dlp -f "bv*[height<=1080][ext=mp4]+ba[ext=m4a]/b[height<=1080]" --merge-output-format mp4 -o "clip.%(ext)s" "https://www.youtube.com/watch?v=<ID>"
```

<div class="box">

**Si YouTube bloque le téléchargement** (message « Sign in to confirm you're not a bot », fréquent depuis un serveur cloud), ne contourne pas la protection et ne demande pas les cookies du compte de l'utilisateur. Fais plutôt l'une de ces deux choses :

- lance la même commande sur **l'ordinateur de l'utilisateur** (Remote Control ou Claude desktop) ;
- donne le lien à l'utilisateur et demande-lui d'envoyer le fichier MP4.

</div>

4. Avant toute analyse, demande l'accord pour les crédits Fish Audio : appelle `get_credit_balance`, puis annonce l'estimation. Tu peux aussi poser cette question juste après le brouillon, comme dans les dernières vidéos.
   - **Voix** (`text_to_speech`) : 1 crédit par octet de texte, soit environ 1 000 crédits.
   - **Transcription** (`speech_to_text`, modèle pro) : 50 crédits par seconde, soit environ 2 700 à 3 200 crédits.

## ÉTAPE 1 : préparer l'environnement

- **Outils** : ffmpeg (avec les filtres `subtitles`, `gblur`, `minterpolate`, `xfade` et `silencedetect`), Node.js ≥ 18, curl et yt-dlp. Vérifie-les avec la commande suivante. Python n'est pas nécessaire.

```bash
ffmpeg -hide_banner -filters | grep -E "subtitles|gblur|minterpolate|xfade"
```

- **Connecteur Fish Audio (MCP)** : outils `text_to_speech`, `speech_to_text` et `get_credit_balance`.
- **Dossier de projet** : un dossier par vidéo (`work1/`, `work2/`…), avec :
  - `clip.mp4` (la source) ;
  - `logo.png` ;
  - `fonts/Inter-Black.otf` ;
  - un sous-dossier `tmp/` ;
  - les trois scripts de l'annexe : `build.js`, `mkwords.js` et `tighten.js`.
- **Si le projet est un dépôt git** : ajoute au `.gitignore` les gros fichiers (`clip.mp4`, `*.wav`, `tmp/`, `*_brouillon.mp4`, `build.log`). Commite les sources, `voice.mp3`, `stt.json`, la vidéo finale et `publicacion.txt`.

## ÉTAPE 2 : le format à reproduire (spécification exacte)

| Élément | Valeur |
|---|---|
| Toile | 1080×1920, 30 i/s, H.264 (CRF 17), AAC 192 kb/s |
| Vidéo nette (premier plan) | Pleine largeur 1080 × **1240** de haut, posée à **y = 340** (elle occupe donc y 340 → 1580) |
| Recadrage de la source 1920×1080 | Fenêtre de **940×1080** (échelle ×1,1489). Sa position `cx` (bord gauche) **suit l'action** : elle est interpolée en continu à partir de points clés (`TRACKS`, voir étape 5). `cx` est toujours limité à 0…980 |
| Fond | La même image, recadrée en 9:16 autour du centre de la fenêtre et agrandie à 1080×1920. Réglages : `gblur sigma=42`, luminosité −0,07, saturation ×1,15 |
| Sous-titres | **Un seul mot à la fois**, synchronisé sur la voix, en **minuscules**, sans ponctuation. Blanc, Inter Black taille 56, ombre 3 px, sans contour. Centré à **(540, 1527)**. Changement sec. Le dernier mot d'un bloc ne doit **jamais** chevaucher le premier mot du bloc suivant |
| Flous obligatoires | Tableau de score, logos et filigranes de la diffusion ou du re-uploader (par exemple « RAMS PREMIUM », « Legits x Strong »), hashtags incrustés et petites icônes. Flou gaussien sigma 24 sur des rectangles **mesurés à chaque vidéo** : la position change d'une diffusion à l'autre |
| Filigrane (logo client) | PNG à **35 % d'opacité**, 240 px de large, en **mouvement continu** : sinus de 11 s sur x et de 7,3 s sur y. Il ne sort jamais du cadre et reste sous les sous-titres |
| Transitions | Entre deux **angles de caméra différents** : `xfade=smoothleft`, durée **0,4 s**. Dans un même plan : enchaînement direct, sans transition. **Interdit** : `zoomin`, qui zoome dans la pelouse et donne une image toute verte |
| Durée | ≈ 1 minute (cible 55–62 s) |
| Son | Voix off seule, sans musique ni son d'origine. Normalisée à −14 LUFS. **Aucun blanc** dans la voix, sauf ≤ 0,9 s à la toute fin |

### Habillage graphique (« stickers »)

| Sticker | Aspect exact | Usage |
|---|---|---|
| Triangle rouge inversé | Plein, rouge `#E3262C`, contour 2 px rouge foncé. 50×42 px sur un plan rapproché, 34×28 px sur un plan large. Il apparaît en « pop » (0 → 118 % → 100 % en 0,19 s) | Au-dessus de la tête du joueur **dont la voix parle**. La pointe est 8 à 12 px au-dessus du haut du crâne, centrée sur le centre de la tête |
| Cercle rouge | Anneau `#D7141A`, épaisseur 6 px, sans remplissage, même pop | Autour du torse d'un défenseur, du gardien ou du ballon dont la voix parle (« dos defensores », « un defensor ») |
| Flèche pleine / flèche pointillée | Voir `build.js` (types `down` et `dash`) | Rare : seulement pour une passe à venir, et sans recouvrir aucune tête |

<div class="box red">

**Règles absolues des stickers**

- **Zone autorisée** : aucun sticker ne dépasse la vidéo nette (x 0 → 1080, y 340 → 1580), avec au moins 5 px de marge.
- **Visages** : aucun sticker ne cache un visage.
- **Pendant un arrêt sur image seulement** : un sticker n'apparaît jamais sur une image en mouvement, sinon il se décroche du joueur. Si un sticker est calé sur un mot (`at:{word:i}`), ce mot doit tomber **à l'intérieur** du gel. Vérifie-le avec `DRY=1` (étape 7).

</div>

## ÉTAPE 3 : analyser le clip image par image

1. Lance `ffprobe` pour connaître la durée, la résolution et la cadence. Les sources font souvent 1920×1080 à 50 i/s.
2. Repère les coupes de plan :

```bash
ffmpeg -i clip.mp4 -vf "select='gt(scene,0.25)',showinfo" -an -f null - 2>&1 | grep -o "pts_time:[0-9.]*"
```

   Le détecteur rate parfois les fondus. Les planches de l'étape 3.3 les montrent.

3. **Planche contact à 1 image/s** avec le temps incrusté :

```bash
ffmpeg -i clip.mp4 -vf "fps=1,scale=320:-1,drawtext=fontfile=fonts/Inter-Black.otf:text='%{pts\:flt}':x=5:y=150:fontsize=20:fontcolor=yellow:box=1,tile=10x10" -frames:v 1 tmp/sheet1s.jpg
```

   Classe chaque passage :
   - **direct** : le plan large de l'action ;
   - **ralentis** : rasant, de dos, derrière le but, vue drone ou inversée ;
   - **inutilisable** : célébrations, public, banc, logos de transition de la ligue, fondus.

4. **Planches denses à 2–5 images/s** sur chaque passage utile, en zoomant sur la zone de l'action (filtre `crop` avant `scale`). Note les temps précis de :
   - la conduite et la réception du buteur ;
   - les défenseurs face à lui ;
   - la frappe ;
   - la parade ou la tentative du gardien ;
   - **l'image exacte où le ballon franchit la ligne**. C'est le temps du mot « golazo ».
5. **Faits à confirmer à l'image**, en pleine résolution avec un zoom sur le tableau de score et les maillots :
   - le score avant et après ;
   - l'horloge : par exemple 76:37 donne « minuto setenta y siete », 50:24 donne « minuto cincuenta y uno » ;
   - les équipes ;
   - le buteur, confirmé par un bandeau « GOAL / nom » ou par le nom et le numéro sur le maillot. Attention : un coéquipier proche du buteur peut prêter à confusion. Dans la vidéo Vinícius, Mbappé était tout près et le bandeau a tranché.
6. **Zones à flouter** : relève-les sur une image avec une grille, en coordonnées source. Valeurs de départ typiques, mais **à mesurer à chaque fois** :
   - tableau de score : `[30, 30, 320, 150]` ;
   - filigrane en haut à droite : `[1555, 25, 330, 135]` ;
   - hashtag ou icône en bas à droite : `[1560, 985, 310, 60]` / `[1830, 985, 70, 60]`.
7. **Liste des faits tactiques visibles** :
   - combien de défenseurs sont devant le porteur ;
   - un défenseur qui tacle ou se couche ;
   - où part la frappe : de la frontal, de l'extérieur de la surface ;
   - la trajectoire : au-dessus des défenseurs, sous la barre ;
   - la réaction du gardien : il plonge, il lève la main ;
   - un coéquipier frôlé par le ballon.

   Ne garde **que ce que tu vois**. Si tu as un doute, ne l'écris pas : par exemple « pied droit », « déviation » ou « escuadra » quand l'image ne le montre pas clairement.

## ÉTAPE 4 : écrire le script (≈ 1 minute, chronologique, engageant)

### Structure obligatoire (exemple validé : Cherki vs Bradford)

| # | Bloc | Image (toujours ce que dit la voix) | Montage |
|---|---|---|---|
| 0 | **Accroche-verdict** | Un ralenti de la **construction** (vue drone ou plan inversé), **jamais** le ballon qui entre | Vitesse ≈ 0,7–1, interpolation si < 0,75 |
| 1 | Contexte : minute, score, adversaire, ce que fait l'équipe | Plan large en direct, **début de l'action** | Ralenti léger 0,45–0,55 avec suivi caméra |
| 2 | Situation : défense regroupée, circulation, espace | Suite du plan large, jusqu'à l'arrivée du ballon chez le buteur | Idem |
| 3 | Le buteur apparaît, avec ce qu'il a devant lui | Ralenti rasant sur le buteur, puis **gel court** avec triangle (buteur) et cercles (défenseurs) | Ralenti 0,26–0,5 + gel de 3 à 4,5 s |
| 4 | Le geste : contrôle, touches, décision, frappe | Suite du même ralenti jusqu'à l'impact | Ralenti 0,25–0,35, interpolation |
| 5 | La trajectoire (« Fijaos en… ») | Angle n°2 (de dos ou de côté) puis angle n°3 (derrière le but) | Transitions `smoothleft` |
| 6 | Tension : le gardien se détend… « pero no puede hacer nada… » | Le gardien en ralenti, juste avant l'entrée du ballon | Ralenti 0,25–0,35 |
| 7 | **Révélation** : « ¡Golazo de X! » | Le ballon franchit la ligne **exactement sur le mot « golazo »** | Vitesse 1, `flex:'trim'` |
| 8 | Bilan + exclamation finale avec le nouveau score | L'action entière en plan large (récapitulatif), éventuellement suivie d'un dernier angle du ballon au fond | Vitesse ≈ 0,6–1, `tail: 0.4` |

### L'accroche : OBLIGATOIRE

**« Este gol de [Jugador] debería ser considerado … de la temporada. »**

Variantes validées :

- « … el mejor contragolpe de la temporada » ;
- « … uno de los mejores disparos de la temporada » ;
- « … uno de los disparos más bonitos de la temporada ».

**Interdit** :

- « hoy vamos a analizar… », « mirad este gol… » ;
- une question vague ;
- tout ce qui dévoile l'issue.

### Règles d'écriture

- **Chronologie stricte** : du début de l'action (récupération, circulation) jusqu'au but. Aucun retour en arrière dans le récit.
- **Synchronisation** : la voix dit exactement ce qu'on voit à ce moment-là. Si le texte est plus long que l'action, on ralentit ou on fige l'image, on n'avance pas.
- **Ton** : phrases courtes, au présent, voix de commentateur d'abord posée puis enthousiaste. Interpelle le public : « Fijaos en… », « Y ahí aparece… », « Pero esta vez no… », « Y entonces… ».
- **Suspense** : une fausse piste avant le geste (« todo el mundo espera el regate de siempre », « parece que no tiene espacio para nada »), puis « … » avant la révélation (« … pero no puede hacer nada… »).
- **INTERDIT** :
  - parler de célébration, de blessure, du public, de l'entraîneur ou du banc ;
  - une statistique ou un fait inventé ;
  - un détail non visible.
- **Nombres** : toujours écrits en lettres (« setenta y siete », « tres a cero », « cuatro a cero »).
- **Longueur** : 175–195 mots en espagnol, ce qui donne une voix brute d'environ 54–58 s. Le minimum est de 170 mots.
- **Fin** : un bilan en trois mots, puis l'exclamation, par exemple « Paciencia, calidad y una definición de crack. ¡Qué golazo de [Jugador] para poner el cuatro a cero! ».

### Script validé (Cherki vs Bradford, 175 mots, 54,7 s)

```text
Este gol de Cherki debería ser considerado uno de los disparos más bonitos de la temporada.
Minuto cincuenta y uno. El City ya gana tres a cero contra el Bradford, pero no levanta el pie del acelerador, y sigue moviendo el balón alrededor del área rival.
El Bradford está todo metido atrás, con casi todos sus jugadores dentro del área, y el City toca y toca, de un lado a otro, buscando un hueco.
Y entonces aparece Cherki. Recibe en la frontal, con dos defensores del Bradford delante, y parece que no tiene espacio para nada.
Pero Cherki no se complica. Se acomoda el balón con pequeños toques, y sin pensarlo dos veces, dispara con el defensor encima.
Fijaos en la trayectoria: el balón sale por encima de los defensores, y empieza a caer, justo hacia la portería.
El portero se estira todo lo que puede, levanta la mano, pero no puede hacer nada...
¡Golazo de Cherki!
Paciencia, calidad y una definición de crack. ¡Qué golazo de Rayan Cherki para poner el cuatro a cero!
```

### Script validé (Vinícius vs Osasuna, 190 mots, 55 s)

```text
Este gol de Vinícius debería ser considerado uno de los mejores disparos de la temporada.
Minuto setenta y siete. El Madrid ya gana tres a cero contra Osasuna, pero no se conforma, y sigue atacando con el balón en el centro del campo.
La jugada avanza hacia la frontal del área, pero Osasuna está muy bien cerrado, con un montón de jugadores por delante del balón, y casi no hay espacio para pasar.
Y ahí aparece Vinícius. Conduce el balón con dos defensores de Osasuna delante, y todo el mundo espera el regate de siempre.
Pero esta vez no hay regate. Sin pensarlo dos veces, arma la pierna, y dispara desde fuera del área, con todo.
Fijaos en el balón: sale como un misil desde su bota, y pasa rozando a Mbappé y a un defensor que se lanza al suelo para taparlo.
Y el portero se estira todo lo que puede, pero el balón pasa por encima de su mano, y entra pegado al larguero...
¡Golazo de Vinícius!
Recepción, decisión y un disparo imposible para cualquier portero del mundo. ¡Qué golazo de Vinícius para poner el cuatro a cero!
```

## ÉTAPE 5 : découper en blocs, suivre l'action, choisir les gels

Chaque phrase ou groupe de phrases devient un **bloc** dans `BLOCKS` (voir `build.js`). Un bloc contient son texte exact, une liste de **segments** vidéo et éventuellement des **stickers**.

### Segments

- **Extrait source** : `{ k:'clip', a, b, speed?, trk, g:'E', interp?, flex?, xf? }` extrait la source de `a` à `b` secondes.
  - **`speed`** : vitesse fixe, donc durée fixe de (b − a) / speed.
  - **Sans `speed`** : segment **flexible**, sa vitesse est calculée pour remplir le bloc.
  - **`flex:'trim'` + `speed:1`** : vitesse fixe, `b` est calculé (utilisé pour le « golazo »).
  - **`interp:true`** : interpolation de mouvement (`minterpolate`) si la vitesse est < 0,75. Mets-la sur **tous** les ralentis.
  - **`xf: 0.4`** : transition `smoothleft` en entrée de ce segment. À mettre **uniquement** quand le segment change d'angle de caméra par rapport au précédent. Le script ajoute automatiquement 0,4 s de « pré-roll » pris avant `a`. **Vérifie que ces 0,4 s ne tombent pas dans un fondu de la source** (image brouillée à travers un filet, logo de la ligue). Sinon, recule `a` de 0,2 à 0,3 s.
  - **`trk`** : nom de la piste de suivi caméra (voir plus bas).
- **Arrêt sur image** : `{ k:'freeze', t, trk, g:'E' }` fige l'image `t`. Sa durée est flexible : elle remplit le bloc. Le cadrage est celui de la piste au temps `t`.
- **Un seul segment flexible par bloc.** Pour raccourcir un gel, ralentis davantage le clip qui le précède (vitesse plus basse) ou démarre ce clip plus tôt.
- **Gels** : 3 à 4,5 s maximum, et **seulement** quand la voix désigne des joueurs, avec des stickers. **Jamais** de gel long sur une image qui ne correspond pas à la voix. C'était le défaut de la vidéo Mbappé, avec 9 s figées sur « Minuto diecinueve… ».
- **Plans à éviter** :
  - un plan large en direct très ralenti **sans** `interp` (saccadé) ;
  - un segment de moins de 0,4 s de source étiré sur plus de 3 s (vitesse < 0,15, flou d'interpolation). Prends plus de source ou un autre angle.

### Caméra qui suit l'action (`TRACKS`)

Pour chaque passage utilisé, définis une piste de points clés `[temps source, x du centre d'intérêt]` en pixels source :

```js
const TRACKS = {
  L: [[0, 1150], [4, 1100], [7.5, 1200], [8.45, 1300], [8.9, 1000], [9.4, 700], [10.6, 650]], // direct : suit le ballon
  W: [[47.3, 1050], [48.2, 1000], [49.0, 1050], [49.6, 1150], [50.0, 900], [50.3, 700]],      // ralenti rasant
};
```

- **x du centre d'intérêt** : le ballon, ou le centre du groupe de joueurs utile (buteur + défenseurs + ballon). Relève-le sur les planches denses : sur une planche à tuiles de 480 px de large, multiplie par 4 ; sur une image réduite à 1280 px, multiplie par 1,5.
- **Densité des points** : place des points toutes les 0,3 à 1 s, et plus serrés quand le ballon change vite de côté (passe, frappe). Entre deux points, le cadre glisse avec une courbe douce (smoothstep).
- **Fenêtre** : la fenêtre de 940 px couvre centre ± 470 px. Tous les joueurs nommés et leurs stickers doivent y tenir.
- **Gels** : le cadrage d'un gel est celui de la piste au temps `t`. Choisis la valeur de la piste à ce temps pour que tous les joueurs marqués soient dedans.

### Positions des stickers au pixel près

1. Extrais l'image figée avec une grille de 100 px :

```bash
ffmpeg -ss T -i clip.mp4 -frames:v 1 -vf "drawgrid=w=100:h=100:t=1:c=yellow@0.5,scale=1280:-1" tmp/g_T.png
```

2. Relève, en coordonnées source (lecture × 1,5), le **centre de la tête** et le **haut du crâne** du joueur, ainsi que le **centre du torse** des défenseurs.
3. Calcule `cx = clamp(round(piste(t) − 470), 0, 980)`, puis convertis :

```text
ox = (x_src − cx) × 1.149          oy = 340 + y_src × 1.149
Triangle : x = ox(centre tête), tip = oy(haut du crâne) − 10
Cercle   : centre = centre du torse, r = 65 à 90 ; cx ± r et cy ± r doivent rester dans [5..1075] × [345..1575]
```

4. **Si la tête touche le haut de l'image** (oy < 345), mets un cercle sur le torse plutôt qu'un triangle.
5. **Chevauchements** : deux stickers ne doivent pas se chevaucher. Réduis le rayon ou décale si besoin.
6. **Déclencheurs** :
   - `at:{seg:i, off:0.05}` : au début du gel. C'est le cas le plus sûr pour le joueur principal.
   - `at:{word:i}` : quand la voix prononce le mot i du bloc (0 = premier mot), par exemple « dos » de « dos defensores ».
   - `until:{seg:i}` : disparition à la fin du gel. Sans `until`, le sticker reste jusqu'à la fin du bloc. Ne fais cela que si le gel est le dernier segment du bloc.

### Exemple complet validé (Cherki vs Bradford)

```js
const BLOCKS = [
  { text: 'Este gol de Cherki debería ser considerado uno de los disparos más bonitos de la temporada.',
    segs: [{ k: 'clip', a: 32.2, b: 36.0, trk: 'R', g: 'E', interp: true }] },
  { text: 'Minuto cincuenta y uno. El City ya gana tres a cero contra el Bradford, pero no levanta el pie del acelerador, y sigue moviendo el balón alrededor del área rival.',
    segs: [{ k: 'clip', a: 0.0, b: 4.0, trk: 'L', g: 'E', interp: true, xf: 0.4 }] },
  { text: 'El Bradford está todo metido atrás, con casi todos sus jugadores dentro del área, y el City toca y toca, de un lado a otro, buscando un hueco.',
    segs: [{ k: 'clip', a: 4.0, b: 7.9, trk: 'L', g: 'E', interp: true }] },
  { text: 'Y entonces aparece Cherki. Recibe en la frontal, con dos defensores del Bradford delante, y parece que no tiene espacio para nada.',
    segs: [{ k: 'clip', a: 47.5, b: 48.2, speed: 0.26, trk: 'W', g: 'E', interp: true, xf: 0.4 }, { k: 'freeze', t: 48.2, trk: 'W', g: 'E' }],
    stickers: [{ type: 'tri', at: { seg: 1, off: 0.05 }, x: 890, tip: 623, w: 50, h: 42 },
               { type: 'circle', at: { word: 9 }, x: 201, y: 736, r: 90 },
               { type: 'circle', at: { word: 9 }, x: 856, y: 515, r: 65 }] },
  { text: 'Pero Cherki no se complica. Se acomoda el balón con pequeños toques, y sin pensarlo dos veces, dispara con el defensor encima.',
    segs: [{ k: 'clip', a: 48.2, b: 49.95, trk: 'W', g: 'E', interp: true }] },
  { text: 'Fijaos en la trayectoria: el balón sale por encima de los defensores, y empieza a caer, justo hacia la portería.',
    segs: [{ k: 'clip', a: 45.15, b: 46.0, speed: 0.35, trk: 'A', g: 'E', interp: true, xf: 0.4 },
           { k: 'clip', a: 50.6, b: 52.0, trk: 'B', g: 'E', interp: true, xf: 0.4 }] },
  { text: 'El portero se estira todo lo que puede, levanta la mano, pero no puede hacer nada...',
    segs: [{ k: 'clip', a: 52.0, b: 53.3, trk: 'B', g: 'E', interp: true }] },
  { text: '¡Golazo de Cherki!',
    segs: [{ k: 'clip', a: 46.22, b: 47.4, speed: 1, flex: 'trim', trk: 'A', g: 'E', xf: 0.3 }] },   // « golazo » = ballon dans le but (46,3 s)
  { text: 'Paciencia, calidad y una definición de crack. ¡Qué golazo de Rayan Cherki para poner el cuatro a cero!', tail: 0.4,
    segs: [{ k: 'clip', a: 6.5, b: 10.6, trk: 'L', g: 'E', xf: 0.4 }] },
];
```

**Calage du « golazo »** : le premier mot du bloc de révélation est le mot du but. Comme le bloc commence 0,08 s avant ce mot, prends `a = (temps où le ballon franchit la ligne) − 0,08`.

## ÉTAPE 6 : brouillon sans voix (obligatoire avant de dépenser des crédits)

```bash
FAST=1 node build.js
```

Ce rendu rapide se fait sans interpolation, avec un minutage estimé (plus long que le réel). Contrôle-le avec une planche d'une image toutes les 1,5 s :

```bash
ffmpeg -i <nom>_brouillon.mp4 -vf "fps=2/3,scale=270:-1,drawtext=fontfile=fonts/Inter-Black.otf:text='%{pts\:flt}':x=5:y=5:fontsize=20:fontcolor=yellow:box=1,tile=10x6" -frames:v 1 tmp/draft.jpg
```

Vérifie :

- le cadre suit bien l'action, sans joueur clé coupé ;
- les flous couvrent bien les éléments de diffusion ;
- les stickers sont sur les bons joueurs : extrais le gel en grand (540 px de large) ;
- aucune image vide ou brouillée pendant une transition.

Corrige, puis demande l'accord pour les crédits s'il n'a pas encore été donné.

## ÉTAPE 7 : voix off Fish Audio + minutage des mots

1. **Une seule synthèse** pour tout le script, avec `text_to_speech` : `voice_id:"d30dcf18c9df4fc888256af6dee93181"`, `model:"s2.1-pro"`. Le texte est exactement la concaténation des `text` des blocs, séparés par des espaces : `script.txt`.

   **Ne relance jamais l'appel** : ça refacture. Si le téléchargement échoue, réessaie seulement le téléchargement.

2. Télécharge et convertis, puis vérifie la durée avec `ffprobe` :

```bash
curl -sSfL -o voice.mp3 "<audio_url>" && ffmpeg -i voice.mp3 -ar 44100 voice.wav
```

3. **Transcription** avec `speech_to_text` : `audio_url` = l'URL Fish de la voix, `model:"pro"`, `timestamps:true`, `language:"es"`. Enregistre `{"segments":[…]}` dans `stt.json`.

4. **Aligne** avec `node mkwords.js stt.json`, qui produit `words.json`. Adapte d'abord `SPLIT`, car la transcription écrit les nombres en chiffres :
   - « 77 » → setenta, y, siete ;
   - « 51 » → cincuenta, y, uno ;
   - « 3 » « 0 » (pour « tres a cero ») → '3': ['tres','a'], '0': ['cero'] ;
   - « 4 » → ['cuatro','a'].

   Le nombre de mots doit être **identique** au script : `build.js` s'arrête sinon. Quirks déjà rencontrés :
   - **Mot oublié** par la transcription (« Y » en début de phrase) : insère-le à la main dans `stt.json`, dans le blanc qui précède.
   - **Dernier mot de durée nulle** : donne-lui une fin à la main, par exemple 54,5 s.
   - **Prénom mal transcrit** (« Ryan » pour « Rayan ») : sans conséquence, les sous-titres utilisent le texte du script.

5. **Supprime les blancs**, puis vérifie la durée obtenue :

```bash
node tighten.js voice.wav words.json 0.93
```

   - Chaque silence de plus de 0,09 s est ramené à 0,05 s.
   - Le tempo 0,93 rallonge légèrement la voix. Ne descends **jamais sous 0,92**.
   - Si la voix serrée fait moins de 50 s, rallonge le script d'un point tactique visible. Cela demande une nouvelle synthèse, donc l'accord de l'utilisateur.

6. **Contrôle du minutage avant rendu** (gratuit, instantané) :

```bash
DRY=1 node build.js voice_tight.wav words_tight.json
```

   Ce mode affiche, pour chaque bloc, le début, la durée, les segments et leur vitesse, ainsi que le temps des mots qui déclenchent des stickers. Corrige jusqu'à ce que :
   - chaque mot `at:{word:i}` tombe **dans** son gel ;
   - aucun gel ne dépasse ≈ 4,5 s ;
   - aucune vitesse de clip n'est < 0,2 ;
   - aucun clip sans `interp` n'est < 0,75.

## ÉTAPE 8 : rendu final

```bash
node build.js voice_tight.wav words_tight.json
```

Lance-le **en arrière-plan** : il prend 6 à 20 min à cause de l'interpolation. Le script :

- rend chaque segment (flous, recadrage suiveur, fond flou) ;
- les assemble avec les transitions ;
- génère l'ASS (sous-titres et stickers) ;
- construit la piste voix bloc par bloc ;
- mixe le tout avec le filigrane.

Pour une petite correction, supprime seulement les `tmp/seg_XX.mp4` concernés et relance avec `REUSE=1 node build.js …`. Fais-le **uniquement** si les durées des blocs n'ont pas changé : compare avec la sortie de `DRY=1`.

## ÉTAPE 9 : vérification image par image (obligatoire)

1. **Planche de toute la vidéo** (1 image / 1,5 s) : le cadre suit l'action, aucun écran vide, les sous-titres sont présents.
2. **Chaque gel avec stickers**, extrait en 540 px de large :
   - le triangle est sur la tête du bon joueur ;
   - les cercles sont sur les bons défenseurs ;
   - rien ne sort de la zone y 340 → 1580 ;
   - aucun visage n'est caché.
3. **Transitions** : 8 images à 5 i/s autour de chaque `xf`. Il ne doit y avoir aucune image unie (verte, noire) ni fondu à travers un filet.
4. **Accroche** : on voit la construction et **jamais** le ballon entrer.
5. **Synchronisation du but** : l'image du sous-titre « golazo » montre le ballon dans le but.
6. **Flous** : le score, les logos, les filigranes de diffusion et les hashtags sont illisibles.
7. **Filigrane** : le logo bouge, il est transparent et ne sort pas du cadre.
8. **Sous-titres** : nombre d'événements `Cap` = nombre de mots, aucun chevauchement et aucune durée nulle :

```bash
grep "Cap,," tmp/overlay.ass | awk -F, '{split($2,a,":");split($3,b,":");s=a[3]+60*a[2];e=b[3]+60*b[2]; if(e-s<0.04)print "ZERO",$NF; if(NR>1 && s<pe-0.001) print "OVERLAP",pw,$NF; pe=e; pw=$NF}'
```

9. **Son** : aucun silence, sauf ≤ 0,9 s à la fin :

```bash
ffmpeg -i FINAL.mp4 -af silencedetect=noise=-38dB:d=0.2 -f null - 2>&1 | grep silence_
```

10. **Durée et pistes** : 50–62 s, une piste vidéo 1080×1920 et une piste audio (`ffprobe`).

## ÉTAPE 10 : livrables

- **Vidéo** : `<joueur>_<adversaire>_final.mp4`.
- **`publicacion.txt`** en espagnol, avec :
  - un **TÍTULO** court et accrocheur avec 1 emoji maximum, par exemple « El misil de Vinícius desde fuera del área 🚀 (análisis) » ;
  - une **DESCRIPCIÓN** de 2–3 phrases qui résume l'analyse et se termine par une question au public ;
  - 12–14 **HASHTAGS** ;
  - environ 20 **TAGS** séparés par des virgules.

  N'y mets rien d'invérifiable : pas de stade non visible, pas de compétition déduite d'une seule pub sans le signaler à l'utilisateur.
- **Récapitulatif à l'utilisateur** :
  - le but choisi et pourquoi (vues) ;
  - la structure de la vidéo ;
  - les vérifications faites et ce qui a été corrigé ;
  - les limites (faits non confirmés, durée) ;
  - les crédits Fish Audio dépensés (voix + transcription).
- **Si le projet est un dépôt git** : commit et push des sources et de la vidéo finale.

## PIÈGES CONNUS (déjà rencontrés : à éviter)

| Problème | Solution |
|---|---|
| Long arrêt sur image qui ne correspond pas à la voix (vidéo Mbappé : 9 s figées sur le contexte) | Contexte et circulation sur le **plan en direct qui défile** (ralenti 0,45–0,55 + suivi). Gels courts et seulement avec stickers |
| Recadrage par plans fixes juxtaposés | `TRACKS` : un cadre qui glisse en continu en suivant le ballon |
| Coupes sèches entre angles | `xf: 0.4` (`smoothleft`) à chaque changement d'angle |
| Transition `zoomin` = image toute verte (zoom dans la pelouse) | Utiliser `smoothleft` |
| Le pré-roll de la transition montre un fondu de la source (image à travers le filet) | Reculer `a` du segment entrant de 0,2–0,3 s, après le fondu |
| Erreur ffmpeg « Missing ')' or too many args » sur les longs segments | Expression de `crop` en **somme à plat** de morceaux linéaires (déjà dans `build.js`), jamais de `if` imbriqués |
| `xfade` : « timebase do not match » | Normaliser chaque entrée (`fps=30,settb=1/30,setpts=PTS-STARTPTS`), déjà dans `build.js` |
| Le dernier sous-titre d'un bloc chevauche le premier du suivant | Fin du dernier mot ≤ début du premier mot du bloc suivant (déjà dans `build.js`) |
| Sticker calé sur un mot qui tombe avant le gel : il flotte sur une image en mouvement | Vérifier avec `DRY=1`, ralentir le clip d'avant ou caler le sticker sur `{seg:1, off:0.05}` |
| Tableau de score partiellement visible malgré le flou | Mesurer la zone en pleine résolution : sa position diffère selon la diffusion (y jusqu'à 170 px) |
| Confusion sur le buteur (coéquipier tout proche) | Confirmer avec le bandeau « GOAL » ou le nom et le numéro du maillot en gros plan |
| Mot oublié ou de durée nulle dans la transcription | Corriger `stt.json` à la main (insertion dans le blanc, fin forcée) |
| Un mot de durée nulle fait disparaître d'autres événements ASS | Au moins 0,1 s par mot et débuts strictement croissants (déjà dans `build.js`) |
| ffmpeg se fige au mixage si la même entrée audio est utilisée plusieurs fois | Piste voix construite à part (déjà dans `build.js`) |
| Le « golazo » est prononcé avant que le ballon entre | `a = temps_ligne − 0,08` sur le bloc de révélation (`flex:'trim'`, `speed:1`) |
| YouTube bloque le téléchargement depuis le cloud | Télécharger sur l'ordinateur de l'utilisateur ou lui demander le fichier, sans contourner la protection |
| Police Montserrat introuvable ou nom de famille incorrect dans libass | Inter Black, avec le nom exact « Inter Black » dans les styles ASS |

## ANNEXE A : build.js (script de montage complet, version validée)

Copie ce fichier tel quel. Modifie seulement la section CONFIG : `OUT_NAME`, `BLUR`, `TRACKS` et `BLOCKS`, plus `LOGO` et `XF` si besoin.

- `FAST=1` : brouillon rapide sans interpolation.
- `DRY=1` : affiche le minutage et quitte.
- `REUSE=1` : réutilise les segments existants.

```js
// build.js – Montage « analyse de but » format @kalaboch11
// Usage: node build.js                                -> brouillon (minutage estimé, sans voix)
//        node build.js voice_tight.wav words_tight.json -> vidéo finale
// Modes : FAST=1 (brouillon rapide sans interpolation), DRY=1 (affiche le minutage et quitte), REUSE=1 (réutilise tmp/seg_*.mp4)
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

// =============================== CONFIG ===============================
const SRC = __dirname.replace(/\\/g, '/') + '/clip.mp4';   // clip source 16:9
const OUT_NAME = 'cherki_bradford';                         // nom de sortie
const LOGO = __dirname.replace(/\\/g, '/') + '/logo.png';   // '' si pas de logo
const WM_W = 240, WM_ALPHA = 0.35;                          // filigrane : largeur px, opacité
const XF = 'smoothleft';                                    // transition entre angles de caméra
const GEO = {                                               // fenêtres de recadrage par type de source
  E: { cw: 940, ch: 1080, cy: 0 },                          // image propre 1920x1080
};
const BLUR = {                                              // zones à flouter [x, y, w, h] en coordonnées source
  E: [[40, 50, 320, 110], [1590, 25, 330, 135], [1830, 985, 70, 60]], // tableau de score, filigrane LS, icône
};
// Suivi caméra : [temps source, x du centre d'intérêt]
const TRACKS = {
  R: [[32.2, 960], [36.0, 960]],                                                          // ralenti inversé large
  L: [[0, 1150], [4, 1100], [7.5, 1200], [8.45, 1300], [8.9, 1000], [9.4, 700], [10.6, 650]], // direct
  W: [[47.3, 1050], [48.2, 1000], [49.0, 1050], [49.6, 1150], [50.0, 900], [50.3, 700]],      // ralenti rasant
  A: [[45.0, 800], [45.4, 950], [46.0, 980], [46.2, 900], [46.4, 500], [47.4, 550]],          // ralenti trajectoire
  B: [[50.4, 850], [51.4, 1030], [52.4, 1200], [53.4, 1340], [54.0, 1400]],                   // ralenti derrière le but
};
const BLOCKS = [
  { text: 'Este gol de Cherki debería ser considerado uno de los disparos más bonitos de la temporada.',
    segs: [{ k: 'clip', a: 32.2, b: 36.0, trk: 'R', g: 'E', interp: true }] },
  { text: 'Minuto cincuenta y uno. El City ya gana tres a cero contra el Bradford, pero no levanta el pie del acelerador, y sigue moviendo el balón alrededor del área rival.',
    segs: [{ k: 'clip', a: 0.0, b: 4.0, trk: 'L', g: 'E', interp: true, xf: 0.4 }] },
  { text: 'El Bradford está todo metido atrás, con casi todos sus jugadores dentro del área, y el City toca y toca, de un lado a otro, buscando un hueco.',
    segs: [{ k: 'clip', a: 4.0, b: 7.9, trk: 'L', g: 'E', interp: true }] },
  { text: 'Y entonces aparece Cherki. Recibe en la frontal, con dos defensores del Bradford delante, y parece que no tiene espacio para nada.',
    segs: [{ k: 'clip', a: 47.5, b: 48.2, speed: 0.26, trk: 'W', g: 'E', interp: true, xf: 0.4 }, { k: 'freeze', t: 48.2, trk: 'W', g: 'E' }],
    stickers: [{ type: 'tri', at: { seg: 1, off: 0.05 }, x: 890, tip: 623, w: 50, h: 42 },
               { type: 'circle', at: { word: 9 }, x: 201, y: 736, r: 90 },
               { type: 'circle', at: { word: 9 }, x: 856, y: 515, r: 65 }] },
  { text: 'Pero Cherki no se complica. Se acomoda el balón con pequeños toques, y sin pensarlo dos veces, dispara con el defensor encima.',
    segs: [{ k: 'clip', a: 48.2, b: 49.95, trk: 'W', g: 'E', interp: true }] },
  { text: 'Fijaos en la trayectoria: el balón sale por encima de los defensores, y empieza a caer, justo hacia la portería.',
    segs: [{ k: 'clip', a: 45.15, b: 46.0, speed: 0.35, trk: 'A', g: 'E', interp: true, xf: 0.4 },
           { k: 'clip', a: 50.6, b: 52.0, trk: 'B', g: 'E', interp: true, xf: 0.4 }] },
  { text: 'El portero se estira todo lo que puede, levanta la mano, pero no puede hacer nada...',
    segs: [{ k: 'clip', a: 52.0, b: 53.3, trk: 'B', g: 'E', interp: true }] },
  { text: '¡Golazo de Cherki!',
    segs: [{ k: 'clip', a: 46.22, b: 47.4, speed: 1, flex: 'trim', trk: 'A', g: 'E', xf: 0.3 }] },
  { text: 'Paciencia, calidad y una definición de crack. ¡Qué golazo de Rayan Cherki para poner el cuatro a cero!', tail: 0.4,
    segs: [{ k: 'clip', a: 6.5, b: 10.6, trk: 'L', g: 'E', xf: 0.4 }] },
];
// ======================================================================

const DIR = __dirname.replace(/\\/g, '/');
const TMP = DIR + '/tmp';
fs.mkdirSync(TMP, { recursive: true });
const [, , VOICE, WORDS] = process.argv;
const W = 1080, H = 1920, FG_Y = 340, FG_H = 1240, FPS = 30;

// ---- Minutage des mots ----
const clean = (w) => w.toLowerCase().replace(/[¡!¿?.,;:…"«»]/g, '').replace(/\.\.\./g, '');
let words = [];
if (WORDS) {
  const real = JSON.parse(fs.readFileSync(WORDS, 'utf8'));
  let i = 0;
  BLOCKS.forEach((b, bi) => b.text.split(/\s+/).forEach((w) => {
    const r = real[i++];
    if (!r) throw new Error('words.json trop court');
    words.push({ w: clean(w), start: r.start, end: r.end, block: bi });
  }));
  if (i !== real.length) throw new Error(`nombre de mots différent: script ${i} / voix ${real.length}`);
} else {
  let t = 0.15;
  BLOCKS.forEach((b, bi) => b.text.split(/\s+/).forEach((w) => {
    const d = 0.1 + 0.058 * clean(w).length;
    words.push({ w: clean(w), start: t, end: t + d, block: bi });
    t += d + 0.03;
    if (/[,]$/.test(w)) t += 0.18;
    if (/[.!]$/.test(w) || /\.\.\.$/.test(w)) t += 0.35;
  }));
}
// durée minimale par mot (les mots de durée nulle cassent le rendu ASS)
for (let i = 0; i < words.length; i++) {
  if (i > 0 && words[i].start < words[i - 1].start + 0.1) words[i].start = words[i - 1].start + 0.1;
  if (words[i].end < words[i].start + 0.1) words[i].end = words[i].start + 0.1;
}
BLOCKS.forEach((b, bi) => { b.words = words.filter((w) => w.block === bi); b.start = bi === 0 ? 0 : b.words[0].start - 0.08; });
BLOCKS.forEach((b, bi) => {
  const lastEnd = b.words[b.words.length - 1].end;
  b.adur = bi < BLOCKS.length - 1 ? BLOCKS[bi + 1].start - b.start : lastEnd - b.start + 0.3;
  b.dur = b.adur + (b.tail || 0);
});

// ---- Durées des segments ----
const q = (x) => Math.round(x * FPS) / FPS;
BLOCKS.forEach((b) => {
  let fixed = 0, flexSeg = null;
  b.segs.forEach((s) => {
    if (s.k === 'clip' && s.speed && s.flex !== 'trim') { s.dur = q((s.b - s.a) / s.speed); fixed += s.dur; }
    else flexSeg = s;
  });
  const rest = b.dur - fixed;
  if (!flexSeg) throw new Error('pas de segment flexible: ' + b.text);
  if (rest < 0.3) throw new Error('bloc trop court pour ses clips: ' + b.text + ' rest=' + rest.toFixed(2));
  flexSeg.dur = q(rest);
  if (flexSeg.k === 'clip' && flexSeg.flex === 'trim') flexSeg.b = flexSeg.a + flexSeg.dur * flexSeg.speed;
  else if (flexSeg.k === 'clip') flexSeg.speed = (flexSeg.b - flexSeg.a) / flexSeg.dur;
  let t = 0; b.segs.forEach((s) => { s.t0 = t; t += s.dur; }); b.qdur = t;
});
let acc = 0; BLOCKS.forEach((b) => { b.vstart = acc; acc += b.qdur; });
const TOTAL = acc;
if (process.env.DRY) {
  BLOCKS.forEach((b, i) => {
    console.log(i, 'v', b.vstart.toFixed(2), 'dur', b.qdur.toFixed(2), b.segs.map((s) => `${s.k}@${(b.vstart + s.t0).toFixed(2)}+${s.dur.toFixed(2)}${s.speed ? ' x' + s.speed.toFixed(2) : ''}`).join(' | '));
    b.words.forEach((w, j) => { if ((b.stickers || []).some((st) => st.at.word === j)) console.log('   word', j, w.w, (b.vstart + w.start - b.start).toFixed(2)); });
  });
  process.exit(0);
}

// ---- Rendu des segments ----
const ff = (args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' });
function blurChain(regs) {
  const n = regs.length;
  let f = `split=${n + 1}[m0]${regs.map((_, i) => `[r${i}]`).join('')};`;
  regs.forEach(([x, y, w, h], i) => { f += `[r${i}]crop=${w}:${h}:${x}:${y},gblur=sigma=24:steps=3[b${i}];[m${i}][b${i}]overlay=${x}:${y}[m${i + 1}];`; });
  return f + `[m${n}]`;
}
// ---- Caméra qui suit l'action : fenêtre glissante interpolée (points [temps source, x du centre d'intérêt]) ----
const clampCx = (g, f) => Math.max(0, Math.min(1920 - g.cw, Math.round(f - g.cw / 2)));
function trackAt(pts, ts) {
  if (ts <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (ts <= pts[i][0]) {
    const [t0, x0] = pts[i - 1], [t1, x1] = pts[i], u = (ts - t0) / (t1 - t0);
    return x0 + (x1 - x0) * (u * u * (3 - 2 * u)); // easing doux entre deux points
  }
  return pts[pts.length - 1][1];
}
function cxExpr(s, g, durOut, off) {
  if (!s.trk) {
    const cx0 = s.cx, cx1 = s.cx1 ?? s.cx;
    return cx0 === cx1 ? `${Math.round(cx0 + off)}` : `'${cx0 + off}+(${cx1 - cx0})*min(t/${durOut.toFixed(4)}\\,1)'`;
  }
  const pts = TRACKS[s.trk];
  if (s.k === 'freeze') return `${clampCx(g, trackAt(pts, s.t)) + off}`;
  // échantillonnage toutes les 0,1 s de temps de sortie, puis interpolation linéaire dans ffmpeg
  const N = Math.max(1, Math.ceil(durOut / 0.1)), keys = [];
  for (let i = 0; i <= N; i++) { const to = (durOut * i) / N; keys.push([to, clampCx(g, trackAt(pts, s.a + to * s.speed)) + off]); }
  // somme à plat de morceaux linéaires (pas d'imbrication : ffmpeg limite la profondeur des if)
  const parts = [];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, x0] = keys[i], [t1, x1] = keys[i + 1];
    const win = i === 0 ? `lt(t\\,${t1.toFixed(3)})` : `gte(t\\,${t0.toFixed(3)})*lt(t\\,${t1.toFixed(3)})`;
    parts.push(`${win}*(${x0}+(${x1 - x0})*(t-${t0.toFixed(3)})/${(t1 - t0).toFixed(3)})`);
  }
  parts.push(`gte(t\\,${keys[keys.length - 1][0].toFixed(3)})*${keys[keys.length - 1][1]}`);
  return `'${parts.join('+')}'`;
}
function chain(s, durOut) {
  const g = GEO[s.g];
  const pre = blurChain(BLUR[s.g]) + 'null';
  const bgW = Math.round(g.ch * 9 / 16 / 2) * 2;
  const X = cxExpr(s, g, durOut, 0);
  const BX = cxExpr(s, g, durOut, g.cw / 2 - bgW / 2);
  const interp = !process.env.FAST && s.interp && s.speed < 0.75 ? `,minterpolate=fps=${FPS}:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1` : '';
  return `${pre},split=2[a][b];` +
    `[a]crop=${g.cw}:${g.ch}:${X}:${g.cy}${interp},scale=${W}:${FG_H}:flags=lanczos,fps=${FPS}[fg];` +
    `[b]crop=${bgW}:${g.ch}:${BX}:${g.cy},scale=${W}:${H},gblur=sigma=42,eq=brightness=-0.07:saturation=1.15,fps=${FPS}[bg];` +
    `[bg][fg]overlay=0:${FG_Y}:shortest=1,format=yuv420p,setsar=1[v]`;
}
const segFiles = []; let n = 0;
BLOCKS.forEach((b) => b.segs.forEach((s) => {
  const out = `${TMP}/seg_${String(n++).padStart(2, '0')}.mp4`;
  segFiles.push(out);
  if (process.env.REUSE && fs.existsSync(out)) return;
  if (s.k === 'freeze') {
    const png = `${TMP}/fz_${s.t}.png`;
    if (!fs.existsSync(png)) ff(['-ss', `${s.t}`, '-i', SRC, '-frames:v', '1', png]);
    ff(['-loop', '1', '-framerate', `${FPS}`, '-t', s.dur.toFixed(4), '-i', png, '-filter_complex', `[0:v]${chain(s, s.dur)}`,
      '-map', '[v]', '-frames:v', `${Math.round(s.dur * FPS)}`, '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-r', `${FPS}`, out]);
  } else {
    const x = s.xf || 0, r = { ...s, a: s.a - x * s.speed }, rd = s.dur + x; // pré-roll pour le fondu d'entrée
    ff(['-ss', `${r.a}`, '-t', `${(s.b - r.a + 0.1).toFixed(4)}`, '-i', SRC,
      '-filter_complex', `[0:v]setpts=(PTS-STARTPTS)/${s.speed.toFixed(5)},${chain(r, rd)}`, '-map', '[v]',
      '-frames:v', `${Math.round(rd * FPS)}`, '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-r', `${FPS}`, '-an', out]);
  }
  console.log('segment', path.basename(out), s.k, s.dur.toFixed(2) + 's');
}));
// assemblage : coupe franche dans un même plan, fondu-zoom (XF) à chaque changement d'angle
{
  const segs = []; BLOCKS.forEach((b) => b.segs.forEach((s) => segs.push(s)));
  const nrm = `fps=${FPS},settb=1/${FPS},setpts=PTS-STARTPTS`;
  let f = segs.map((_, i) => `[${i}:v]${nrm}[s${i}];`).join(''), cur = '[s0]', len = segs[0].dur;
  segs.forEach((s, i) => {
    if (i === 0) return;
    const o = `[c${i}]`;
    if (s.xf) { f += `${cur}[s${i}]xfade=transition=${XF}:duration=${s.xf}:offset=${(len - s.xf).toFixed(4)},${nrm}${o};`; len += s.dur; }
    else { f += `${cur}[s${i}]concat=n=2:v=1:a=0,${nrm}${o};`; len += s.dur; }
    cur = o;
  });
  f += `${cur}null[v]`;
  ff([...segFiles.flatMap((p) => ['-i', p]), '-filter_complex', f, '-map', '[v]', '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-r', `${FPS}`, `${TMP}/base.mp4`]);
}

// ---- Sous-titres + stickers (ASS) ----
const ts = (t) => { t = Math.max(0, t); const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = t % 60; return `${h}:${String(m).padStart(2, '0')}:${s.toFixed(2).padStart(5, '0')}`; };
const RED = '&H2C26E3&', RED2 = '&H1A14D7&';
const ev = [];
const add = (t0, t1, txt, layer = 1, style = 'Shp') => { if (t1 - t0 >= 0.04) ev.push(`Dialogue: ${layer},${ts(t0)},${ts(t1)},${style},,0,0,0,,${txt}`); };
const pop = '\\fscx0\\fscy0\\t(0,110,\\fscx118\\fscy118)\\t(110,190,\\fscx100\\fscy100)';
const r1 = (v) => Math.round(v * 10) / 10;
function polyEv(pts, tags) {
  const mx = Math.min(...pts.map((p) => p[0])), my = Math.min(...pts.map((p) => p[1]));
  const rel = pts.map((p) => `${(p[0] - mx).toFixed(1)} ${(p[1] - my).toFixed(1)}`);
  return `{\\an7\\pos(${mx.toFixed(1)},${my.toFixed(1)})${tags}\\p1}m ${rel[0]} l ${rel.slice(1).join(' ')}{\\p0}`;
}
function blockTime(b, at) {
  if (at.word !== undefined) return b.vstart + (b.words[at.word].start - b.start);
  return b.vstart + b.segs[at.seg].t0 + (at.off || 0);
}
BLOCKS.forEach((b) => (b.stickers || []).forEach((st) => {
  const t0 = blockTime(b, st.at);
  const t1 = !st.until ? b.vstart + b.qdur : st.until.word !== undefined ? blockTime(b, st.until) : b.vstart + b.segs[st.until.seg].t0 + b.segs[st.until.seg].dur;
  if (st.type === 'tri') {
    const w = st.w || 50, h = st.h || 42;
    add(t0, t1, `{\\an2\\pos(${st.x},${st.tip})\\bord2\\3c&H10107A&\\shad0\\1c${RED}${pop}\\p1}m 0 0 l ${w} 0 l ${w / 2} ${h}{\\p0}`);
  } else if (st.type === 'circle') {
    const r = st.r, k = 0.5523 * r, d = 2 * r;
    const p = `m 0 ${r} b 0 ${r1(r - k)} ${r1(r - k)} 0 ${r} 0 b ${r1(r + k)} 0 ${d} ${r1(r - k)} ${d} ${r} b ${d} ${r1(r + k)} ${r1(r + k)} ${d} ${r} ${d} b ${r1(r - k)} ${d} 0 ${r1(r + k)} 0 ${r}`;
    add(t0, t1, `{\\an5\\pos(${st.x},${st.y})\\1a&HFF&\\bord${st.th || 6}\\3c${RED2}\\shad0${pop}\\p1}${p}{\\p0}`);
  } else if (st.type === 'down') {
    add(t0, t1, `{\\an2\\pos(${st.x},${st.tip})\\bord0\\shad0\\1c${RED2}${pop}\\p1}m 13 0 l 27 0 l 27 58 l 40 58 l 20 92 l 0 58 l 13 58{\\p0}`);
  } else if (st.type === 'dash') {
    const [x0, y0] = st.p0, [cx, cy] = st.c, [x2, y2] = st.p2;
    const P = (t) => [(1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x2, (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y2];
    const pts = []; let L = 0, prev = P(0);
    for (let i = 0; i <= 400; i++) { const p = P(i / 400); L += Math.hypot(p[0] - prev[0], p[1] - prev[1]); pts.push([p, L]); prev = p; }
    const at = (s) => { for (let i = 1; i < pts.length; i++) if (pts[i][1] >= s) return { p: pts[i][0], d: Math.atan2(pts[i][0][1] - pts[i - 1][0][1], pts[i][0][0] - pts[i - 1][0][0]) }; return { p: pts[pts.length - 1][0], d: 0 }; };
    const DL = 26, GAP = 14, TH = 10, HEAD = 44, drawDur = 0.6;
    const nd = Math.floor((L - HEAD - 6 + GAP) / (DL + GAP));
    for (let i = 0; i < nd; i++) {
      const m = at(i * (DL + GAP) + DL / 2), tt = t0 + drawDur * (i / nd);
      const u = [Math.cos(m.d), Math.sin(m.d)], nn = [-u[1], u[0]], a = DL / 2 - TH / 2, rb = TH / 2, caps = [];
      for (const [sgn, a0] of [[1, -90], [-1, 90]]) {
        const c = [m.p[0] + sgn * u[0] * a, m.p[1] + sgn * u[1] * a];
        for (let k = 0; k <= 6; k++) { const th = (a0 + k * 30) * Math.PI / 180; caps.push([c[0] + rb * (Math.cos(th) * u[0] + Math.sin(th) * nn[0]), c[1] + rb * (Math.cos(th) * u[1] + Math.sin(th) * nn[1])]); }
      }
      add(tt, t1, polyEv(caps, '\\bord0\\shad1\\4a&HA0&\\1c&HFFFFFF&\\blur0.6'));
    }
    const dir = at(L - 1).d, u = [Math.cos(dir), Math.sin(dir)], nn = [-u[1], u[0]];
    const base = [x2 - u[0] * HEAD, y2 - u[1] * HEAD], hw = HEAD * 0.42;
    add(t0 + drawDur, t1, polyEv([[x2, y2], [base[0] + nn[0] * hw, base[1] + nn[1] * hw], [base[0] - nn[0] * hw, base[1] - nn[1] * hw]], '\\bord0\\shad1\\4a&HA0&\\1c&HFFFFFF&'));
  }
}));
// sous-titres mot à mot
BLOCKS.forEach((b, bi) => b.words.forEach((w, i) => {
  const t0 = b.vstart + (w.start - b.start), nxt = b.words[i + 1], nb = BLOCKS[bi + 1];
  let t1 = nxt ? b.vstart + (nxt.start - b.start) : b.vstart + (w.end - b.start) + 0.12;
  if (!nxt && nb) t1 = Math.min(t1, nb.vstart + (nb.words[0].start - nb.start));
  t1 = Math.min(t1, b.vstart + (w.end - b.start) + 0.35);
  add(t0, t1, `{\\an5\\pos(540,1527)}${w.w}`, 2, 'Cap');
}));
fs.writeFileSync(`${TMP}/overlay.ass`, `[Script Info]
ScriptType: v4.00+
PlayResX: ${W}
PlayResY: ${H}
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,Inter Black,56,&H00FFFFFF,&H00FFFFFF,&H00000000,&H90000000,0,0,0,0,100,100,0,0,1,0,3,5,0,0,0,1
Style: Shp,Inter Black,20,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,7,0,0,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
${ev.join('\n')}
`);

// ---- Rendu final (filigrane mobile + sous-titres + voix) ----
const OUT = `${DIR}/${OUT_NAME}${VOICE ? '_final' : '_brouillon'}.mp4`;
const subs = `subtitles=filename=tmp/overlay.ass:fontsdir=fonts`;
const args = ['-v', 'error', '-y', '-i', 'tmp/base.mp4'];
let fc, ai = null;
if (VOICE) {
  const list = [];
  BLOCKS.forEach((b, bi) => { // piste voix construite à part (évite le blocage ffmpeg)
    const piece = `${TMP}/a_${String(bi).padStart(2, '0')}.wav`;
    ff(['-ss', b.start.toFixed(3), '-t', Math.min(b.adur, b.qdur).toFixed(3), '-i', VOICE, '-af', 'apad', '-t', b.qdur.toFixed(4), '-ar', '48000', '-ac', '2', piece]);
    list.push(`file '${piece}'`);
  });
  fs.writeFileSync(`${TMP}/alist.txt`, list.join(String.fromCharCode(10)));
  ff(['-f', 'concat', '-safe', '0', '-i', `${TMP}/alist.txt`, '-af', 'loudnorm=I=-14:TP=-1.5', '-ar', '48000', `${TMP}/voice_track.wav`]);
  args.push('-i', 'tmp/voice_track.wav'); ai = 1;
}
if (LOGO) {
  const li = ai === null ? 1 : 2;
  args.push('-loop', '1', '-i', LOGO);
  // filigrane : transparent, va-et-vient gauche-droite (11 s) et haut-bas (7,3 s), jamais hors cadre
  fc = `[${li}:v]scale=${WM_W}:-1,format=rgba,colorchannelmixer=aa=${WM_ALPHA}[lg];` +
    `[0:v][lg]overlay=x='(W-w)/2+(W-w)/2*0.9*sin(2*PI*t/11)':y='(H-h)/2+(H-h)/2*0.85*sin(2*PI*t/7.3)':shortest=1[wm];[wm]${subs}[vout]`;
} else {
  fc = `[0:v]${subs}[vout]`;
}
args.push('-filter_complex', fc, '-map', '[vout]');
if (ai !== null) args.push('-map', `${ai}:a`, '-c:a', 'aac', '-b:a', '192k');
args.push('-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-t', TOTAL.toFixed(3), '-movflags', '+faststart', OUT);
execFileSync('ffmpeg', args, { cwd: DIR, stdio: 'inherit' });
fs.writeFileSync(`${TMP}/timeline.json`, JSON.stringify(BLOCKS.map((b) => ({ text: b.text, vstart: b.vstart, dur: b.qdur,
  segs: b.segs.map((s) => ({ k: s.k, a: s.a, b: s.b, t: s.t, speed: s.speed, t0: s.t0, dur: s.dur })) })), null, 1));
console.log('OK', OUT, 'durée', TOTAL.toFixed(2) + 's');
```

## ANNEXE B : mkwords.js (aligner la transcription sur le script)

```js
// node mkwords.js stt.json -> words.json  (stt.json = {"segments":[{text,start,end},...]} renvoyé par speech_to_text)
const fs = require('fs');
const segs = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).segments;
// À ADAPTER à chaque vidéo : nombres écrits en chiffres par la transcription -> mots du script
const SPLIT = { '51': ['cincuenta', 'y', 'uno'], '3': ['tres', 'a'], '0': ['cero'], '4': ['cuatro', 'a'] };
// Mots ajoutés par la transcription à supprimer : [mot, mot précédent, mot suivant]
const DROP = [];
const out = [];
for (let i = 0; i < segs.length; i++) {
  const s = segs[i];
  if (SPLIT[s.text]) {
    const st = s.start, en = s.end;
    const parts = SPLIT[s.text], d = (en - st) / parts.length;
    parts.forEach((p, k) => out.push({ w: p, start: st + k * d, end: st + (k + 1) * d }));
    continue;
  }
  const low = (x) => (x || '').toLowerCase();
  if (DROP.some(([w, p, n]) => low(s.text) === w && low(segs[i - 1]?.text) === p && low(segs[i + 1]?.text) === n)) { out[out.length - 1].end = s.end; continue; }
  out.push({ w: s.text, start: s.start, end: s.end });
}
fs.writeFileSync('words.json', JSON.stringify(out));
console.log(out.length, 'mots');
```

## ANNEXE C : tighten.js (supprimer les blancs de la voix)

```js
// node tighten.js voice.wav words.json 0.95  -> voice_tight.wav + words_tight.json
const fs = require('fs');
const { execFileSync, spawnSync } = require('child_process');
const [, , IN, WORDS, TEMPO = '1'] = process.argv;
const tempo = parseFloat(TEMPO), KEEP = 0.05;
const r = spawnSync('ffmpeg', ['-i', IN, '-af', 'silencedetect=noise=-38dB:d=0.09', '-f', 'null', '-'], { encoding: 'utf8' });
const st = [...r.stderr.matchAll(/silence_start: ([0-9.]+)/g)].map((m) => +m[1]);
const en = [...r.stderr.matchAll(/silence_end: ([0-9.]+)/g)].map((m) => +m[1]);
const sil = st.map((s, i) => [s, en[i]]).filter(([s, e]) => e !== undefined && s > 0.05);
const cuts = sil.map(([s, e]) => [s + KEEP / 2, e - KEEP / 2]).filter(([a, b]) => b > a);
const removedBefore = (t) => cuts.reduce((acc, [a, b]) => acc + (t >= b ? b - a : t > a ? t - a : 0), 0);
const map = (t) => (t - removedBefore(t)) / tempo;
const keepExpr = 'not(' + cuts.map(([a, b]) => `between(t,${a.toFixed(4)},${b.toFixed(4)})`).join('+') + ')';
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', IN, '-af', `aselect='${keepExpr}',asetpts=N/SR/TB,atempo=${tempo}`, '-ar', '48000', 'voice_tight.wav'], { stdio: 'inherit' });
const words = JSON.parse(fs.readFileSync(WORDS, 'utf8')).map((w) => ({ w: w.w, start: map(w.start), end: map(w.end) }));
fs.writeFileSync('words_tight.json', JSON.stringify(words));
const d = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', 'voice_tight.wav'], { encoding: 'utf8' }).stdout.trim();
console.log(cuts.length, 'blancs coupés, nouvelle durée', d + 's');
```

<div class="box green">

**Résumé en une phrase pour Claude.** Trouve le but le plus vu des dernières 24 h sur YouTube et récupère son clip. Analyse-le image par image et écris en espagnol un script chronologique d'environ 1 minute : accroche-verdict, contexte, apparition du buteur, geste, trajectoire, tension, « ¡Golazo! » au moment exact où le ballon entre, bilan. Monte la vidéo avec `build.js` :

- caméra qui suit l'action ;
- image toujours fidèle à la voix ;
- ralentis interpolés et gels courts avec stickers au pixel près ;
- transitions `smoothleft` entre angles ;
- flous, fond flou, sous-titres mot à mot et filigrane mobile.

Contrôle le minutage avec `DRY=1`, vérifie tout image par image, puis livre la vidéo avec le titre, la description, les hashtags, les tags et le récapitulatif des crédits.

</div>
