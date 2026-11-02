#!/bin/sh
exec node --env-file=.env.local --env-file=.server/runtime.env server.mjs
