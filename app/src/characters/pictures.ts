/** The images of characters: made small before they're sent, and read back once each. */
import { useEffect, useState } from 'react';
import { characterStore } from './store.ts';

/** More than the sheet ever shows, even zoomed in a bit on a dense screen. */
const LONGEST_SIDE = 900;

/** The image small enough to keep. Fails when the file isn't an image the browser can open. */
export async function shrink(file: File): Promise<{ image: Blob; ratio: number }> {
  const url = URL.createObjectURL(file);
  try {
    const picture = new Image();
    picture.src = url;
    await picture.decode();
    const scale = Math.min(1, LONGEST_SIDE / Math.max(picture.naturalWidth, picture.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(picture.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(picture.naturalHeight * scale));
    canvas.getContext('2d')!.drawImage(picture, 0, 0, canvas.width, canvas.height);
    // A browser that can't write WebP gives a PNG, which the bucket takes too.
    const image = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/webp', 0.86));
    if (!image) throw new Error('no image');
    return { image, ratio: canvas.width / canvas.height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

const addresses = new Map<string, Promise<string>>();
/** The image's address in this tab. */
function addressOf(path: string) {
  let address = addresses.get(path);
  if (!address) {
    address = characterStore.then((store) => store.picture(path)).then((image) => URL.createObjectURL(image));
    // One that failed can be asked for again.
    address.catch(() => addresses.delete(path));
    addresses.set(path, address);
  }
  return address;
}

export async function sendPicture(id: string, file: File) {
  const { image, ratio } = await shrink(file);
  const path = await (await characterStore).addPicture(id, image);
  addresses.set(path, Promise.resolve(URL.createObjectURL(image)));
  return { path, ratio };
}

export function usePicture(path: string | undefined): string | null {
  const [shown, setShown] = useState<{ path: string; address: string } | null>(null);
  useEffect(() => {
    if (!path) return;
    let gone = false;
    addressOf(path).then((address) => !gone && setShown({ path, address }), () => {});
    return () => { gone = true; };
  }, [path]);
  return shown && shown.path === path ? shown.address : null;
}
