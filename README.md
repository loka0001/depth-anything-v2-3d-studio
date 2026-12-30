# Depth Anything V2 3D Studio

[![build and deploy](https://github.com/loka0001/depth-anything-v2-3d-studio/actions/workflows/pages.yml/badge.svg)](https://github.com/loka0001/depth-anything-v2-3d-studio/actions/workflows/pages.yml)

Turn a photo into a 3D scene you can rotate. A depth model runs **in your browser**, so the photo never leaves your machine.

**[Try the live demo](https://loka0001.github.io/depth-anything-v2-3d-studio/)** (the first visit downloads about 50 MB of model and runtime)

![A street photo shown as a rotatable 3D scene with depth controls](docs/screenshot.png)

![The same photo next to its predicted depth map](docs/depth-map.png)

## Why

Depth from a single image powers background blur, AR placement and 3D photo effects. This shows it working with no server, no API key and no upload.

## Run it offline

Download the repository (**Code → Download ZIP**) and extract it. The built app, the model and the sample photos are in `dist/`, so there is nothing to install beyond Python 3 or Node.js.

- **Windows:** double-click `START-WINDOWS.bat`
- **macOS / Linux:** `./start-mac-linux.sh`

It opens `http://127.0.0.1:7870/`.

## How it works

```mermaid
flowchart LR
  A[Photo] --> B[Depth Anything V2 Small<br/>8-bit ONNX, Transformers.js]
  B --> C[Depth map]
  C --> D[Displaced mesh<br/>Three.js]
  C --> E[Colour map + PNG download]
```

The model predicts relative depth, not distances in metres. The 3D view pushes a flat mesh forward by that depth, so it looks best from small angles. How long a photo takes depends on the device.

## Develop

Node.js 22 or later.

```bash
npm ci
npm run dev      # development server
npm run build    # rebuilds dist/index.html and dist/assets/
```

If `sharp` fails to install because of a system `libvips`, use `SHARP_IGNORE_GLOBAL_LIBVIPS=1 npm ci`. The browser app does not use it.

```
src/          app source
dist/         committed offline build, model, WASM runtime, samples
serve.py      local server (serve.mjs is the Node equivalent)
```

CI builds from source and publishes `dist/` to GitHub Pages. There are no automated tests of the UI.

## License and credits

The code is [MIT](LICENSE). The bundled [Depth Anything V2 Small](https://huggingface.co/onnx-community/depth-anything-v2-small) weights are Apache-2.0. The sample photos are third-party and are not covered by the MIT license. Based on the Transformers.js depth-anything example by Hugging Face.
