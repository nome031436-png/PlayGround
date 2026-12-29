#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="/home/runner/work/PlayGround/PlayGround"
BUILD_DIR="$PROJECT_DIR/dist"
WEB_DIR="${OPENCODE_WEB_DIR:-/home/runner/work/_temp/omgithub-web}"
PORT="${PORT:-3000}"

cd "$PROJECT_DIR"

/usr/bin/time -p npm install --no-audit --no-fund

# The app is static. Create a built static directory that mirrors the source.
/usr/bin/time -p mkdir -p "$BUILD_DIR"
/usr/bin/time -p rm -rf "$BUILD_DIR/index.html" "$BUILD_DIR/game.js" "$BUILD_DIR/styles.css"
/usr/bin/time -p cp index.html game.js styles.css "$BUILD_DIR/"

/usr/bin/time -p mkdir -p "$WEB_DIR"
/usr/bin/time -p bash -c 'printf %s "$1" > "$2/deployment-output.json"' _ '{"project":"/home/runner/work/PlayGround/PlayGround","directory":"/home/runner/work/PlayGround/PlayGround/dist"}' "$WEB_DIR"

exec /usr/bin/time -p node -e '
import { createReadStream, existsSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
const port = Number(process.env.PORT || 3000);
const root = process.env.BUILD_DIR || process.cwd();
const types = {".css":"text/css",".html":"text/html",".js":"text/javascript",".json":"application/json",".png":"image/png",".svg":"image/svg+xml"};
createServer((request, response) => {
  const pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  const relative = pathname === "/" ? "index.html" : normalize(pathname).replace(/^[/\\]+/, "");
  const file = join(root, relative);
  if (!file.startsWith(root) || !existsSync(file)) { response.writeHead(404).end("Not found"); return; }
  response.writeHead(200, {"content-type": `${types[extname(file)] || "application/octet-stream"}; charset=utf-8`});
  createReadStream(file).pipe(response);
}).listen(port, "0.0.0.0", () => console.log(`Block Strike listening on ${port}`));
'