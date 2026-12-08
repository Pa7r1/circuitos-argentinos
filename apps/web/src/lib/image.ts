/**
 * Prepara una foto en el navegador antes de subirla: una foto de celular pesa
 * 5-8 MB y el límite de la API son 5 MB por archivo, así que sin esto la subida
 * falla. Además de la foto (1600 px) genera una miniatura de 480 px para la grilla
 * de la ficha, que se sube en el mismo pedido como campo `mini`.
 */
const LADO_FOTO = 1600;
const CALIDAD_FOTO = 0.8;
const LADO_MINI = 480;
const CALIDAD_MINI = 0.75;

/** Medidas que entran en un cuadrado de `ladoMaximo`, sin agrandar nunca. */
export function medidasEscaladas(
  ancho: number,
  alto: number,
  ladoMaximo: number,
): { ancho: number; alto: number; escala: number } {
  const escala = Math.min(1, ladoMaximo / Math.max(ancho, alto));
  return { ancho: Math.round(ancho * escala), alto: Math.round(alto * escala), escala };
}

async function aJpeg(
  bitmap: ImageBitmap,
  ladoMaximo: number,
  calidad: number,
): Promise<{ blob: Blob; escala: number } | null> {
  const { ancho, alto, escala } = medidasEscaladas(bitmap.width, bitmap.height, ladoMaximo);
  const canvas = document.createElement('canvas');
  canvas.width = ancho;
  canvas.height = alto;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(bitmap, 0, 0, ancho, alto);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', calidad),
  );
  return blob && { blob, escala };
}

const comoJpg = (original: File, blob: Blob, sufijo = '') =>
  new File([blob], original.name.replace(/\.[^.]+$/, '') + sufijo + '.jpg', {
    type: 'image/jpeg',
  });

/**
 * La foto lista para subir y su miniatura. La miniatura es opcional a propósito:
 * si el navegador no pudo generarla, la foto sube igual y la ficha usa la completa.
 */
export async function prepararFoto(file: File): Promise<{ foto: File; mini: File | null }> {
  if (!file.type.startsWith('image/')) return { foto: file, mini: null };

  const bitmap = await createImageBitmap(file);
  try {
    const grande = await aJpeg(bitmap, LADO_FOTO, CALIDAD_FOTO);
    if (!grande) return { foto: file, mini: null };
    // un fallo de la miniatura no puede llevarse puesta la foto
    const mini = await aJpeg(bitmap, LADO_MINI, CALIDAD_MINI).catch(() => null);

    // si el original ya era más chico, no tiene sentido reemplazarlo
    const conservar = grande.blob.size >= file.size && grande.escala === 1;
    return {
      foto: conservar ? file : comoJpg(file, grande.blob),
      mini: mini ? comoJpg(file, mini.blob, '-mini') : null,
    };
  } finally {
    bitmap.close();
  }
}
