#!/usr/bin/env bash
set -euo pipefail

failures=()

for service in nginx postgresql redis-server microeconomics-api; do
    if ! systemctl is-active --quiet "$service"; then
        failures+=("$service")
    fi
done

if ! curl -fsS --max-time 10 "http://127.0.0.1:3000/api/health" >/dev/null; then
    failures+=("api-health")
fi

if ! curl -fsS --max-time 10 "https://115.29.188.27/healthz" >/dev/null; then
    failures+=("public-health")
fi

if [[ ${#failures[@]} -eq 0 ]]; then
    exit 0
fi

logger -t microecon-healthcheck "unhealthy components: ${failures[*]}"

for dep in postgresql redis-server; do
    if ! systemctl is-active --quiet "$dep"; then
        systemctl restart "$dep" || true
    fi
done

systemctl restart microeconomics-api.service || true

if pgrep -f 'acme\.sh' >/dev/null 2>&1; then
    logger -t microecon-healthcheck "acme.sh running; skipping nginx restart"
else
    nginx -t && systemctl reload nginx || systemctl restart nginx.service
fi

for _ in $(seq 1 20); do
    if curl -fsS --max-time 5 "http://127.0.0.1:3000/api/health" >/dev/null && \
       curl -fsS --max-time 5 "https://115.29.188.27/healthz" >/dev/null; then
        exit 0
    fi
    sleep 2
done

logger -t microecon-healthcheck "recovery failed"
exit 1
