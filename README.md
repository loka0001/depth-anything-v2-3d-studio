# Depth Anything V2 — 3D Deep Learning Studio

Interactive **Monocular Depth Estimation** demo powered by **Depth Anything V2 Small** (DINOv2 Vision Transformer + DPT Dense Decoder) running 100% locally and offline in the browser with **Transformers.js (ONNX Runtime Web)** and **Three.js**.

Based on the official Hugging Face example: `huggingface/transformers.js-examples/depth-anything`.

## How to Run on Any Laptop (No Internet & No Installation Required)

1. **Extract** `Depth-Anything-V2-3D.zip`.
2. **Start the app:**
   - **Windows:** Double-click `START-WINDOWS.bat`
   - **macOS / Linux:** Run `./start-mac-linux.sh` (or `python3 serve.py`)
3. Your browser opens automatically at **http://127.0.0.1:7870/** (Chrome, Edge, or Brave recommended).

> Works with **Python 3** OR **Node.js** (uses built-in standard libraries only — zero `pip install` or `npm install` needed). All model weights (26 MB quantized ONNX), WASM runtime, and sample images are bundled inside `dist/`.

## Presentation Guide (الشرح السريع للشفوي)

- **الفكرة:** تحويل أي صورة 2D عادية لمشهد 3D تفاعلي وخريطة عمق (Depth Map) باستخدام التعلم العميق.
- **المعمارية:** موديل **Depth Anything V2** (2024)، مبني على **Vision Transformer (DINOv2 ViT-Small)** كـ Encoder لاستخراج الملامح + **DPT (Dense Prediction Transformer)** كـ Decoder يتنبأ بعمق كل بكسل.
- **خطوات الديمو:**
  1. افتح التطبيق ولفّ صورة **Neon Street** بالماوس وحرّك شريط **Depth**.
  2. اضغط زر **Mesh** لإظهار الشبكة ثلاثية الأبعاد الناتجة عن الموديل.
  3. بدّل لتبويب **Original vs Depth** لإظهار خريطة العمق (الأصفر قريب، البنفسجي/الأسود بعيد).
  4. جرّب **Venice Canal** أو **Cat Portrait** أو ارفع صورة جديدة بـ **Upload Photo**.
