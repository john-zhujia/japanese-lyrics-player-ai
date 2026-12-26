import type { SongItem } from "@/utils/api";
import type { LyricLine } from "@/utils/lrcParser";

export interface KtvFavoriteItem {
  song: SongItem;
  parsedLyrics: LyricLine[];
  translatedLyrics: LyricLine[];
  nativeRomalrc: LyricLine[];
  savedAt: number;
}

const KTV_FAVS_KEY = "ktv_favorites_v1";
const MAX_FAVORITES = 40;

export function getKtvFavorites(): KtvFavoriteItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KTV_FAVS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is KtvFavoriteItem =>
        Boolean(item?.song?.id && Array.isArray(item?.parsedLyrics))
    );
  } catch {
    return [];
  }
}

function persistFavorites(list: KtvFavoriteItem[]): KtvFavoriteItem[] {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(KTV_FAVS_KEY, JSON.stringify(list));
    } catch {
      // ignore storage quota issues
    }
  }
  return list;
}

export function saveKtvFavorite(item: KtvFavoriteItem): KtvFavoriteItem[] {
  const current = getKtvFavorites().filter((f) => f.song.id !== item.song.id);
  const next = [{ ...item, savedAt: Date.now() }, ...current].slice(
    0,
    MAX_FAVORITES
  );
  return persistFavorites(next);
}

export function removeKtvFavorite(songId: number): KtvFavoriteItem[] {
  const next = getKtvFavorites().filter((f) => f.song.id !== songId);
  return persistFavorites(next);
}
