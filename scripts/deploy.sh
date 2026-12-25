#!/usr/bin/env bash
set -euo pipefail

repo="${1:-/opt/microeconomics-learning-workbench}"
source_config="$repo/infra/nginx/microeconomics-learning-workbench.conf"
source_app_config="$repo/infra/nginx/microeconomics-learning-workbench-app.conf"
source_limits="$repo/infra/nginx/microeconomics-learning-workbench-limits.conf"
target_config="/etc/nginx/sites-available/microeconomics-learning-workbench.conf"
target_app_config="/etc/nginx/snippets/microeconomics-learning-workbench-app.conf"
enabled_config="/etc/nginx/sites-enabled/microeconomics-learning-workbench.conf"
target_limits="/etc/nginx/conf.d/microeconomics-learning-workbench-limits.conf"
web_dir="$repo/web"
api_env="/etc/microeconomics/api.env"
api_dir="$repo/api"
api_service_source="$repo/infra/systemd/microeconomics-api.service"
api_service_target="/etc/systemd/system/microeconomics-api.service"
backup_service_source="$repo/infra/systemd/microeconomics-backup.service"
backup_timer_source="$repo/infra/systemd/microeconomics-backup.timer"
health_service_source="$repo/infra/systemd/microeconomics-healthcheck.service"
health_timer_source="$repo/infra/systemd/microeconomics-healthcheck.timer"
sync_service_source="$repo/infra/systemd/microeconomics-workbench-sync.service"
sync_timer_source="$repo/infra/systemd/microeconomics-workbench-sync.timer"
backup_key="/etc/microeconomics/backup.key"

if [[ "$EUID" -ne 0 ]]; then
    echo "deploy.sh must run as root" >&2
    exit 1
fi

if [[ ! -f "$source_config" ]]; then
    echo "missing nginx configuration: $source_config" >&2
    exit 1
fi

if [[ ! -f "$source_app_config" ]]; then
    echo "missing nginx application configuration: $source_app_config" >&2
    exit 1
fi

if [[ ! -f "$source_limits" ]]; then
    echo "missing nginx limit configuration: $source_limits" >&2
    exit 1
fi

if [[ ! -f "$web_dir/package.json" || ! -f "$web_dir/package-lock.json" ]]; then
    echo "missing web application manifest: $web_dir" >&2
    exit 1
fi

if ! command -v npm >/dev/null 2>&1; then
    echo "npm is required to build the web application" >&2
    exit 1
fi

if [[ ! -f "$web_dir/node_modules/.package-lock.json" ]] ||
   [[ "$web_dir/package-lock.json" -nt "$web_dir/node_modules/.package-lock.json" ]]; then
    (
        cd "$web_dir"
        npm ci --no-audit --no-fund
    )
fi

(
    cd "$web_dir"
    export NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=768}"
    npm run build
)

if [[ ! -f "$web_dir/dist/index.html" ]]; then
    echo "web build did not produce dist/index.html" >&2
    exit 1
fi

if [[ -f "$api_dir/package.json" && -f "$api_dir/package-lock.json" ]]; then
    if [[ ! -f "$api_env" ]]; then
        echo "missing API environment: $api_env" >&2
        exit 1
    fi
    (
        cd "$api_dir"
        if [[ ! -f node_modules/.package-lock.json ]] ||
           [[ package-lock.json -nt node_modules/.package-lock.json ]]; then
            npm ci --no-audit --no-fund
        fi
        export NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=768}"
        npm run build
    )
    install -d -m 0750 /var/lib/microeconomics-learning-workbench/uploads
    install -d -m 0700 /var/backups/microeconomics
    install -d -m 0755 /var/www/acme-challenge
    if [[ ! -f "$backup_key" ]]; then
        (umask 077 && openssl rand -hex 32 > "$backup_key")
        chmod 600 "$backup_key"
    fi
    if [[ -f "$api_service_source" ]]; then
        install -m 0644 "$api_service_source" "$api_service_target"
        install -m 0644 "$backup_service_source" /etc/systemd/system/microeconomics-backup.service
        install -m 0644 "$backup_timer_source" /etc/systemd/system/microeconomics-backup.timer
        install -m 0644 "$health_service_source" /etc/systemd/system/microeconomics-healthcheck.service
        install -m 0644 "$health_timer_source" /etc/systemd/system/microeconomics-healthcheck.timer
        if [[ -f "$sync_service_source" && -f "$sync_timer_source" ]]; then
            install -m 0644 "$sync_service_source" /etc/systemd/system/microeconomics-workbench-sync.service
            install -m 0644 "$sync_timer_source" /etc/systemd/system/microeconomics-workbench-sync.timer
        fi
        systemctl daemon-reload
        systemctl enable microeconomics-api.service >/dev/null
        systemctl enable --now microeconomics-backup.timer >/dev/null
        systemctl enable --now microeconomics-healthcheck.timer >/dev/null
        systemctl restart microeconomics-api.service
        for _ in $(seq 1 30); do
            if curl -fsS http://127.0.0.1:3000/api/health >/dev/null; then
                break
            fi
            sleep 1
        done
        curl -fsS http://127.0.0.1:3000/api/health >/dev/null
    fi
else
    echo "API application missing; deploying the static site only" >&2
fi

if ! cmp -s "$source_config" "$target_config"; then
    install -m 0644 "$source_config" "$target_config"
fi

install -d -m 0755 /etc/nginx/snippets
if ! cmp -s "$source_app_config" "$target_app_config"; then
    install -m 0644 "$source_app_config" "$target_app_config"
fi

if ! cmp -s "$source_limits" "$target_limits"; then
    install -m 0644 "$source_limits" "$target_limits"
fi

ln -sfn "$target_config" "$enabled_config"
nginx -t
systemctl reload nginx

printf 'deployed %s\n' "$(git -C "$repo" rev-parse --short HEAD)"
