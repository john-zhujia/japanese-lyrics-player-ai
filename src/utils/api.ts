export const searchSongs = async (keywords: string) => {
  const res = await fetch(`/api/music/cloudsearch?keywords=${encodeURIComponent(keywords)}`);
  const data = await res.json();
  return data.result?.songs || [];
};

export const getLyric = async (id: number) => {
  const res = await fetch(`/api/music/lyric?id=${id}`);
  const data = await res.json();
  return {
    lrc: data.lrc?.lyric || '',
    romalrc: data.romalrc?.lyric || ''
  };
};

export const getSongUrl = async (id: number) => {
  const res = await fetch(`/api/music/song/url/v1?id=${id}&level=exhigh`);
  const data = await res.json();
  return data.data?.[0]?.url || '';
};

// Login via QR code
export const checkQrStatus = async (key: string) => {
  const res = await fetch(`/api/music/login/qr/check?key=${key}&timestamp=${Date.now()}`);
  return await res.json();
};

export const createQrKey = async () => {
  const res = await fetch(`/api/music/login/qr/key?timestamp=${Date.now()}`);
  return await res.json();
};

export const createQrImage = async (key: string) => {
  const res = await fetch(`/api/music/login/qr/create?key=${key}&qrimg=true&timestamp=${Date.now()}`);
  return await res.json();
};

// User Profile & Playlists
export const getLoginStatus = async () => {
  const res = await fetch(`/api/music/login/status?timestamp=${Date.now()}`);
  return await res.json();
};

export const getUserPlaylists = async (uid: number) => {
  const res = await fetch(`/api/music/user/playlist?uid=${uid}&timestamp=${Date.now()}`);
  const data = await res.json();
  return data.playlist || [];
};

export const getPlaylistTracks = async (id: number) => {
  const res = await fetch(`/api/music/playlist/track/all?id=${id}&limit=100&offset=0&timestamp=${Date.now()}`);
  const data = await res.json();
  return data.songs || [];
};
