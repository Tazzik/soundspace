import type { Metadata, Viewport } from 'next';
import './globals.css';
import { PlayerProvider } from '@/components/player-provider';
import { AppShell } from '@/components/app-shell';
export const metadata: Metadata = { title: 'SoundSpace — музыка вместе', description: 'Музыка и совместные плейлисты.' };
export const viewport: Viewport = { themeColor: '#101014', width: 'device-width', initialScale: 1 };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="ru"><body><PlayerProvider><AppShell>{children}</AppShell></PlayerProvider></body></html>; }
