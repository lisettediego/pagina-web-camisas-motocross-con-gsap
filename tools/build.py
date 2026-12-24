"""Construye las páginas a partir de dmx.html.

Uso: python3 tools/build.py original   (o copia-mejorada)

Crea dentro de esa carpeta:
  site/index.html        página lista para subir, junto con la carpeta img/
  dmx-standalone.html    un solo archivo con las imágenes incluidas
"""
import base64, os, re, sys

carpeta = sys.argv[1] if len(sys.argv) > 1 else "original"
raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", carpeta)
s = open(os.path.join(raiz, "dmx.html"), encoding="utf-8").read()
cabeza, cuerpo = s.split("</style>", 1)
pagina = ('<!DOCTYPE html><html lang="es"><head><meta charset="utf-8">'
          '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
          + cabeza + "</style></head><body>" + cuerpo + "</body></html>")
os.makedirs(os.path.join(raiz, "site"), exist_ok=True)
open(os.path.join(raiz, "site", "index.html"), "w", encoding="utf-8").write(pagina)
incrustar = lambda m: "data:image/webp;base64," + base64.b64encode(open(os.path.join(raiz, m.group(0)), "rb").read()).decode()
open(os.path.join(raiz, "dmx-standalone.html"), "w", encoding="utf-8").write(re.sub(r"img/[a-z-]+\.webp", incrustar, pagina))
print("Listo:", carpeta)
