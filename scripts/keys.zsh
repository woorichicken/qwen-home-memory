# Usage: source scripts/keys.zsh
# Loads QWEN_API_KEY / QWEN_BASE_URL from .env (chmod 600, gitignored). If .env is missing, reads them once
# from 1Password (the vault stays the source of truth) and writes .env. Bun also loads .env on its own.
if [ ! -s .env ]; then
  _qwen_key="$("$HOME/.local/bin/op-agent" read op://Agents/6ccueugtyyum7p2ouyaksmalcm/password)" || return 1
  _qwen_url="$("$HOME/.local/bin/op-agent" item get 6ccueugtyyum7p2ouyaksmalcm --vault Agents --format json | jq -r '.urls[0].href')" || return 1
  [ -n "$_qwen_key" ] && [ -n "$_qwen_url" ] || return 1
  umask 077
  printf 'QWEN_API_KEY=%s\nQWEN_BASE_URL=%s\n' "$_qwen_key" "$_qwen_url" > .env
  chmod 600 .env
  unset _qwen_key _qwen_url
fi
set -a; . ./.env; set +a
