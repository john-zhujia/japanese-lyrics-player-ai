"use client";

import { useState, useEffect, useRef } from "react";
import styles from "./page.module.css";
import { 
  searchSongs, getLyric, getSongUrl, createQrKey, createQrImage, checkQrStatus,
  getLoginStatus, getUserPlaylists, getPlaylistTracks
} from "@/utils/api";
import { parseLrc, LyricLine } from "@/utils/lrcParser";
import SakuraParticles from "@/components/SakuraParticles";
import ChibiMascot from "@/components/ChibiMascot";
import ClickEffect from "@/components/ClickEffect";

export default function Home() {
  const [activeTab, setActiveTab] = useState<"search" | "playlists">("search");
  
  // Search state
  const [keyword, setKeyword] = useState("");
  const [songs, setSongs] = useState<any[]>([]);
  
  // Playlist state
  const [userId, setUserId] = useState<number | null>(null);
  const [playlists, setPlaylists] = useState<any[]>([]);
  const [playlistTracks, setPlaylistTracks] = useState<any[]>([]);
  const [activePlaylistId, setActivePlaylistId] = useState<number | null>(null);
  
  // Player state
  const [selectedSong, setSelectedSong] = useState<any>(null);
  const [songUrl, setSongUrl] = useState("");
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  
  // Lyrics state
  const [parsedLyrics, setParsedLyrics] = useState<LyricLine[]>([]);
  const [nativeRomalrc, setNativeRomalrc] = useState<LyricLine[]>([]);
  const [kongerLyrics, setKongerLyrics] = useState<string[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationMode, setGenerationMode] = useState<"konger" | "romaji">("konger");
  const [activeLineIndex, setActiveLineIndex] = useState(-1);
  const theme = "yuzusoft"; // Hardcoded pure Yuzusoft theme
  const [yuzuBgIndex, setYuzuBgIndex] = useState(0);
  
  const yuzuBgs = [
    '/cover_1.jpg', // Dracu-Riot!
    '/cover_2.jpg', // Sanoba Witch
    '/cover_3.jpg', // Riddle Joker
    '/cover_4.jpg', // Cafe Stella
    '/cover_5.jpg', // LimeLight Lemonade Jam
    '/cover_6.jpg', // Senren Banka
    '/cover_7.jpg'  // Parquet
  ];
  
  // 12 official Yuzusoft Q-version SD chibis (from Safebooru, drawn by Komowata Haruka)
  const chibiImages = Array.from({ length: 12 }).map((_, i) => `/chibi_${i + 1}.png`);
  
  const audioRef = useRef<HTMLAudioElement>(null);
  const lyricsScrollRef = useRef<HTMLDivElement>(null);

  // Login state
  const [showLogin, setShowLogin] = useState(false);
  const [qrImg, setQrImg] = useState("");
  const [qrStatus, setQrStatus] = useState("");
  const qrTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Check login on mount
  useEffect(() => {
    checkLogin();
  }, []);

  const checkLogin = async () => {
    try {
      const status = await getLoginStatus();
      if (status.data?.account?.id) {
        setUserId(status.data.account.id);
        fetchPlaylists(status.data.account.id);
      }
    } catch (e) {
      console.error("Login check failed", e);
    }
  };

  // Apply theme attributes
  useEffect(() => {
    document.body.setAttribute('data-theme', theme);
    document.body.style.backgroundImage = 'none'; // clear body background so our slider can show
  }, [theme]);

  // Yuzusoft Slideshow interval
  useEffect(() => {
    if (theme !== 'yuzusoft') return;
    const interval = setInterval(() => {
      setYuzuBgIndex(prev => (prev + 1) % yuzuBgs.length);
    }, 10000);
    return () => clearInterval(interval);
  }, [theme, yuzuBgs.length]);

  const fetchPlaylists = async (uid: number) => {
    try {
      const lists = await getUserPlaylists(uid);
      setPlaylists(lists);
    } catch (e) {
      console.error("Failed to fetch playlists", e);
    }
  };

  const handleSearch = async () => {
    if (!keyword.trim()) return;
    try {
      const results = await searchSongs(keyword);
      setSongs(results);
      setSelectedSong(null); // Reset view
    } catch (error) {
      console.error("Search failed", error);
    }
  };
  
  const handleSelectPlaylist = async (id: number) => {
    setActivePlaylistId(id);
    try {
      const tracks = await getPlaylistTracks(id);
      setPlaylistTracks(tracks);
    } catch (error) {
      console.error("Failed to load playlist tracks", error);
    }
  };

  const handleSelectSong = async (song: any) => {
    setSelectedSong(song);
    setKongerLyrics([]);
    setParsedLyrics([]);
    setSongUrl("");
    setIsPlaying(false);
    setCurrentTime(0);
    
    try {
      const url = await getSongUrl(song.id);
      setSongUrl(url);
      
      const lyricData = await getLyric(song.id);
      const parsed = parseLrc(lyricData.lrc);
      setParsedLyrics(parsed);
      
      if (lyricData.romalrc) {
        setNativeRomalrc(parseLrc(lyricData.romalrc));
      } else {
        setNativeRomalrc([]);
      }
      
      // Auto play when song changes
      setTimeout(() => {
        if (audioRef.current) {
          audioRef.current.play().catch(console.error);
        }
      }, 500);
      
    } catch (error) {
      console.error("Failed to load song details", error);
      alert("加载歌曲失败");
    }
  };

  const handleGenerateKonger = async (mode = generationMode) => {
    if (parsedLyrics.length === 0) return;
    
    // If they want Romaji and we have it natively, just use it instantly
    if (mode === "romaji" && nativeRomalrc.length > 0) {
      // Find the closest native romaji line by time (within 2 seconds)
      const mapped = parsedLyrics.map((pl) => {
        let closest = nativeRomalrc[0];
        let minDiff = 9999;
        for (const r of nativeRomalrc) {
          const diff = Math.abs(r.time - pl.time);
          if (diff < minDiff) {
            minDiff = diff;
            closest = r;
          }
        }
        return minDiff < 2.0 ? closest.text : "";
      });
      setKongerLyrics(mapped);
      return;
    }

    setIsGenerating(true);
    
    // We send a JSON array string of the lyrics to enforce strict line-by-line mapping
    const rawLyrics = JSON.stringify(parsedLyrics.map(l => l.text));
    
    try {
      const res = await fetch("/api/konger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lyrics: rawLyrics, mode }),
      });
      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.error || "生成失败");
      }
      
      if (data.konger && Array.isArray(data.konger)) {
        setKongerLyrics(data.konger);
      }
    } catch (error: any) {
      console.error("Failed to generate konger", error);
      alert(`生成空耳失败: ${error.message}`);
    } finally {
      setIsGenerating(false);
    }
  };

  const startLogin = async () => {
    setShowLogin(true);
    try {
      const keyRes = await createQrKey();
      const key = keyRes.data.unikey;
      const imgRes = await createQrImage(key);
      setQrImg(imgRes.data.qrimg);

      // Poll status
      qrTimerRef.current = setInterval(async () => {
        const statusRes = await checkQrStatus(key);
        setQrStatus(statusRes.message);
        if (statusRes.code === 803) {
          // Success
          clearInterval(qrTimerRef.current!);
          setShowLogin(false);
          alert("登录成功！");
          checkLogin();
        }
      }, 3000);
    } catch (error) {
      console.error("Login failed", error);
    }
  };

  const closeLogin = () => {
    setShowLogin(false);
    if (qrTimerRef.current) clearInterval(qrTimerRef.current);
  };
  
  // Custom Player Controls
  const togglePlay = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.play();
    }
  };
  
  const handleTimeUpdate = () => {
    if (!audioRef.current) return;
    const current = audioRef.current.currentTime;
    setCurrentTime(current);
    
    // Find active lyric index
    let newIndex = -1;
    for (let i = 0; i < parsedLyrics.length; i++) {
      if (current >= parsedLyrics[i].time) {
        newIndex = i;
      } else {
        break;
      }
    }
    
    if (newIndex !== activeLineIndex) {
      setActiveLineIndex(newIndex);
      // Scroll to active line
      if (lyricsScrollRef.current && newIndex !== -1) {
        const lineEl = lyricsScrollRef.current.children[newIndex] as HTMLElement;
        if (lineEl) {
          lineEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
    }
  };
  
  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!audioRef.current || !duration) return;
    const bounds = e.currentTarget.getBoundingClientRect();
    const percent = (e.clientX - bounds.left) / bounds.width;
    audioRef.current.currentTime = percent * duration;
  };

  const handleLyricClick = (time: number) => {
    if (audioRef.current) {
      audioRef.current.currentTime = time;
      if (!isPlaying) {
        audioRef.current.play().catch(console.error);
      }
    }
  };

  const renderList = () => {
    if (activeTab === "search") {
      return songs.map((song) => (
        <div key={song.id} className={`${styles.songCard} ${styles.glassPanel}`} onClick={() => handleSelectSong(song)}>
          <img src={song.al.picUrl} alt="cover" className={styles.songCover} />
          <div className={styles.songInfo}>
            <div className={styles.songName}>{song.name}</div>
            <div className={styles.artistName}>{song.ar.map((a: any) => a.name).join(", ")}</div>
          </div>
        </div>
      ));
    }
    
    if (activeTab === "playlists") {
      if (!userId) {
        return <div style={{textAlign: 'center', padding: 20}}>请先登录网易云获取个人歌单</div>;
      }
      
      if (activePlaylistId) {
        return (
          <>
            <button className={styles.backBtn} onClick={() => setActivePlaylistId(null)} style={{marginBottom: 16}}>
              ← 返回歌单列表
            </button>
            {playlistTracks.map((song) => (
              <div key={song.id} className={`${styles.songCard} ${styles.glassPanel}`} onClick={() => handleSelectSong(song)}>
                <img src={song.al.picUrl} alt="cover" className={styles.songCover} />
                <div className={styles.songInfo}>
                  <div className={styles.songName}>{song.name}</div>
                  <div className={styles.artistName}>{song.ar.map((a: any) => a.name).join(", ")}</div>
                </div>
              </div>
            ))}
          </>
        );
      }
      
      return playlists.map((p) => (
        <div key={p.id} className={`${styles.playlistCard} ${styles.glassPanel}`} onClick={() => handleSelectPlaylist(p.id)}>
          <img src={p.coverImgUrl} alt="cover" className={styles.songCover} />
          <div className={styles.songInfo}>
            <div className={styles.songName}>{p.name}</div>
            <div className={styles.artistName}>{p.trackCount} 首</div>
          </div>
        </div>
      ));
    }
  };

  return (
    <main className={styles.main}>
      {/* Background Slider with Ken Burns Effect */}
      {theme === 'yuzusoft' && (
        <div className={`${styles.bgSliderContainer} ${selectedSong ? styles.bgDimmed : ''}`}>
          {yuzuBgs.map((bg, idx) => (
            <div 
              key={idx} 
              className={`${styles.bgSlide} ${idx === yuzuBgIndex ? styles.bgSlideActive : ''}`} 
              style={{ backgroundImage: `url('${bg}')` }} 
            />
          ))}
          <div className={styles.bgOverlay} />
        </div>
      )}

      <SakuraParticles 
        type={theme === 'yuzusoft' ? 'sakura' : theme === 'violet' ? 'light' : 'none'} 
        disableChibis={!!selectedSong} 
      />
      <ClickEffect />
      {theme === 'yuzusoft' && !selectedSong && <ChibiMascot images={chibiImages} />}
      
      {/* Header */}
      <header className={`${styles.header} glass-panel`}>
        <div className={styles.headerTop}>
          <h1 className="text-gradient">幻音 (Gen'on) - Yuzusoft Edition</h1>
          <div className={styles.themeToggle}>
            {userId ? (
              <span className={styles.userBadge}>已登录</span>
            ) : (
              <button className={styles.loginBtn} onClick={startLogin}>网易云登录</button>
            )}
          </div>
        </div>
      </header>

      {!selectedSong ? (
        <>
          <div className={styles.tabs}>
            <div 
              className={`${styles.tab} ${activeTab === 'search' ? styles.tabActive : ''}`}
              onClick={() => setActiveTab('search')}
            >
              搜索
            </div>
            <div 
              className={`${styles.tab} ${activeTab === 'playlists' ? styles.tabActive : ''}`}
              onClick={() => setActiveTab('playlists')}
            >
              我的歌单
            </div>
          </div>
          
          {activeTab === "search" && (
            <div className={styles.searchBox}>
              <input 
                type="text" 
                className={styles.searchInput} 
                placeholder="搜索日语歌曲..." 
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              />
              <button className={styles.searchBtn} onClick={handleSearch}>搜索</button>
            </div>
          )}

          <div className={styles.content}>
            {renderList()}
          </div>
        </>
      ) : (
        <div className={styles.lyricsView}>
          <div className={styles.lyricsHeader}>
            <button className={styles.backBtn} onClick={() => setSelectedSong(null)}>← 返回</button>
            <div className={styles.modeToggle}>
              <button 
                className={`${styles.modeBtn} ${generationMode === 'konger' ? styles.modeActive : ''}`}
                onClick={() => {
                  setGenerationMode('konger');
                  setKongerLyrics([]);
                }}
              >
                中文空耳
              </button>
              <button 
                className={`${styles.modeBtn} ${generationMode === 'romaji' ? styles.modeActive : ''}`}
                onClick={() => {
                  setGenerationMode('romaji');
                  setKongerLyrics([]);
                }}
              >
                罗马音
              </button>
            </div>
            <button 
              className={styles.generateBtn} 
              onClick={() => handleGenerateKonger()}
              disabled={isGenerating || parsedLyrics.length === 0}
            >
              {isGenerating ? "生成中..." : (generationMode === 'romaji' && nativeRomalrc.length > 0 ? "显示自带罗马音" : "AI 生成 ✨")}
            </button>
          </div>
          
          <div className={styles.lyricsScroll} ref={lyricsScrollRef}>
            {parsedLyrics.map((line, idx) => (
              <div 
                key={idx} 
                className={`${styles.lyricLine} ${idx === activeLineIndex ? styles.lyricLineActive : ''}`}
                onClick={() => handleLyricClick(line.time)}
                style={{ cursor: 'pointer' }}
              >
                <div className={styles.originalLyric}>{line.text}</div>
                {kongerLyrics[idx] && (
                  <div className={styles.kongerLyric}>{kongerLyrics[idx]}</div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {selectedSong && (
        <div className={`${styles.playerArea} ${styles.glassPanel}`}>
          <div className={styles.songName} style={{ marginBottom: 4, textAlign: 'center' }}>
            {selectedSong.name}
          </div>
          <div className={styles.artistName} style={{ textAlign: 'center', marginBottom: 12 }}>
            {selectedSong.ar?.map((a: any) => a.name).join(", ")}
          </div>
          
          {/* Hidden audio element */}
          <audio 
            ref={audioRef} 
            src={songUrl || undefined} 
            onTimeUpdate={handleTimeUpdate}
            onLoadedMetadata={() => setDuration(audioRef.current?.duration || 0)}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onEnded={() => setIsPlaying(false)}
          />
          
          {songUrl ? (
            <div className={styles.playerControls}>
              <button className={styles.playPauseBtn} onClick={togglePlay}>
                {isPlaying ? "⏸" : "▶"}
              </button>
              <div className={styles.progressContainer}>
                <span>{Math.floor(currentTime / 60)}:{(Math.floor(currentTime % 60)).toString().padStart(2, '0')}</span>
                <div className={styles.progressBar} onClick={handleSeek}>
                  <div 
                    className={styles.progressFill} 
                    style={{width: `${(currentTime / duration) * 100}%`}}
                  ></div>
                </div>
                <span>{Math.floor(duration / 60)}:{(Math.floor(duration % 60)).toString().padStart(2, '0')}</span>
              </div>
            </div>
          ) : (
            <div style={{ fontSize: 12, color: "#9ca3af", textAlign: 'center' }}>正在获取播放链接...</div>
          )}
        </div>
      )}

      {showLogin && (
        <div className={styles.modal}>
          <div className={styles.modalContent}>
            <h3>使用网易云 App 扫码登录</h3>
            {qrImg ? <img src={qrImg} alt="QR Code" className={styles.qrImage} /> : <p>加载中...</p>}
            <p>{qrStatus || "请扫码"}</p>
            <button className={styles.closeModalBtn} onClick={closeLogin}>关闭</button>
          </div>
        </div>
      )}
    </main>
  );
}
