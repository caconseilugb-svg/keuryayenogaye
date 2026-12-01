# KEUR YAYE NOGAYE COSMATIQUE — Suivi des ventes

Application web de suivi quotidien des ventes (cosmétiques & soins), en FCFA.
**Stack** : React + TypeScript (Vite) · Tailwind CSS · Supabase (base de données + authentification) · Netlify (hébergement).

Fonctions : connexion par email/mot de passe (compte créé dans Supabase, pas d'inscription publique) ; ventes du jour (Wave, Orange Money, Espèces, Carte) avec cliente, canal de vente (Instagram, WhatsApp…), remise, livraison facturée et paiement partiel (« reste à payer », bouton Solder) ; suppression annulable ; dépenses ; pas de catalogue : on saisit directement le produit vendu, et les produits déjà vendus sont proposés ensuite avec leur dernier prix ; bilan par période (7 j, 30 j, mois, personnalisée) avec comparaison, bénéfice net, produits les plus rentables, clientes fidèles ; exports CSV (ventes avec coût et bénéfice, dépenses) ; rapport imprimable ; **reçus et factures PDF** (bouton « Reçu » sur chaque vente : regroupe les achats d'une cliente, affiche remise, livraison et reste à payer, téléchargement ou envoi par WhatsApp), avec logo et numéros Wave / Orange Money ; **page Impayés** (toutes les clientes qui ont un reste à payer, tous jours confondus, avec message de relance WhatsApp prêt) ; **mode hors connexion** (les ventes saisies sans réseau sont gardées sur le téléphone puis envoyées automatiquement au retour d'internet).
Chaque utilisatrice ne voit **que ses propres données** (sécurité RLS de Supabase).

---

## 1. Créer la base Supabase (≈ 5 min)

1. Créez un compte gratuit sur <https://supabase.com> puis **New project** (choisissez une région proche, ex. Paris/Frankfurt, et notez le mot de passe de la base).
2. Dans le projet : **SQL Editor → New query**, collez tout le contenu de `supabase/schema.sql`, cliquez **Run**.
3. **Project Settings → API** : copiez
   - **Project URL**
   - clé **anon / public**
4. **Créer le compte de la boutique** : **Authentication → Users → Add user → Create new user**, saisissez l'email et le mot de passe, cochez **Auto Confirm User**. L'application n'a plus de page d'inscription : seul ce compte peut se connecter. Puis, dans **Authentication → Sign In / Providers**, désactivez **Allow new users to sign up**.
5. **Authentication → URL Configuration** : une fois le site en ligne, mettez l'adresse Netlify dans **Site URL**.

### Mise à jour depuis la v1 (base déjà créée)

Avant de déployer cette version, collez le contenu de `supabase/migrations/002_features.sql` dans **SQL Editor → Run**. Il ajoute les nouvelles colonnes et la table des dépenses sans toucher à vos ventes. Sans cette étape, l'enregistrement des ventes échouera. (Pour une nouvelle installation, `schema.sql` contient déjà tout.)

## 2. Tester en local (optionnel)

Prérequis : Node.js 20+.

```bash
npm install
cp .env.example .env      # puis collez l'URL et la clé anon
npm run dev
```

Ouvrez <http://localhost:5173>, connectez-vous avec le compte créé à l'étape 1.4 : aucun produit n'est créé à l'avance.

## 3. Mettre en ligne sur Netlify

**Option A – via GitHub (recommandée, mises à jour automatiques)**

1. Créez un dépôt GitHub et poussez ce dossier (le fichier `.env` n'est PAS envoyé, il est dans `.gitignore`).
2. Sur <https://app.netlify.com> : **Add new site → Import an existing project** → choisissez le dépôt.
3. Les réglages sont déjà dans `netlify.toml` (build `npm run build`, dossier `dist`).
4. **Site configuration → Environment variables** : ajoutez
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. **Deploy**. Copiez ensuite l'adresse du site dans Supabase → Authentication → URL Configuration → *Site URL*.

**Option B – par glisser-déposer**

```bash
npm install
cp .env.example .env     # remplir les 2 valeurs
npm run build
```
Puis glissez le dossier `dist/` sur <https://app.netlify.com/drop>.

## 4. Installer l'application sur téléphone (PWA)

Le site est une application installable, avec sa propre icône.

- **Android (Chrome)** : ouvrez le site, touchez le bouton **Installer** affiché en haut de l'écran (ou menu ⋮ → *Installer l'application*).
- **iPhone (Safari)** : touchez **Partager** → **Sur l'écran d'accueil**.

L'installation demande que le site soit en **HTTPS** (c'est le cas sur Netlify). L'application se lance ensuite en plein écran, sans barre de navigateur. Les données restent toujours chargées depuis Supabase : la connexion internet est nécessaire pour enregistrer une vente.

Pour changer l'icône, remplacez les images de `public/icons/` (192, 512 et maskable 512 pixels).

## Structure

```
supabase/schema.sql      Tables + sécurité (à exécuter dans Supabase)
netlify.toml             Build + redirection SPA
src/lib/                 Client Supabase, authentification, formats FCFA
src/pages/               Login, Ventes du jour, Bilan, Dépenses
src/components/           Icônes, cartes de stats, formulaire de vente, journal
src/lib/stats.ts         Calculs du jour, filtres (testés)
src/lib/csv.ts           Export CSV sécurisé (testé)
src/lib/pdf.ts           Mini générateur de PDF (sans dépendance)
src/lib/receipt.ts       Mise en page des reçus et factures PDF (testé)
src/lib/offlineQueue.ts  File d'attente des ventes saisies sans réseau + envoi automatique
src/lib/whatsapp.ts      Numéros WhatsApp et message de relance (testé)
src/lib/useSales.ts      Lecture / écriture des ventes
public/                  Icônes, manifest.webmanifest, sw.js (installation PWA)
```

## Notes

- La clé `anon` est publique par conception : la protection des données repose sur les règles RLS du fichier `schema.sql`. Ne mettez **jamais** la clé `service_role` dans l'application.
- Les anciennes données du fichier HTML (stockées dans le navigateur) ne sont pas importées automatiquement ; ressaisissez-les ou demandez un script d'import.
- `npm run check` lance d'un coup les types (`typecheck`), le lint (`lint`) et les tests (`test`). La même vérification tourne automatiquement sur GitHub (`.github/workflows/ci.yml`).
- Les calculs métier (FCFA, dates, marges, CSV) sont dans `src/lib/` et couverts par des tests (`*.test.ts`) : lancez `npm test` après toute modification de ces fichiers.
- La politique de sécurité du navigateur (CSP) est dans `netlify.toml`. Si vous ajoutez un service externe (analytics, autre police…), ajoutez son domaine à la CSP, sinon il sera bloqué.




npm test