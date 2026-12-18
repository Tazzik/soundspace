'use client';

import { createContext, useContext, useMemo, useState } from 'react';

type Track = { id: string; title: string; artist: string; cover: string; src?: string };
type PlayerContextValue = { current: Track | null; isPlaying: boolean; setTrack: (track: Track) => void; toggle: () => void };
const PlayerContext = createContext<PlayerContextValue | null>(null);

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const [current, setCurrent] = useState<Track | null>({ id: 'demo-1', title: 'A new sound is coming', artist: 'SoundSpace', cover: 'linear-gradient(135deg,#7c3aed,#0ea5e9)' });
  const [isPlaying, setIsPlaying] = useState(false);
  const value = useMemo(() => ({ current, isPlaying, setTrack: (track: Track) => { setCurrent(track); setIsPlaying(true); }, toggle: () => setIsPlaying(v => !v) }), [current, isPlaying]);
  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}
export function usePlayer() {
  const value = useContext(PlayerContext);
  if (!value) throw new Error('usePlayer must be used inside PlayerProvider');
  return value;
}
