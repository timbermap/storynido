/**
 * Compartir una imagen armada en el navegador (personaje gratis, invitación) por WhatsApp
 * (DECISIONS 390). En el celular, el menú del sistema con la imagen. En la compu ese menú no trae
 * WhatsApp Web, y un enlace de WhatsApp no puede llevar una imagen: copiamos la imagen y abrimos
 * WhatsApp Web, donde se elige el chat y se pega. Bajar el archivo queda solo como último recurso.
 */

/** Celular o tableta: pantalla táctil como puntero principal. */
export function isTouchDevice(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
}

/** El atajo para pegar en esta compu. */
export function pasteShortcut(): string {
  if (typeof navigator === 'undefined') return 'Ctrl+V';
  return /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent) ? '⌘V' : 'Ctrl+V';
}

/**
 * Copia la imagen al portapapeles. Se llama dentro del clic: recibe la promesa del archivo para no
 * perder el permiso mientras se dibuja (Safari lo exige así). Devuelve si se pudo.
 */
export async function copyImage(file: Promise<Blob> | Blob): Promise<boolean> {
  try {
    // Sin HTTPS (o en navegadores viejos) no hay portapapeles de imágenes: lo atrapa el catch.
    if (typeof ClipboardItem === 'undefined') return false;
    const png = Promise.resolve(file).then((blob) =>
      blob.type === 'image/png' ? blob : new Blob([blob], { type: 'image/png' }),
    );
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
    return true;
  } catch {
    return false;
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** Enlace a WhatsApp que elige el chat; con texto, ya escrito en el mensaje. */
export function whatsAppUrl(text?: string): string {
  return text ? `https://wa.me/?text=${encodeURIComponent(text)}` : 'https://web.whatsapp.com/';
}

/** Abre WhatsApp en otra pestaña. Devuelve false si el navegador la bloqueó. */
export function openWhatsApp(text?: string): boolean {
  // Sin `noopener` en las opciones: con él, window.open devuelve siempre null y no sabríamos si
  // se abrió. Cortamos el vínculo a mano.
  const opened = window.open(whatsAppUrl(text), '_blank');
  if (!opened) return false;
  opened.opener = null;
  return true;
}

/** Si este navegador puede pasar la imagen al menú de compartir del sistema. */
export function canShareFile(file: File): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  );
}

/** Si hay menú de compartir del sistema con archivos (para mostrar «Otras apps»). */
export function canShareFiles(): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.canShare !== 'function') return false;
  try {
    return navigator.canShare({
      files: [new File([new Uint8Array([0])], 'x.png', { type: 'image/png' })],
    });
  } catch {
    return false;
  }
}

export function downloadFile(file: File) {
  const href = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = href;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => {
    URL.revokeObjectURL(href);
  }, 10_000);
}
