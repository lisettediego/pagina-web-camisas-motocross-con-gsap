# pagina-web-camisas-motocross-con-gsap

Tienda web de la marca de ropa de motocross **DMX**, con dos uniformes: **Noir** y **Blanc**.

## Carpetas

- `original/`: la página principal.
  - Portada con el jinete y el logo DMX detrás, que cambia con el uniforme.
  - Vista previa con camisas en 3D que se giran con el dedo; con Blanc la sección se vuelve blanca y se desvanece en los bordes.
  - Uniformes, carrusel "Lo mejor de DMX", colección con precios y tallas.
- `copia-mejorada/`: la misma página con mejoras de venta.
  - Botón "Comprar" en la portada.
  - Carrito con lista de piezas, total y pedido por WhatsApp.
  - Botón para añadir el kit completo con talla.
  - Título y descripción para compartir el link.
- `jinete-360/`: visor 3D del piloto Blanc sobre la moto. Se desliza para girar 360° sin tope; no necesita construirse.
  - `index.html`: página y estilos.
  - `modelo.js`: geometría y gráficos de la tela.
  - `visor.js`: luz, cámara y gestos.
- `tools/build.py`: arma la página final a partir de `dmx.html`.

`original/` y `copia-mejorada/` tienen `dmx.html` (el código de la página) e `img/` (fotos de las camisas, pantalones y jinetes).

## Precios

Camisa $60 · Pantalón $90 · Kit completo $150 (USD).

## Construir

```
python3 tools/build.py original
python3 tools/build.py copia-mejorada
```

Esto crea, dentro de cada carpeta:

- `site/index.html`: se sube junto con `img/`.
- `dmx-standalone.html`: un solo archivo que se abre directo en el navegador.

Usa three.js, GSAP con ScrollTrigger y Lenis desde jsDelivr, así que el 3D necesita internet.

## Pendiente

En `copia-mejorada/dmx.html`, poner el número de WhatsApp de DMX en `const WA=''`, con código de país.
