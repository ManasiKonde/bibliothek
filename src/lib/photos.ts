import { readAsStringAsync } from "expo-file-system/legacy";
import { supabase } from "./supabaseClient";

const BUCKET = "book-images";
export const MAX_PHOTOS = 5;

const CONTENT_TYPES: Record<string, string> = {
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
};

function toBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/**
 * Upload photos to the user's own folder and return their public links.
 * All or nothing: if one fails, the ones already uploaded are removed and this throws.
 */
export async function uploadPhotos(userId: string, uris: string[]): Promise<string[]> {
  const urls: string[] = [];
  try {
    for (const uri of uris) {
      const found = uri.split("?")[0].split(".").pop()?.toLowerCase() ?? "";
      const ext = CONTENT_TYPES[found] ? found : "jpg";
      const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 11)}.${ext}`;
      const bytes = toBytes(await readAsStringAsync(uri, { encoding: "base64" }));
      const { error } = await supabase.storage
        .from(BUCKET)
        .upload(path, bytes, { contentType: CONTENT_TYPES[ext] ?? "image/jpeg" });
      if (error) throw error;
      urls.push(supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl);
    }
    return urls;
  } catch (e) {
    await deletePhotos(urls);
    console.warn("Photo upload failed:", e instanceof Error ? e.message : e);
    throw new Error("Your photos could not be uploaded. Check your connection and try again.");
  }
}

/** Best effort: a leftover photo is not worth failing the user's action for. */
export async function deletePhotos(urls: string[]): Promise<void> {
  const marker = `/${BUCKET}/`;
  const paths = urls
    .filter((u) => u.includes(marker))
    .map((u) => decodeURIComponent(u.slice(u.indexOf(marker) + marker.length)));
  if (!paths.length) return;
  const { error } = await supabase.storage.from(BUCKET).remove(paths);
  if (error) console.warn("Photo cleanup failed:", error.message);
}
