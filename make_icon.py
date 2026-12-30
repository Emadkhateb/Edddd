import os, glob
from PIL import Image

src = "public/pwa-512x512.png"
assert os.path.exists(src), f"{src} not found!"

base = "android/app/src/main/res"
for old in glob.glob(f"{base}/mipmap*/ic_launcher*") + glob.glob(f"{base}/drawable*/ic_launcher*"):
    os.remove(old)

img = Image.open(src).convert("RGBA")
sizes = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
for d, sz in sizes.items():
    os.makedirs(f"{base}/mipmap-{d}", exist_ok=True)
    resized = img.resize((sz, sz), Image.Resampling.LANCZOS)
    resized.save(f"{base}/mipmap-{d}/ic_launcher.png")
    resized.save(f"{base}/mipmap-{d}/ic_launcher_round.png")

print("Official pwa-512x512.png applied to all Android launcher icons!")
