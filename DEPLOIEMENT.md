# Mise en ligne de Respire, pas à pas

Durée : environ 1 h 30, plus le délai de propagation du DNS. Tout se fait **connecté aux comptes de Yara**, sauf le DNS chez Amen.
À la fin, le site est en ligne sur respire-ceramique.fr, vide tant qu'aucune pièce n'est publiée.

> Avant le premier dépôt réel de pièce, compléter les crochets de `site/mentions-legales.html` et `site/confidentialite.html`. Le formulaire collecte des données personnelles.

Valeurs vérifiées le 5 décembre 2026 dans la documentation GitHub (IP de Pages, permission du jeton).

---

## 1. GitHub (compte de Yara)

1. Créer le compte GitHub de Yara (par exemple `respire-ceramique`), avec son adresse Gmail.
2. Créer un dépôt **public**, vide (sans README), par exemple `site`.
3. **Settings → Pages → Build and deployment → Source : « GitHub Actions »**.
4. Pousser le code depuis ce Mac. Dans un terminal, dans le dossier du projet :

```bash
git remote add origin https://github.com/respire-ceramique/site.git
```

```bash
git push -u origin main
```

Git demande une identification : utiliser le compte de Yara (avec `gh auth login`, ou un jeton en guise de mot de passe).
Le workflow « Site » publie alors une première version, sur `https://respire-ceramique.github.io/site/` tant que le domaine n'est pas branché. L'onglet **Actions** montre aussi le workflow « Tests » : il doit passer au vert.

## 2. Apps Script (compte Google de Yara)

1. Ouvrir https://script.google.com/home/usersettings et **activer l'« API Google Apps Script »** (nécessaire à `clasp`).
2. Dans le terminal, depuis le dossier `apps-script` :

```bash
cd apps-script && npx @google/clasp login
```

Le navigateur s'ouvre : choisir le compte de Yara.

```bash
npx @google/clasp create --type standalone --title "Respire" --rootDir .
```

```bash
git checkout appsscript.json && npx @google/clasp push -f
```

`create` peut écraser `appsscript.json` avec un fichier par défaut : le `git checkout` remet le nôtre avant l'envoi.

3. Ouvrir le projet (`npx @google/clasp open`, ou script.google.com) et exécuter la fonction **`setup`** depuis l'éditeur (menu déroulant en haut, puis « Exécuter »).
   - Google affiche « Google n'a pas validé cette application » : c'est normal pour un script personnel. Cliquer sur **Paramètres avancés → Accéder à Respire**, puis autoriser.
   - Le journal affiche la clé à copier : `Clé à copier dans le secret GitHub RESPIRE_KEY : …`
   - Dans Drive, un dossier **Respire** apparaît, avec `À publier`, `En ligne`, `Vendues` et le registre « Respire – registre ».
4. **Déployer → Nouveau déploiement → type « Application web »** : exécuter en tant que **moi**, accès **Tout le monde**. Copier l'URL qui finit par `/exec`.
5. **Paramètres du projet (roue dentée) → Propriétés du script** : ajouter

| Propriété | Valeur |
|---|---|
| `WEBAPP_URL` | l'URL `/exec` de l'étape 4 |
| `GITHUB_REPO` | `respire-ceramique/site` |
| `GITHUB_TOKEN` | le jeton de l'étape 3 ci-dessous |

Après toute modification du code, refaire `npx @google/clasp push -f`, puis **Déployer → Gérer les déploiements → modifier → Nouvelle version**. L'URL `/exec` ne change pas.

## 3. Jeton GitHub pour Apps Script

Sur GitHub (compte de Yara) : **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
- Repository access : **Only select repositories → `site`**
- Permissions → Repository permissions → **Contents : Read and write** (requis pour `repository_dispatch`)
- Expiration : la plus longue proposée. **Noter la date d'expiration** : passé cette date, le site ne se mettra plus à jour.

Coller le jeton dans la propriété `GITHUB_TOKEN` (étape 2.5). Ne le mettre nulle part ailleurs.

## 4. Clé Gemini (compte Google de Yara)

1. https://aistudio.google.com/apikey → **Create API key**.
2. **Ne jamais activer la facturation ni relier de carte bancaire** au projet Google : l'offre gratuite suffit, et la facturation rendrait tout payant.

## 5. Secrets GitHub

Dépôt → **Settings → Secrets and variables → Actions → New repository secret** :

| Secret | Valeur |
|---|---|
| `RESPIRE_WEBAPP_URL` | l'URL `/exec` |
| `RESPIRE_KEY` | la clé affichée par `setup` |
| `GEMINI_API_KEY` | la clé Gemini |

Puis **Actions → Site → Run workflow** pour republier le site, branché cette fois aux réservations.

## 6. Domaine chez Amen

Dans **Domaine et DNS** de respire-ceramique.fr :
1. **Supprimer** les enregistrements A, AAAA et CNAME existants pour `@` (la racine) et `www`, souvent une page de parking Amen. Ne pas toucher aux MX (mail) s'il y en a.
2. Ajouter :

| Type | Nom | Valeur |
|---|---|---|
| A | @ | 185.199.108.153 |
| A | @ | 185.199.109.153 |
| A | @ | 185.199.110.153 |
| A | @ | 185.199.111.153 |
| AAAA | @ | 2606:50c0:8000::153 |
| AAAA | @ | 2606:50c0:8001::153 |
| AAAA | @ | 2606:50c0:8002::153 |
| AAAA | @ | 2606:50c0:8003::153 |
| CNAME | www | respire-ceramique.github.io. |

(le CNAME pointe vers `<compte>.github.io`, **sans** le nom du dépôt)

3. Sur GitHub : **Settings → Pages → Custom domain : `respire-ceramique.fr` → Save**. Avec un déploiement par Actions, c'est ce réglage qui compte, pas un fichier CNAME.
4. Une fois le DNS vérifié (de quelques minutes à 24 h), cocher **Enforce HTTPS**.

## 7. Premier essai réel

1. Dans Drive, `Respire/À publier`, créer un dossier `bol` et y déposer 2 photos de mesure avec la carte, puis 1 ou 2 photos de présentation.
2. Dans les 20 minutes, un mail « Bol à valider » arrive dans le Gmail de Yara. Si rien n'arrive, regarder l'onglet Actions sur GitHub, puis les « Exécutions » du projet Apps Script.
3. Cliquer **Corriger** pour vérifier les dimensions et le prix (la grille est encore fictive), puis **Publier**.
4. Quelques minutes plus tard, la pièce est en ligne. Faire une réservation test depuis un téléphone, puis cliquer **Annuler la réservation** dans le mail reçu.

## En cas de souci

| Symptôme | Où regarder |
|---|---|
| Aucun mail après un dépôt | Apps Script → Exécutions (`scanJob`) ; propriétés `GITHUB_REPO` et `GITHUB_TOKEN` ; GitHub → Actions → « Analyse des dépôts » |
| Mail reçu, mais le site ne bouge pas après « Publier » | GitHub → Actions → « Site » ; jeton expiré ? |
| « Réservations pas encore branchées » sur le site | secret `RESPIRE_WEBAPP_URL` absent : relancer le workflow « Site » |
| Erreur « Clé invalide » dans Actions | `RESPIRE_KEY` différent de la propriété `API_KEY` du script |
| Texte « Gemini indisponible » dans le mail | clé Gemini, quota gratuit, nom du modèle dans `config/settings.yaml` |
