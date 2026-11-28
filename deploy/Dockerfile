# Planchette Kit on Cloud Run: nginx serving the built dist/ as a static site.
# dist/ is built on the developer's machine (`npm run build`) before deploy, not in the image.
# The tag is pinned to an exact version (stable branch 1.30, published 2026-10-19).
FROM nginxinc/nginx-unprivileged:1.30.6-alpine

# Replaces the image's default server block. The file holds one `server { }`, which the
# image's nginx.conf includes from conf.d/.
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY dist/ /usr/share/nginx/html/

# Cloud Run sends traffic to 8080 (set by --port in scripts/deploy-cloud-run.sh).
EXPOSE 8080
