# Respire : site vitrine des céramiques de Yara

Site vitrine toujours à jour des pièces disponibles, **sans back-office** : Yara dépose des photos dans Google Drive, valide d'un clic dans un mail, et gère réservations et ventes avec des boutons dans ses mails. Pas de vente en ligne. Coût : 0 € hors nom de domaine.

> État au 5 décembre 2026 : **mécanique complète, testée en local avec des pièces fictives**. Rien n'est encore installé sur les comptes de Yara. Voir « Avant la mise en ligne ».

## Le parcours

```
Yara dépose un dossier « bol » dans Drive/Respire/À publier
  │  (Apps Script vérifie toutes les 10 min ; dépôt « terminé » = inchangé depuis 10 min, au moins 3 photos)
  ▼
GitHub Actions « analyse » : mesure OpenCV (carte rose = échelle), prix (grille), texte (Gemini)
  ▼
Mail à Yara : photos retenues, photos de mesure écartées, dimensions, prix, texte  →  [Publier] [Corriger]
  ▼  (clic → page de confirmation → clic : les antivirus de messagerie ne déclenchent rien seuls)
Dossier déplacé dans « En ligne », GitHub Actions « site » met le site à jour (quelques minutes)
  ▼
Visiteur : « Je la veux » → la pièce passe en « Réservée » immédiatement
  ▼
Mail à Yara  →  [Répondre à l'acheteur] [Vendue] [Annuler la réservation]
  • relance à J+7 puis chaque semaine tant qu'elle n'a pas cliqué (aucune expiration)
  • Annuler : pièce de nouveau disponible + mail aux visiteurs qui ont cliqué « Me prévenir »
  • Vendue : pièce retirée du site, dossier déplacé dans « Vendues »
    (déplacer le dossier à la main dans « Vendues » a le même effet)
```

## Organisation du code

| Dossier | Rôle |
|---|---|
| `site/` | Site statique (GitHub Pages) : catalogue, fenêtres « Je la veux » et « Me prévenir », mentions légales, confidentialité |
| `apps-script/` | Code Google Apps Script (compte de Yara) : registre Google Sheet, détection des dépôts, mails, boutons, formulaire « Corriger », réservations, relances, purge |
| `pipeline/` | Python lancé par GitHub Actions : `measure.py` (OpenCV), `pricing.py`, `describe.py` (Gemini), `analyse.py`, `sync.py` |
| `config/` | `settings.yaml` (carte, Gemini, site) et `pricing.yaml` (grille de prix) |
| `.github/workflows/` | `analyse.yml`, `site.yml` (synchronisation et déploiement), `tests.yml` |
| `dev/` | Simulateur local (`sim.js`), générateur de pièces fictives, démo |
| `tests/` | Test de la mesure, test de bout en bout |

Le registre (Google Sheet « Respire – registre ») est la source de vérité. Le site n'en reçoit qu'une copie publique : jamais de données d'acheteur ni de photos de mesure. Les photos publiées sont redimensionnées et **débarrassées de leurs métadonnées** (dont la position GPS de l'atelier).

## Tester en local (aucun compte nécessaire)

```bash
python3 -m venv .venv && .venv/bin/pip install -r pipeline/requirements.txt
```

```bash
node dev/sim.js
```

Puis ouvrir http://localhost:8787/ (le site) et http://localhost:8787/admin (les coulisses : boîte d'envoi Gmail simulée, registre, boutons « Scanner Drive » et « Avancer de 7 jours »). Le Drive simulé est le dossier `dev/drive/Respire/`. Le simulateur exécute le **vrai** code Apps Script avec des doublures de Google.

```bash
node dev/demo.js
```

```bash
node tests/e2e.js
```

```bash
.venv/bin/python dev/make_fake_pieces.py /tmp/respire/drive && .venv/bin/python tests/test_measure.py /tmp/respire/drive
```

`demo.js` prépare 5 pièces publiées dont une réservée. `e2e.js` rejoue tout le parcours (11 vérifications), simulateur lancé. Si le dossier `dev/photos-instagram/` (hors git) contient des photos nommées `bol-0.jpg`, `vase-0.jpg`…, elles servent de photos de présentation dans la démo.

**Limite :** la mesure n'a été validée que sur des images de synthèse (écart 0 %). Cela prouve la mécanique, **pas la précision réelle**, à mesurer sur les 5 pièces test.

## Avant la mise en ligne

### Ce qui manque (cadrage, « En attente »)
- [ ] Dimensions exactes de la carte Respire → `config/settings.yaml` (85 × 55 mm par défaut, **non vérifié**)
- [ ] Prix actuels de Yara et céramistes de référence → `config/pricing.yaml` (**grille fictive**)
- [ ] 5 pièces test (photos et mesures à la règle) → réglage des couleurs de la carte et mesure de la précision
- [ ] Compte GitHub de Yara
- [ ] Maquette graphique (proposition « terre mouchetée » à faire valider par Yara ; logo en 150 px tiré d'Instagram : demander le fichier d'origine)
- [ ] Mentions légales : nom, statut, adresse de contact (crochets dans `site/mentions-legales.html`)

### Installation (tous les comptes au nom de Yara)
1. **GitHub** : créer le dépôt public, y pousser ce code, activer Pages (« Source : GitHub Actions »), domaine personnalisé `respire-ceramique.fr`.
2. **Apps Script** (connecté au compte de Yara) : nouveau projet, y copier `apps-script/` (à la main, ou avec `clasp`), lancer `setup()` une fois et autoriser. Le journal affiche la clé `RESPIRE_KEY`.
3. **Déployer** Apps Script en « Application web » (exécuter en tant que : moi ; accès : tout le monde), puis renseigner dans les propriétés du script : `WEBAPP_URL`, `GITHUB_REPO` (`compte/depot`) et `GITHUB_TOKEN`. Ce jeton GitHub doit être à portée fine, limité à ce dépôt, avec la permission « Contents : read and write », nécessaire pour `repository_dispatch` (à revérifier).
4. **Gemini** : créer une clé dans Google AI Studio, **sans jamais relier de carte bancaire** au projet Google.
5. **Secrets GitHub** : `RESPIRE_WEBAPP_URL`, `RESPIRE_KEY`, `GEMINI_API_KEY`.
6. **DNS chez Amen** : enregistrements A/AAAA vers GitHub Pages et CNAME `www`. Prendre les valeurs dans la documentation GitHub Pages au moment de le faire.
7. Faire valider les textes légaux, puis déposer les 5 pièces test.

### Points à revérifier (non vérifiés à ce jour)
- Quotas gratuits : Apps Script (durée d'exécution des déclencheurs, nombre de mails par jour pour un compte Gmail personnel), GitHub Actions (gratuit pour un dépôt public ?), Gemini (offre gratuite et nom du modèle dans `settings.yaml`).
- `getThumbnail()` de Drive : Drive peut ne pas avoir encore calculé la vignette d'une photo tout juste déposée ; le mail affiche alors « aperçu indisponible ».
- Fonctions appelables à distance : dans une page Apps Script, `google.script.run` peut appeler toute fonction dont le nom ne finit pas par `_`. Les seules concernées (`runAction`, `saveCorrection`) vérifient la signature ; `setup`, `scanJob` et `dailyJob` sont sans risque si on les relance.
- Durée de conservation des données d'acheteurs : 12 mois proposés (`CFG.PURGE_MONTHS`), à valider.

## Choix et garde-fous
- **Rien ne part en ligne sans le clic de Yara.** L'analyse n'écrit que dans le registre.
- **Boutons signés** : chaque lien de mail porte une signature HMAC ; un lien modifié est refusé. Le clic ouvre une page de confirmation.
- **Aucune donnée d'acheteur envoyée à Gemini** ; seules des photos de présentation, ré-encodées sans métadonnées, lui sont envoyées.
- **Anti-abus** : champ piège contre les robots, 5 réservations par heure au maximum, une pièce réservée ne peut pas l'être deux fois.
- Une pièce non ronde (porte-savon) est mesurée en longueur × largeur ; une pièce ronde par son diamètre. La vue de dessus est corrigée de la perspective grâce à la focale indiquée dans la photo (EXIF).
