#!/usr/bin/env python3
"""Zero-dependency local server for Depth Anything V2 3D Studio (Windows/macOS/Linux)."""
import argparse
import http.server
import threading
import webbrowser
from pathlib import Path


class CoopCoepHandler(http.server.SimpleHTTPRequestHandler):
    # Explicit MIME types so Windows (which often lacks .mjs/.wasm in registry) always works
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".html": "text/html; charset=utf-8",
        ".js": "application/javascript; charset=utf-8",
        ".mjs": "application/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".json": "application/json; charset=utf-8",
        ".svg": "image/svg+xml",
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".webp": "image/webp",
        ".wasm": "application/wasm",
        ".onnx": "application/octet-stream",
    }

    def end_headers(self):
        self.send_header("Cross-Origin-Opener-Policy", "same-origin")
        self.send_header("Cross-Origin-Embedder-Policy", "require-corp")
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=7870)
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--no-browser", action="store_true")
    parser.add_argument("--dir", default=str(Path(__file__).resolve().parent / "dist"))
    args = parser.parse_args()

    url = f"http://{args.host}:{args.port}/"
    handler = lambda *a, **kw: CoopCoepHandler(*a, directory=args.dir, **kw)

    class Server(http.server.ThreadingHTTPServer):
        allow_reuse_address = True

    with Server((args.host, args.port), handler) as httpd:
        print(f"Depth Anything V2 Studio running at {url}", flush=True)
        print("Keep this window open while using the app. Press Ctrl+C to stop.", flush=True)
        if not args.no_browser:
            threading.Timer(0.8, lambda: webbrowser.open(url)).start()
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
