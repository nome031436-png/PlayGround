#!/usr/bin/env bash
set -uo pipefail

: "${CAPTURE_URL:?Set CAPTURE_URL}"
: "${CAPTURE_DIR:?Set CAPTURE_DIR}"

PROJECT_DIR="/home/runner/work/PlayGround/PlayGround"
cd "$PROJECT_DIR"

run_timed() {
  echo "[capture] $*" >&2
  /usr/bin/time -p "$@"
}

run_timed mkdir -p "$CAPTURE_DIR" || exit 1

export CAPTURE_READY_SELECTOR="body"
export CAPTURE_AUTO_START="true"
export CAPTURE_STRICT="1"

run_timed env CAPTURE_URL="$CAPTURE_URL" CAPTURE_DIR="$CAPTURE_DIR" CAPTURE_READY_SELECTOR="$CAPTURE_READY_SELECTOR" CAPTURE_AUTO_START="$CAPTURE_AUTO_START" CAPTURE_STRICT="$CAPTURE_STRICT" \
  node "${RUNTIME_DIR:?}/scripts/default-capture.mjs"
status=$?

if [[ $status -ne 0 ]]; then
  if [[ $status -eq 75 ]]; then
    exit 75
  fi
  exit 1
fi

for image in final-desktop.png final-mobile.png; do
  if [[ ! -s "$CAPTURE_DIR/$image" ]]; then
    echo "Rendering defect: missing or empty $CAPTURE_DIR/$image" >&2
    exit 1
  fi
done

exit 0
