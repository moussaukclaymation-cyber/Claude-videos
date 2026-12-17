# Consignes vidéos « analyse de but » (@kalaboch11)

> Le guide complet est dans `master_prompt/MASTER_PROMPT_v2.md` (version PDF à côté). Le suivre pour chaque nouvelle vidéo.

## Étape 0 – Choix du but (à chaque nouvelle vidéo)
1. Rechercher le but le plus regardé / le plus viral des dernières 24 h sur YouTube :
   `yt-dlp --flat-playlist --playlist-end 15 --print "%(id)s | %(view_count)s | %(duration)s | %(channel)s | %(title)s" "https://www.youtube.com/results?search_query=<golazo|goal|gol>&sp=CAMSAggC"`
   (filtre « aujourd'hui » + tri par vues). Garder le clip d'un seul but avec le plus de vues.
2. Récupérer la vidéo de ce but (YouTube bloque le téléchargement depuis le cloud : le faire sur l'ordinateur de l'utilisateur via Remote Control, ou lui demander de l'envoyer).
3. Puis suivre le MASTER PROMPT habituel (étapes 0 à 10).

## Règles de montage retenues
- Espagnol, voix Fish Audio d30dcf18c9df4fc888256af6dee93181 (s2.1-pro), logo client en filigrane 35 %.
- Caméra qui suit l'action (TRACKS), script chronologique du début à la fin de l'action.
- L'image montre toujours ce que dit la voix ; arrêts sur image courts, seulement pour désigner un joueur nommé.
- Changements d'angle fluides (transition `smoothleft` 0,4 s), jamais de coupe sèche entre angles.
- Demander l'accord pour les crédits Fish Audio une fois par vidéo.
