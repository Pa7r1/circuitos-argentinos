import type { GeoJsonPoint } from '@circuitos/shared';

/**
 * Enlace de "Cómo llegar": las direcciones de Google Maps hasta el punto de partida.
 *
 * Es el enlace universal de Google (`/maps/dir/?api=1`) y no un `geo:`. En el
 * teléfono abre directo la app de Google Maps con el recorrido armado, y si no está
 * instalada, Google Maps en el navegador; en la computadora, Google Maps web. El
 * `geo:` que había antes no hacía nada en el iPhone (Safari no sabe abrirlo) y en
 * Android solo marcaba el punto, sin el recorrido.
 *
 * GeoJSON viene en orden [lon, lat] y Google pide "lat,lon".
 */
export function urlComoLlegar(punto: GeoJsonPoint): string {
  const [lon, lat] = punto.coordinates;
  const url = new URL('https://www.google.com/maps/dir/');
  url.searchParams.set('api', '1');
  url.searchParams.set('destination', `${lat},${lon}`);
  return url.toString();
}
