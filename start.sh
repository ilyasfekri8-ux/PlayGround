#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="${PROJECT_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)}"
DIST_DIR="$PROJECT_DIR/dist"
PORT="${PORT:-3000}"
OPENCODE_WEB_DIR="${OPENCODE_WEB_DIR:-/home/runner/work/_temp/omgithub-web}"
export PROJECT_DIR DIST_DIR PORT

time -p cd "$PROJECT_DIR"
time -p mkdir -p "$DIST_DIR" "$OPENCODE_WEB_DIR"

# This project is dependency-free static HTML. If a package manifest is added,
# install its declared dependencies and run its build script when provided.
if [[ -f "$PROJECT_DIR/package.json" ]]; then
  if [[ -f "$PROJECT_DIR/package-lock.json" ]]; then
    time -p npm ci --no-audit --no-fund
  else
    time -p npm install --no-audit --no-fund
  fi
  if node -e 'process.exit(require(process.argv[1]).scripts?.build ? 0 : 1)' "$PROJECT_DIR/package.json"; then
    time -p npm run build
  fi
fi

# Build the deployable static directory from the maintained app source.
time -p cp -a "$PROJECT_DIR/public/." "$DIST_DIR/"
time -p node -e 'const fs=require("node:fs"); fs.writeFileSync(process.env.OPENCODE_WEB_DIR+"/deployment-output.json", JSON.stringify({project:process.env.PROJECT_DIR,directory:process.env.DIST_DIR})+"\n")'
time -p node "$PROJECT_DIR/serve.mjs"
