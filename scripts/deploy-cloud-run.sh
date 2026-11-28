#!/usr/bin/env bash
# Build the site and deploy it to Cloud Run as the service "planchette-kit".
#
#   PROJECT=my-gcp-project ./scripts/deploy-cloud-run.sh
#   PROJECT=my-gcp-project REGION=europe-west1 ./scripts/deploy-cloud-run.sh
#
# PROJECT is required and is never stored in the repo. REGION defaults to us-central1.
# Needs: npm, gcloud (signed in, with Cloud Run, Cloud Build and Artifact Registry enabled).
set -euo pipefail

: "${PROJECT:?Set PROJECT to the Google Cloud project ID, e.g. PROJECT=my-project $0}"
REGION="${REGION:-us-central1}"
SERVICE="planchette-kit"

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$repo_root"

npm run build
[ -f dist/index.html ] || { echo "dist/index.html is missing after the build." >&2; exit 1; }

# `gcloud run deploy --source` looks for a file named Dockerfile at the top of the source
# folder, not in deploy/. So the upload is staged: exactly the three paths that
# .gcloudignore allows, with deploy/Dockerfile placed at the top. The Dockerfile's COPY
# paths (deploy/nginx.conf, dist/) are the same in the repo and in the stage.
stage="$(mktemp -d)"
trap 'rm -rf "$stage"' EXIT
mkdir "$stage/deploy"
cp deploy/Dockerfile "$stage/Dockerfile"
cp deploy/nginx.conf "$stage/deploy/nginx.conf"
cp -R dist "$stage/dist"

(
  cd "$stage"
  gcloud run deploy "$SERVICE" \
    --source . \
    --region "$REGION" \
    --project "$PROJECT" \
    --allow-unauthenticated \
    --port 8080 \
    --min-instances 0 \
    --max-instances 2 \
    --memory 256Mi
)

url="$(gcloud run services describe "$SERVICE" --region "$REGION" --project "$PROJECT" --format='value(status.url)')"
echo "Service URL: $url"
