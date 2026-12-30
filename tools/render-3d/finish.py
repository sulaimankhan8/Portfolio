"""python finish.py <scene>: out/<scene>.png -> out/<scene>.webp (trimmed, <=1200 px, <=240 KB; next/image re-encodes it smaller for visitors)
and out/<scene>-check.png (both theme grounds, plus card size)."""
import io, sys
from pathlib import Path
from PIL import Image
out = Path(__file__).parent / "out"
for name in sys.argv[1:]:
    im = Image.open(out / f"{name}.png").convert("RGBA")
    box = im.getchannel("A").point(lambda a: 255 if a > 6 else 0).getbbox()
    if min(box[0], box[1], im.width - box[2], im.height - box[3]) <= 2: print("WARNING: touches the edge, move the camera back", box, im.size)
    im = im.crop(box); im.thumbnail((1200, 1200), Image.LANCZOS)
    for q in range(90, 40, -4):
        b = io.BytesIO(); im.save(b, "WEBP", quality=q, method=6, alpha_quality=90)
        if b.tell() <= 240_000: break
    (out / f"{name}.webp").write_bytes(b.getvalue()); print(name, im.size, f"{b.tell()/1024:.0f} KB q{q}")
    s = Image.new("RGB", (1500, 760))
    for i, bg in enumerate([(10, 10, 11), (236, 233, 224)]):
        s.paste(bg, (i * 750, 0, i * 750 + 750, 760)); a = im.copy(); a.thumbnail((560, 740)); s.paste(a, (i * 750 + 10, 10), a)
        c = im.copy(); c.thumbnail((150, 150)); s.paste(c, (i * 750 + 590, 590), c)
    s.save(out / f"{name}-check.png")
