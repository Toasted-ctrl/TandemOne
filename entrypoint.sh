#!/bin/sh
set -eu

if [ -n "${VITE_API_KEY:-}" ]; then
  find /usr/share/nginx/html/assets -name '*.js' -exec \
    sed -i "s|__VITE_API_KEY_PLACEHOLDER__|${VITE_API_KEY}|g" {} +
fi

if [ -n "${VITE_API_BASE_URL:-}" ]; then
  find /usr/share/nginx/html/assets -name '*.js' -exec \
    sed -i "s|__VITE_API_BASE_URL_PLACEHOLDER__|${VITE_API_BASE_URL}|g" {} +
fi

# Optional legal page details, kept in index.html. Free text, so escape it for HTML and then for sed.
set_meta() {
  [ -n "$2" ] || return 0
  value=$(printf '%s' "$2" \
    | sed -e 's/&/\&amp;/g' -e 's/"/\&quot;/g' -e 's/</\&lt;/g' \
    | sed -e 's/[\\&|]/\\&/g')
  sed -i "s|__$1_PLACEHOLDER__|${value}|g" /usr/share/nginx/html/index.html
}
set_meta VITE_PROJECT_NAME "${VITE_PROJECT_NAME:-}"
set_meta VITE_OPERATOR_NAME "${VITE_OPERATOR_NAME:-}"
set_meta VITE_CONTACT_EMAIL "${VITE_CONTACT_EMAIL:-}"

exec nginx -g 'daemon off;'
