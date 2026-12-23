"""Grafiki map (wersje bez nazw miast, 3840x2330) -> src/data/mapImages.ts (WebP jako data URL).

Katalog pluginów przyjmuje tylko importy .ts/.js/.json, więc grafiki są
w kodzie. Źródła są w katalogu maps/ pluginu. Uruchom raz (yarn images);
wynik jest w repozytorium.
"""
import base64, io, os
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "../maps")
OUT = os.path.join(HERE, "../src/data/mapImages.ts")
MAPS = {"ishtar": "ishtar.png", "stary": "old-world.png"}
# Grafika ma 2x rozdzielczość układu współrzędnych punktów (1920x1165).
SIZE = (3840, 2330)

lines = ["// Wygenerowane przez scripts/generate-images.py. Nie edytuj ręcznie.", ""]
for key, name in MAPS.items():
    img = Image.open(os.path.join(SRC, name)).convert("RGB")
    assert img.size == SIZE, img.size
    buf = io.BytesIO()
    img.save(buf, "WEBP", quality=72, method=6)
    data = base64.b64encode(buf.getvalue()).decode()
    print(f"{key}: {len(buf.getvalue()) // 1024} KB")
    lines.append(f'export const {key.upper()}_IMAGE = "data:image/webp;base64,{data}";')
open(OUT, "w").write("\n".join(lines) + "\n")
