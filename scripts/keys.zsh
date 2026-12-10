# Usage: source scripts/keys.zsh — exports the Qwen key and base URL from 1Password into this shell only.
export QWEN_API_KEY="$(op read 'op://Employee/val2ouapsicsag4e6xxvymgsxy/password')"
export QWEN_BASE_URL="$(op item get val2ouapsicsag4e6xxvymgsxy --vault Employee --format json | jq -r '.urls[0].href')"
