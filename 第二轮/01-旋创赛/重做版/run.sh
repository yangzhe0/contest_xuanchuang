#!/bin/sh
set -eu
cd "$(dirname "$0")"
umask 077
export PORT="${PORT:-24186}"
exec node server.mjs
