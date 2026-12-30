import os, glob
from PIL import Image, ImageDraw

base = "android/app/src/main/res"
for old in glob.glob(f"{base}/mipmap*/ic_launcher*") + glob.glob(f"{base}/drawable*/ic_launcher*"):
    os.remove(old)

sizes = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
for d, sz in sizes.items():
    os.makedirs(f"{base}/mipmap-{d}", exist_ok=True)
    img = Image.new("RGBA", (sz, sz), (9, 10, 15, 255))
    draw = ImageDraw.Draw(img)
    pad = int(sz * 0.12)
    draw.rounded_rectangle([pad, pad, sz-pad, sz-pad], radius=int(sz*0.22), outline=(226, 194, 117, 255), width=max(2, sz//32))
    w = max(3, sz//14)
    ex, ey, ew, eh = int(sz*0.26), int(sz*0.32), int(sz*0.18), int(sz*0.36)
    draw.rectangle([ex, ey, ex+w, ey+eh], fill=(226, 194, 117, 255))
    draw.rectangle([ex, ey, ex+ew, ey+w], fill=(226, 194, 117, 255))
    draw.rectangle([ex, ey+eh//2-w//2, ex+int(ew*0.85), ey+eh//2+w//2], fill=(226, 194, 117, 255))
    draw.rectangle([ex, ey+eh-w, ex+ew, ey+eh], fill=(226, 194, 117, 255))
    ax, ay, aw, ah = int(sz*0.52), int(sz*0.32), int(sz*0.22), int(sz*0.36)
    draw.polygon([(ax+aw//2, ay), (ax, ay+ah), (ax+w, ay+ah), (ax+aw//2, ay+w*2), (ax+aw-w, ay+ah), (ax+aw, ay+ah)], fill=(226, 194, 117, 255))
    draw.rectangle([ax+int(aw*0.25), ay+int(ah*0.62), ax+int(aw*0.75), ay+int(ah*0.62)+w], fill=(226, 194, 117, 255))
    img.save(f"{base}/mipmap-{d}/ic_launcher.png")
    img.save(f"{base}/mipmap-{d}/ic_launcher_round.png")
print("All Edit.Adel PNG icons generated successfully!")
