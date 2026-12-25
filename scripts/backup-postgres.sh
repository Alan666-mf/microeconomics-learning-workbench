#!/usr/bin/env bash
set -euo pipefail

env_file="${ENV_FILE:-/etc/microeconomics/api.env}"
key_file="${BACKUP_KEY_FILE:-/etc/microeconomics/backup.key}"
backup_dir="${BACKUP_DIR:-/var/backups/microeconomics}"
uploads_dir="${UPLOAD_DIR:-/var/lib/microeconomics-learning-workbench/uploads}"
daily_keep="${DAILY_KEEP:-7}"
weekly_keep="${WEEKLY_KEEP:-4}"

if [[ ! -f "$env_file" || ! -f "$key_file" ]]; then
    echo "missing API environment or backup key" >&2
    exit 2
fi

DATABASE_URL="$(awk -F= '/^DATABASE_URL=/{sub(/^DATABASE_URL=/, ""); gsub(/\r$/, ""); print; exit}' "$env_file")"
DATABASE_URL="${DATABASE_URL#\"}"
DATABASE_URL="${DATABASE_URL%\"}"
DATABASE_URL="${DATABASE_URL#\'}"
DATABASE_URL="${DATABASE_URL%\'}"

if [[ -z "$DATABASE_URL" ]]; then
    echo "DATABASE_URL missing in $env_file" >&2
    exit 2
fi

umask 077
mkdir -p "$backup_dir/daily" "$backup_dir/weekly"
stamp="$(date +%Y%m%d-%H%M%S)"
temporary="$backup_dir/.${stamp}.dump"
temporary_enc="$backup_dir/.${stamp}.dump.enc"
daily_file="$backup_dir/daily/microecon-${stamp}.dump.enc"
uploads_tar="$backup_dir/.${stamp}.uploads.tar.gz"
uploads_enc_tmp="$backup_dir/.${stamp}.uploads.tar.gz.enc"
uploads_daily="$backup_dir/daily/microecon-${stamp}.uploads.tar.gz.enc"

cleanup() {
    rm -f "$temporary" "$temporary_enc" "$uploads_tar" "$uploads_enc_tmp"
}
trap cleanup EXIT

pg_dump \
    --dbname="$DATABASE_URL" \
    --format=custom \
    --no-owner \
    --no-privileges \
    > "$temporary"

openssl enc \
    -aes-256-cbc \
    -salt \
    -pbkdf2 \
    -pass "file:$key_file" \
    -in "$temporary" \
    -out "$temporary_enc"

mv "$temporary_enc" "$daily_file"
sha256sum "$daily_file" > "${daily_file}.sha256"

if [[ -d "$uploads_dir" ]] && [[ -n "$(ls -A "$uploads_dir" 2>/dev/null)" ]]; then
    tar -czf "$uploads_tar" -C "$uploads_dir" .
    openssl enc \
        -aes-256-cbc \
        -salt \
        -pbkdf2 \
        -pass "file:$key_file" \
        -in "$uploads_tar" \
        -out "$uploads_enc_tmp"
    mv "$uploads_enc_tmp" "$uploads_daily"
    sha256sum "$uploads_daily" > "${uploads_daily}.sha256"
fi

if [[ "$(date +%u)" == "7" ]]; then
    cp "$daily_file" "$backup_dir/weekly/"
    cp "${daily_file}.sha256" "$backup_dir/weekly/"
    if [[ -f "$uploads_daily" ]]; then
        cp "$uploads_daily" "$backup_dir/weekly/"
        cp "${uploads_daily}.sha256" "$backup_dir/weekly/"
    fi
fi

find "$backup_dir/daily" -type f \( -name 'microecon-*.dump.enc*' -o -name 'microecon-*.uploads.tar.gz.enc*' \) -mtime "+$daily_keep" -delete
find "$backup_dir/weekly" -type f \( -name 'microecon-*.dump.enc*' -o -name 'microecon-*.uploads.tar.gz.enc*' \) -mtime "+$((weekly_keep * 7))" -delete

printf 'backup-ready %s\n' "$daily_file"
