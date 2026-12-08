export interface TipoImagen {
  ext: string;
  mime: string;
}

const TIPOS: (TipoImagen & { matches: (b: Buffer) => boolean })[] = [
  {
    ext: 'jpg',
    mime: 'image/jpeg',
    matches: (b) => b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])),
  },
  {
    ext: 'png',
    mime: 'image/png',
    matches: (b) => b.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])),
  },
  {
    ext: 'webp',
    mime: 'image/webp',
    matches: (b) =>
      b.subarray(0, 4).toString('latin1') === 'RIFF' &&
      b.subarray(8, 12).toString('latin1') === 'WEBP',
  },
];

/**
 * Tipo de una imagen según sus primeros bytes (magic bytes), o `undefined` si no es
 * JPEG, PNG ni WebP. Nunca se confía en el nombre ni en el content-type que mandó
 * el cliente.
 */
export function tipoDeImagen(contenido: Buffer): TipoImagen | undefined {
  const tipo = TIPOS.find((t) => t.matches(contenido));
  return tipo && { ext: tipo.ext, mime: tipo.mime };
}
