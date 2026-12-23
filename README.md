# Code ton personnage

Animation interactive pour un stand de salon : un visiteur compose un personnage,
le voit arriver sur le grand écran, puis change une ligne de code et observe l'effet.

## Sur le stand (mode local, sans internet)

### Une seule fois, avec internet

1. Installer [Node.js 26](https://nodejs.org) sur le Mac.
2. Dans le dossier du projet, ouvrir le Terminal et lancer :

   ```bash
   npm ci
   ```

3. Copier le fichier `.env.example` en `.env` et écrire une clé après `CLE_POSTE=`.

### Chaque matin

1. Double-cliquer sur `demarrer-stand.command` (ou lancer `npm run stand`). Laisser la fenêtre ouverte.
2. Ouvrir <http://localhost:3000/ecran>, glisser la fenêtre sur le grand écran et la passer
   en plein écran (`Ctrl + Cmd + F`).
3. Ouvrir <http://localhost:3000/poste> dans une **autre fenêtre**, sur l'écran du poste, et saisir la clé.

Pour arrêter : `Ctrl + C` dans la fenêtre du Terminal. Les personnages sont sauvegardés,
puis effacés automatiquement le lendemain.

## Développement

| Commande | Rôle |
| --- | --- |
| `npm run check` | types, tests unitaires (couverture ≥ 90 %), duplication (< 5 %) |
| `npm run parcours` | parcours complets dans un navigateur |
| `npm run serveur` | serveur seul, après `npm run build` |

| Dossier | Contenu |
| --- | --- |
| `partage/` | règles du langage et messages, communs au serveur et aux interfaces |
| `serveur/` | `domain` (scène), `application` (cas d'usage), `infrastructure` (réseau, fichiers) |
| `interfaces/` | grand écran, poste de code et modules communs |
| `tests/` | parcours complets |

Branches : `main`, `dev`, puis `feature/<nom>`, fusionnée dans `dev` par une pull request.

## État d'avancement

Le lot 1 est en place. Le téléphone, le QR code, la régie, le mode veille et l'hébergement en ligne
relèvent du lot 2.
