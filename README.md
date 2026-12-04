# 🎬 VideoFlow Studio

**Studio de création vidéo assistée par IA** — planifiez, générez, *swappez* et assemblez vos vidéos au même endroit.

VideoFlow Studio centralise le script, les prompts visuels, les paramètres de *swap* et la structure de montage dans un seul espace de travail : un storyboard ordonné, un suivi d'avancement plan par plan, et un plan de production exportable que n'importe quel moteur externe peut consommer.

> Édition open source (licence MIT). Le studio fonctionne **sans aucune clé d'API** : le mode brouillon / planification est complet, les moteurs de génération, de swap et de montage se branchent ensuite via des webhooks.

---

## ✨ Fonctionnalités

- **Projets vidéo** — format vertical `9:16` ou horizontal `16:9`, cadence (24 / 25 / 30 / 50 / 60 fps), statut de production, brief, preset d'export.
- **Storyboard / plans** — ordre, durée, type de plan (génération, swap, clip existant, montage), accroche, voix off, action, prompt visuel, notes de cohérence.
- **Timeline éditable** — une piste horizontale du montage : glissez un bloc pour réordonner les plans, étirez son bord droit pour ajuster sa durée, cochez un bloc pour l'inclure ou l'exclure du montage, cliquez pour ouvrir le plan dans l'éditeur.
- **Aperçu média & tête de lecture** — chaque bloc affiche sa miniature, et un moniteur d'aperçu suit la tête de lecture déplaçable pour voir le plan avant montage.
- **Import des médias** — dans l'éditeur du plan, importez une vidéo (MP4, WebM, MOV · 200 Mo max.) ou collez un lien de partage ; le média s'affiche dans le bloc de timeline et dans l'aperçu au survol. Les fichiers sont stockés dans `.uploads/` (hors dépôt, surchargeable via `STUDIO_UPLOAD_DIR`) et servis par `/api/studio/media/<fichier>`.
- **Connexion Google (phase 2)** — bouton « Se connecter avec Google » dans l'en-tête (OAuth 2.0, code d'autorisation) ; une fois connecté, chaque média importé est rattaché au compte (`media_assets`). Le studio est privé : la page et les routes `/api/studio/*` exigent une session. Sans identifiants Google, la configuration requise est affichée dans l'interface.
- **Swap encadré** — type de swap (visage, personnage, élément/arrière-plan), références source et cible, zones à préserver, et **attestation de consentement obligatoire** avant enregistrement. Un point de contrôle « Conformité swap » signale tout plan non attesté.
- **Montage** — transitions, rythme, sous-titres, piste audio, durée totale calculée automatiquement, presets d'export (résolution, débit, conteneur, sous-titres incrustés).
- **Plan de production exportable** — JSON versionné (`videoflow.production_plan/v1`) avec checklist qualité, prêt à être envoyé à un moteur externe.
- **Suivi de rendu** — chaque plan porte un statut (`draft`, `queued`, `rendered`, `review`) alimenté par le webhook entrant.

## 🧱 Stack

| Couche | Technologie |
| :--- | :--- |
| Frontend | Next.js 16 (App Router), React 18, Tailwind CSS, lucide-react |
| API | Next.js Route Handlers |
| Base de données | PostgreSQL + Prisma (enum + 5 modèles) |
| Validation | Zod |

## 📥 Cloner le dépôt

```bash
git clone https://github.com/elmannaham/videoflow-studio.git
cd videoflow-studio
```

Le dépôt est autonome : aucune dépendance à Fantazi-Land, à Supabase ou à un compte Base44.

## 🚀 Démarrage rapide

### Option A — Docker Compose (recommandé)

```bash
docker compose up -d
# http://localhost:3000
```

Le service `app` installe les dépendances, applique le schéma Prisma, insère le jeu de démonstration (1 projet, 3 presets) puis lance `next dev`. Les données sont persistées dans le volume `videoflow_data`.

Pour changer le port hôte : `APP_PORT=3010 docker compose up -d`.

### Option B — En local

**1. Installer les dépendances**

```bash
npm install          # lance aussi `prisma generate` (postinstall)
```

**2. Configurer la base de données Prisma**

```bash
cp .env.example .env
```

`.env` ne contient qu'une variable obligatoire :

```bash
DATABASE_URL="postgresql://<utilisateur>:<mot_de_passe>@<hôte>:5432/<base>?schema=public"
```

Sans PostgreSQL local, le plus rapide :

```bash
docker run -d --name videoflow-db -p 5432:5432 \
  -e POSTGRES_USER=videoflow -e POSTGRES_PASSWORD=videoflow -e POSTGRES_DB=videoflow \
  postgres:16-alpine
```

Créer ensuite les tables (`Project`, `SceneShot`, `ExportPreset`, `User`, `MediaAsset`) et, si vous le souhaitez, le jeu de démonstration :

```bash
npm run db:push      # prisma db push : crée / synchronise les tables
npm run db:seed      # optionnel : 1 projet + 3 presets de démonstration
npx prisma studio    # optionnel : explorer les données dans le navigateur
```

> Le schéma utilise `prisma db push` (pas de dossier de migrations) : après une modification de `prisma/schema.prisma`, relancez `npm run db:push`.

**3. Lancer le studio**

```bash
npm run dev          # http://localhost:3000
```

Production : `npm run build && npm start`.

> **Accès via un reverse proxy / tunnel** : Next.js 16 bloque par défaut les requêtes cross-origin vers les assets du serveur de développement. Renseignez `ALLOWED_DEV_ORIGINS` (hôtes séparés par des virgules) pour les autoriser, par exemple `ALLOWED_DEV_ORIGINS=studio.exemple.com docker compose up -d`.

## 🗂️ Structure

```
app/
  page.tsx                      # espace de travail (route /)
  api/studio/                   # projets, plans, réordonnancement, presets, export, webhook
components/studio/              # UI : workspace, liste des plans, éditeur, montage, export
lib/studio/
  constants.ts                  # libellés et couleurs des statuts
  plan.ts                       # durées, timecodes, checklist, plan de production
  service.ts                    # validation + accès Prisma
  types.ts                      # types partagés
prisma/
  schema.prisma                 # Project, SceneShot, ExportPreset
  seed.ts                       # jeu de démonstration idempotent
```

## 🔌 API

Les routes `/api/studio/*` exigent une session (cookie `vf_session`) et répondent `401` sinon ; seul le webhook `render-status` s'authentifie par `x-webhook-secret`.

| Méthode | Route | Rôle |
| :--- | :--- | :--- |
| `GET` / `POST` | `/api/studio/projects` | Lister / créer un projet |
| `GET` / `PATCH` / `DELETE` | `/api/studio/projects/[id]` | Détail, mise à jour, suppression |
| `POST` | `/api/studio/projects/[id]/shots` | Ajouter un plan |
| `POST` | `/api/studio/projects/[id]/shots/reorder` | Réordonner les plans |
| `PATCH` / `DELETE` | `/api/studio/shots/[id]` | Mettre à jour / supprimer un plan |
| `GET` | `/api/studio/presets` | Presets d'export |
| `POST` | `/api/studio/projects/[id]/export` | Construire le plan de production (`{ dispatch: true }` pour l'envoyer au moteur) |
| `POST` | `/api/studio/webhooks/render-status` | Retour de statut d'un moteur externe |
| `GET` | `/api/auth/google/start` | Démarre la connexion Google (redirection OAuth) |
| `GET` | `/api/auth/google/callback` | Retour Google : crée la session et l'utilisateur |
| `POST` | `/api/auth/login` | Connexion email / mot de passe |
| `POST` | `/api/auth/register` | Création de compte email / mot de passe |
| `GET` | `/api/auth/session` | Utilisateur connecté + état de configuration Google |
| `POST` | `/api/auth/logout` | Ferme la session |

### Brancher un moteur externe

1. Renseignez `engine_webhook_url` sur le projet (champ « Moteur externe »).
2. `POST /api/studio/projects/[id]/export` avec `{ "dispatch": true }` envoie le plan de production à cette URL.
3. Le moteur renvoie l'avancement :

```bash
curl -X POST http://localhost:3000/api/studio/webhooks/render-status \
  -H "Content-Type: application/json" \
  -H "x-webhook-secret: $STUDIO_WEBHOOK_SECRET" \
  -d '{"shot_id":"<uuid>","status":"rendered","notes":"Plan rendu en 1080x1920"}'
```

`STUDIO_WEBHOOK_SECRET` est optionnel : s'il est défini, l'en-tête `x-webhook-secret` devient obligatoire.

## 🔐 Connexion (email / mot de passe & Google)

Le studio est réservé aux comptes connectés : sans session valide, la page affiche un écran de connexion et les routes `/api/studio/*` répondent `401`.

Le formulaire de connexion propose deux modes : **email / mot de passe** (compte local, mot de passe haché en scrypt) et, si les identifiants sont renseignés, **Google**. Une fois connecté, chaque média importé est rattaché au compte (`media_assets`) ; la session est un cookie `HttpOnly` signé (HMAC SHA-256, 30 jours), et la déconnexion se fait à côté du nom.

Aucune connexion n'ouvre d'accès à une bibliothèque Google Flow Music : le contenu continue de s'importer manuellement (fichier ou lien de partage).

`AUTH_SECRET` (signature du cookie de session) est requis pour toute connexion.

### Google (optionnel)

**1. Créer un identifiant OAuth**

Dans [Google Cloud Console](https://console.cloud.google.com/apis/credentials) : *Créer des identifiants → ID client OAuth → Application Web*, puis déclarez l'URI de redirection autorisée :

```
http://localhost:3000/api/auth/google/callback
```

L'interface affiche l'URI exacte à déclarer (bouton « Google à configurer ») quand le studio est ouvert depuis une autre adresse.

**2. Renseigner les variables**

```bash
GOOGLE_CLIENT_ID="…apps.googleusercontent.com"
GOOGLE_CLIENT_SECRET="…"
AUTH_SECRET="$(openssl rand -base64 32)"   # signature du cookie de session
# GOOGLE_REDIRECT_URI="https://…/api/auth/google/callback"   # optionnel
```

**3. Utilisation**

Connectez-vous depuis l'en-tête du studio (« Se connecter »), puis « Continuer avec Google ». Sans identifiants Google, le studio reste pleinement utilisable et l'interface indique la configuration manquante ; les imports ne sont alors rattachés à aucun compte.

## ⚖️ Swap : droits et consentement

Toute opération de swap sur une personne réelle exige des **droits** et un **consentement explicite** documentés. L'interface bloque l'enregistrement d'un plan de swap sans attestation, et la checklist du plan de production le vérifie. Vous restez responsable de l'obtention de ces autorisations.

## 📄 Licence

[MIT](./LICENSE)
