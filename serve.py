#!/usr/bin/env python3
"""Zero-dependency local server for Depth Anything V2 3D Studio (Python 3)."""
import argparse
import http.server
import socketserver
import threading
import webbrowser
from pathlib import Path


class CoopCoepHandler(http.server.SimpleHTTPRequestHandler):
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
    socketserver.TCPServer.allow_reuse_address = True

    with socketserver.TCPServer((args.host, args.port), handler) as httpd:
        print(f"Depth Anything V2 Studio running at {url}", flush=True)
        print("Press Ctrl+C to stop.", flush=True)
        if not args.no_browser:
            threading.Timer(0.8, lambda: webbrowser.open(url)).start()
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
