import os, glob
from PIL import Image, ImageDraw

base = "android/app/src/main/res"
for old in glob.glob(f"{base}/mipmap*/ic_launcher*") + glob.glob(f"{base}/drawable*/ic_launcher*"):
    os.remove(old)

def draw_exact_ea_icon(sz):
    scale = 4
    S = sz * scale
    img = Image.new("RGBA", (S, S), (11, 12, 16, 255))
    draw = ImageDraw.Draw(img)

    # Outer gold rounded border
    pad = int(S * 0.08)
    radius = int(S * 0.24)
    border_w = max(4, int(S * 0.018))
    draw.rounded_rectangle([pad, pad, S - pad, S - pad], radius=radius, fill=(13, 14, 19, 255), outline=(218, 185, 110, 255), width=border_w)

    gold = (224, 190, 112, 255)
    gold_light = (242, 214, 142, 255)
    dark_bg = (13, 14, 19, 255)

    # Letter E (left)
    ex = int(S * 0.25)
    ey = int(S * 0.34)
    ew = int(S * 0.17)
    eh = int(S * 0.32)
    t = int(S * 0.062)
    draw.rectangle([ex, ey, ex + t, ey + eh], fill=gold)
    draw.rectangle([ex, ey, ex + ew, ey + t], fill=gold)
    draw.rectangle([ex, ey + eh // 2 - t // 2, ex + int(ew * 0.88), ey + eh // 2 + t // 2], fill=gold)
    draw.rectangle([ex, ey + eh - t, ex + ew, ey + eh], fill=gold)

    # Letter A (right)
    ax = int(S * 0.48)
    ay = int(S * 0.34)
    aw = int(S * 0.27)
    ah = int(S * 0.32)
    apex_x = ax + int(aw * 0.52)
    draw.polygon([(apex_x, ay), (ax, ay + ah), (ax + int(t * 1.15), ay + ah), (apex_x, ay + int(t * 1.65)), (ax + aw - int(t * 1.15), ay + ah), (ax + aw, ay + ah)], fill=gold)
    # Crossbar of A
    draw.rectangle([ax + int(aw * 0.22), ay + int(ah * 0.64), ax + int(aw * 0.78), ay + int(ah * 0.64) + t], fill=gold)

    # Play triangle overlapping between E and A
    px = int(S * 0.455)
    py = int(S * 0.405)
    pw = int(S * 0.135)
    ph = int(S * 0.18)
    draw.polygon([(px - int(S*0.015), py - int(S*0.015)), (px - int(S*0.015), py + ph + int(S*0.015)), (px + pw + int(S*0.02), py + ph // 2)], fill=dark_bg)
    draw.polygon([(px, py), (px, py + ph), (px + pw, py + ph // 2)], fill=gold_light)

    # 4-point star sparkle above triangle
    sx = int(S * 0.505)
    sy = int(S * 0.345)
    sr = int(S * 0.032)
    si = int(sr * 0.28)
    star = [(sx, sy - sr), (sx + si, sy - si), (sx + sr, sy), (sx + si, sy + si), (sx, sy + sr), (sx - si, sy + si), (sx - sr, sy), (sx - si, sy - si)]
    draw.polygon(star, fill=gold_light)

    return img.resize((sz, sz), Image.Resampling.LANCZOS)

sizes = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
for d, sz in sizes.items():
    os.makedirs(f"{base}/mipmap-{d}", exist_ok=True)
    icon = draw_exact_ea_icon(sz)
    icon.save(f"{base}/mipmap-{d}/ic_launcher.png")
    icon.save(f"{base}/mipmap-{d}/ic_launcher_round.png")

os.makedirs("public", exist_ok=True)
draw_exact_ea_icon(512).save("public/play_store_icon_512.png")
print("Exact EA Play-Sparkle icon generated for all Android densities + 512x512 Play Store!")
