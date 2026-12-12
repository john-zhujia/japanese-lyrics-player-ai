const COOKIE_STORAGE_KEY = "genon_ncm_cookie";
const DEEPSEEK_KEY_STORAGE_KEY = "genon_deepseek_key";

export function getStoredCookie(): string {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(COOKIE_STORAGE_KEY) || "";
}

export function setStoredCookie(cookie: string): void {
  if (typeof window === "undefined") return;
  if (cookie) {
    window.localStorage.setItem(COOKIE_STORAGE_KEY, cookie);
  } else {
    window.localStorage.removeItem(COOKIE_STORAGE_KEY);
  }
}

export function getStoredDeepSeekKey(): string {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(DEEPSEEK_KEY_STORAGE_KEY) || "";
}

export function setStoredDeepSeekKey(key: string): void {
  if (typeof window === "undefined") return;
  if (key.trim()) {
    window.localStorage.setItem(DEEPSEEK_KEY_STORAGE_KEY, key.trim());
  } else {
    window.localStorage.removeItem(DEEPSEEK_KEY_STORAGE_KEY);
  }
}

async function ncmFetch(path: string, init?: RequestInit) {
  const cookie = getStoredCookie();
  const headers = new Headers(init?.headers);
  if (cookie) {
    headers.set("x-ncm-cookie", encodeURIComponent(cookie));
  }
  const res = await fetch(path, {
    ...init,
    headers,
    cache: "no-store",
  });
  return res.json();
}

export interface SongItem {
  id: number;
  name: string;
  fee?: number;
  dt?: number;
  ar?: Array<{ id: number; name: string }>;
  al?: { id: number; name: string; picUrl?: string };
}

export interface PlaylistItem {
  id: number;
  name: string;
  coverImgUrl?: string;
  trackCount: number;
  playCount?: number;
}

export interface PlayableSongResult {
  playable: boolean;
  url: string;
  proxyUrl: string;
  br?: number;
  level?: string;
  isTrial?: boolean;
  trialStart?: number;
  trialEnd?: number;
  fee?: number;
  reason?: string;
}

export interface LoginProfile {
  userId: number;
  nickname: string;
  avatarUrl?: string;
  vipType?: number;
}

export const searchSongs = async (keywords: string): Promise<SongItem[]> => {
  const data = await ncmFetch(
    `/api/music/cloudsearch?keywords=${encodeURIComponent(keywords)}&limit=30`
  );
  return data.result?.songs || [];
};

export const getLyric = async (id: number) => {
  const data = await ncmFetch(`/api/music/lyric?id=${id}`);
  return {
    lrc: data.lrc?.lyric || "",
    romalrc: data.romalrc?.lyric || "",
    tlyric: data.tlyric?.lyric || "",
  };
};

export const getPlayableSong = async (
  id: number,
  level: "auto" | "exhigh" | "higher" | "standard" = "auto"
): Promise<PlayableSongResult> => {
  const data = await ncmFetch(
    `/api/music/playable?id=${id}&level=${level}&timestamp=${Date.now()}`
  );
  return data as PlayableSongResult;
};

// Login via QR code
export const createQrKey = async () => {
  return ncmFetch(`/api/music/login/qr/key?timestamp=${Date.now()}`);
};

export const createQrImage = async (key: string) => {
  return ncmFetch(
    `/api/music/login/qr/create?key=${encodeURIComponent(key)}&qrimg=true&timestamp=${Date.now()}`
  );
};

export const checkQrStatus = async (key: string) => {
  const data = await ncmFetch(
    `/api/music/login/qr/check?key=${encodeURIComponent(key)}&timestamp=${Date.now()}`
  );
  if (data?.code === 803 && typeof data?.cookie === "string" && data.cookie) {
    setStoredCookie(data.cookie);
  }
  return data;
};

// User Profile & Playlists
export const getLoginStatus = async (): Promise<LoginProfile | null> => {
  const data = await ncmFetch(`/api/music/login/status?timestamp=${Date.now()}`);
  const profile = data?.data?.profile;
  const account = data?.data?.account;
  if (profile?.userId) {
    return {
      userId: profile.userId,
      nickname: profile.nickname || `User ${profile.userId}`,
      avatarUrl: profile.avatarUrl,
      vipType: profile.vipType ?? account?.vipType ?? 0,
    };
  }
  return null;
};

export const logoutNetease = async () => {
  try {
    await ncmFetch(`/api/music/logout?timestamp=${Date.now()}`);
  } finally {
    setStoredCookie("");
  }
};

export const getUserPlaylists = async (uid: number): Promise<PlaylistItem[]> => {
  const data = await ncmFetch(
    `/api/music/user/playlist?uid=${uid}&limit=50&timestamp=${Date.now()}`
  );
  return data.playlist || [];
};

export const getPlaylistTracks = async (id: number): Promise<SongItem[]> => {
  const data = await ncmFetch(
    `/api/music/playlist/track/all?id=${id}&limit=100&offset=0&timestamp=${Date.now()}`
  );
  return data.songs || [];
};
