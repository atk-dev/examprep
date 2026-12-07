import { isNative } from './platform';

function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

/**
 * Save a file the user should keep (backup, report image).
 * App: write it to the app's cache and open the Android share sheet (Drive, LINE, Files…).
 * Website: a normal download.
 */
export async function saveFile(data: Uint8Array | Blob, name: string, mime: string): Promise<void> {
  const bytes = data instanceof Blob ? new Uint8Array(await data.arrayBuffer()) : data;
  if (isNative) {
    const { Filesystem, Directory } = await import('@capacitor/filesystem');
    const { Share } = await import('@capacitor/share');
    const { uri } = await Filesystem.writeFile({ path: name, data: toBase64(bytes), directory: Directory.Cache });
    try {
      await Share.share({ title: name, files: [uri], dialogTitle: 'บันทึกหรือส่งไฟล์' });
    } catch {
      /* user closed the share sheet */
    }
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([bytes.slice().buffer as ArrayBuffer], { type: mime }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Share text (e.g. the weekly report to LINE). Returns 'copied' when it fell back to the clipboard. */
export async function shareText(text: string): Promise<'shared' | 'copied'> {
  if (isNative) {
    const { Share } = await import('@capacitor/share');
    try {
      await Share.share({ text });
    } catch {
      /* closed */
    }
    return 'shared';
  }
  if (navigator.share) {
    await navigator.share({ text }).catch(() => {});
    return 'shared';
  }
  await navigator.clipboard.writeText(text);
  return 'copied';
}
