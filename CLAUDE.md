# Écoutes musique

App web d'analyse d'écoutes musicales : Angular, site 100 % statique, interface en français, utilisable sur mobile.

## Confidentialité (non négociable)

- Le dépôt est public : aucune donnée personnelle dans le code, les tests, la doc ou les commits (nom, e-mail, chemin local, extrait d'export réel, même anonymisé).
- Les vrais exports vont dans `donnees-perso/`, ignoré par Git. Ne jamais utiliser `git add -f`.
- Les tests utilisent uniquement des données fictives générées.
- Aucune donnée ne sort du navigateur : pas de backend, compte, statistiques, police ou script externes. La CSP de `src/index.html` le garantit, ne pas l'assouplir.
- « Copier mon résumé » copie au clic un texte (noms, titres, totaux) dans le presse-papiers, que l'utilisateur colle où il veut. L'app ne l'envoie jamais elle-même à une IA.
- Ne jamais stocker `ip_addr` ni `user_agent` : le parseur recopie les champs utiles un par un.
- Commits avec une adresse `noreply` GitHub.

## Architecture (`src/app/`)

- `modele/` : type commun `Ecoute`
- `parseurs/` : un parseur par source (v1 Spotify, v2 YouTube Music)
- `import/` : Web Worker, ZIP → parseur → IndexedDB
- `stockage/` : accès IndexedDB
- `calculs/` : fonctions pures testées, sans Angular ni DOM
- `demo/` : générateur de données fictives
- `pages/` : interface. Couleurs et police communes dans `src/styles.css` (style « disque ») ; police incluse dans le site, jamais chargée d'ailleurs

## Règles métier

- Une écoute compte à partir de 30 s (seuil configurable, appliqué au calcul et non à l'import).
- Le temps d'écoute additionne toutes les durées, même sous le seuil.
- `ts` Spotify = fin d'écoute en UTC. Date affichée = début (`ts - ms_played`), en heure locale.
- Identifiant = source + `ts` + URI + `ms_played` : réimporter ne crée pas de doublon.
- Les données fictives ont `source: "demo"` et sont effacées au premier vrai import, jamais mélangées.
- YouTube Music : ni durée ni album. Une écoute sans durée compte toujours, avec un temps nul. Les vidéos YouTube ordinaires sont ignorées. Une date HTML incomprise est comptée illisible, jamais devinée.
- Un titre se regroupe par artiste + titre, pas par URI.
- Variantes d'écriture d'un artiste (majuscules, accents, ponctuation, « et » / « & ») : réunies au chargement sous l'écriture la plus écoutée, titres compris. Rien n'est modifié dans les écoutes enregistrées.
- Fusion (« Nom B » est « Artiste A ») : réglage de l'appareil, réversible, appliqué au chargement après les variantes et avant les rattachements. Tout passe sous le nom choisi, titres et albums compris. Rien n'est modifié dans les écoutes enregistrées.
- Versions d'un titre (« Artiste - Titre (Clip officiel) », audio, paroles, majuscules) : réunies au chargement, après les fusions, sous le titre écrit sans mention. Live, remix, remasters et invités restent à part : au moindre doute, ne pas réunir. « Artiste - » n'est retiré que des titres YouTube. Rien n'est modifié dans les écoutes enregistrées.
- Rattachement (« Groupe A » compte comme « Artiste B ») : réglage de l'appareil, réversible, appliqué au calcul des tops artistes et des artistes oubliés. Titres, albums et écoutes gardent le vrai nom. Un seul niveau, jamais de chaîne.
- Barre d'un artiste (tops) : une bande par titre, cinq couleurs qui se répètent. Au-delà du cinquième titre, ceux sous 1 % de ses écoutes sont réunis en gris.
- Obsession : au moins 3 % de toutes les écoutes sur 30 jours, avec un minimum de 5 écoutes (la période s'allonge tant que ce rythme tient), puis au moins trois fois moins : dans les 90 jours suivants, pas plus d'écoutes en tout que pendant le pic. Avec moins de 90 jours de recul : « en ce moment ». Si aucun titre ne convient, les 5 plus proches sont montrés comme « presque ».
- Artiste oublié : au moins 50 écoutes, aucune dans les 12 mois avant la dernière écoute importée.

## Méthode

- TypeScript strict, pas de `any`.
- Peu de dépendances : préférer la plateforme web.
- Petites étapes, un commit par étape, build et tests au vert avant chaque commit.

## Commandes

- `npm start` : serveur local
- `npm test -- --watch=false` : tests
- `npm run build` : build de production

## Déploiement

Chaque envoi sur `main` lance `.github/workflows/deployer.yml` : tests, build, puis publication sur GitHub Pages. Ne jamais envoyer (`git push`) sans accord explicite.
