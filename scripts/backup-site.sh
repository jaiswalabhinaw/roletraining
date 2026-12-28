#!/bin/bash
# Saves the present commit as a dated backup branch in the PRIVATE repository (origin).
# It never changes an older backup: a second backup on one day gets the time in its name.
set -e
cd "$(dirname "$0")/.."
if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  echo "Note: changes that are not committed are NOT in this backup."
fi
name="backup/site-$(date +%F)"
if [ -n "$(git ls-remote origin "refs/heads/$name")" ]; then
  name="$name-$(date +%H%M)"
fi
git push origin "HEAD:refs/heads/$name"
echo "Saved: $name ($(git rev-parse --short HEAD))"
