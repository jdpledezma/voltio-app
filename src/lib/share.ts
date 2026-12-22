import { copyText } from './clipboard';

export type ShareResult = 'shared' | 'cancelled' | 'copied' | 'failed';

/**
 * Comparte texto con la hoja nativa del sistema. Si el navegador no soporta
 * Web Share (o falla), cae al portapapeles para no romper el flujo de campo.
 */
export async function shareOrCopyText(title: string, text: string): Promise<ShareResult> {
  const nav = navigator as Navigator & { share?: (data: ShareData) => Promise<void> };
  if (typeof nav.share === 'function') {
    try {
      await nav.share({ title, text });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
      // Otros errores (permisos, contexto): probamos el portapapeles.
    }
  }
  return (await copyText(text)) ? 'copied' : 'failed';
}
