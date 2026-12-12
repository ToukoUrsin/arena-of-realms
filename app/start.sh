#!/bin/sh
# Starts the server and starts it again within a second if the process stops (a crash, or the kernel stopping it
# for memory), so the jobs and daily counters it keeps on disk (STATE_FILE, see app/server.mjs) carry over.
# On SIGTERM or SIGINT (a deploy or a stop) it stops the server and exits.
trap 'kill "$pid" 2>/dev/null; wait "$pid"; exit 0' TERM INT
while :; do
  node app/server.mjs &
  pid=$!
  wait "$pid"
  echo "$(date -u +%FT%TZ) server exited with status $?; starting it again" >&2
  sleep 1
done
