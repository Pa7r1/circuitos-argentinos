import { useEffect, useRef, useState } from 'react';
import { useToast } from '../../components/Toast';
import { api } from '../../lib/api';
import { prepararFoto } from '../../lib/image';
import { MAX_FOTOS, sumarFotos } from '../../lib/sumar-fotos';

/**
 * Sube las fotos de una propuesta ya creada. Devuelve cuántas no entraron.
 *
 * Las fotos van después y de a una: el multipart admite un archivo por pedido.
 *
 * Y una foto que falla no hunde el envío. Antes el `await` cortaba el bucle y
 * la mutación entera se reportaba como error, aunque la propuesta ya estuviera
 * creada: la persona veía "algo salió mal", daba por perdido todo y volvía a
 * cargar el formulario entero. Acá se sigue con las que quedan y al final se
 * cuenta cuántas no entraron.
 */
export async function subirFotos(circuitId: string, fotos: File[]): Promise<number> {
  let fotosCaidas = 0;
  for (const foto of fotos.slice(0, MAX_FOTOS)) {
    try {
      const fotoForm = new FormData();
      const preparada = await prepararFoto(foto);
      fotoForm.append('file', preparada.foto);
      if (preparada.mini) fotoForm.append('mini', preparada.mini);
      await api.subirFotoPropuesta(circuitId, fotoForm);
    } catch (e) {
      // el detalle técnico a la consola; a la pantalla va el recuento
      console.error(e);
      fotosCaidas += 1;
    }
  }
  return fotosCaidas;
}

/** Las fotos elegidas y sus vistas previas, con el ciclo de vida de las URL de blob. */
export function useFotos() {
  const toast = useToast();
  const [fotos, setFotos] = useState<File[]>([]);

  /*
   * Las miniaturas se dibujaban con `URL.createObjectURL(foto)` dentro del render:
   * cada render creaba un blob nuevo y ninguno se liberaba nunca, así que la foto
   * quedaba viva en memoria tantas veces como se hubiera redibujado el paso. Acá la
   * URL se crea una sola vez, al elegir el archivo, y se libera al quitarlo o al
   * desmontar la página.
   */
  const miniaturas = useRef(new Map<File, string>());
  useEffect(() => {
    const mapa = miniaturas.current;
    return () => {
      for (const url of mapa.values()) URL.revokeObjectURL(url);
      mapa.clear();
    };
  }, []);

  function agregarFotos(elegidas: FileList | null) {
    const ofrecidas = Array.from(elegidas ?? []);
    const sumadas = sumarFotos(fotos, ofrecidas);
    for (const foto of sumadas) {
      if (!miniaturas.current.has(foto)) miniaturas.current.set(foto, URL.createObjectURL(foto));
    }

    /*
     * Lo que no entró se dice. Elegir cinco de una sola tanda dejaba tres y
     * descartaba dos en silencio: desde afuera se ve igual que un archivo que no
     * se subió, y es justo la confusión que este paso vino a resolver.
     *
     * Los dos motivos posibles se distinguen, porque el arreglo es distinto: si se
     * llenó el cupo hay que quitar alguna, y si la foto estaba repetida no falta
     * nada.
     */
    const entraron = sumadas.length - fotos.length;
    const afuera = ofrecidas.length - entraron;
    if (afuera > 0) {
      toast(
        sumadas.length >= MAX_FOTOS
          ? `Entran hasta ${String(MAX_FOTOS)} fotos, así que ${
              afuera === 1 ? 'quedó una afuera' : `quedaron ${String(afuera)} afuera`
            }.`
          : afuera === 1
            ? 'Esa foto ya estaba en la lista.'
            : 'Esas fotos ya estaban en la lista.',
      );
    }

    setFotos(sumadas);
  }

  function quitarFoto(foto: File) {
    const url = miniaturas.current.get(foto);
    if (url) {
      URL.revokeObjectURL(url);
      miniaturas.current.delete(foto);
    }
    setFotos(fotos.filter((f) => f !== foto));
  }

  return { fotos, miniaturas: miniaturas.current, agregarFotos, quitarFoto };
}
