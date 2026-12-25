#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="${PROJECT_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)}"
: "${CAPTURE_URL:?Set CAPTURE_URL to the exact preview URL}"
: "${CAPTURE_DIR:?Set CAPTURE_DIR to the evidence output directory}"
export PROJECT_DIR CAPTURE_URL CAPTURE_DIR

time -p mkdir -p "$CAPTURE_DIR"
time -p node "$PROJECT_DIR/capture.mjs"
