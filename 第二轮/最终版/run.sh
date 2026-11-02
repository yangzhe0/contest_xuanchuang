#!/bin/sh
set -eu
cd "$(dirname "$0")"
exec node --env-file=.env.local --env-file=.server/runtime.env server.mjs
