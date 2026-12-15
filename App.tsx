import React, { useCallback, useEffect, useState } from 'react';
import { StatusBar } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import {
  CategoryStats,
  Difficulty,
  GameHistoryEntry,
  GameSettings,
  SavedGameSession,
  WalletData,
} from './src/types/sudoku';
import {
  loadAllStats,
  loadHistory,
  loadSavedGames,
  loadSettings,
  loadWallet,
} from './src/storage/wallet';
import { HomeScreen } from './src/screens/HomeScreen';
import { GameScreen } from './src/screens/GameScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { StatsHistoryScreen } from './src/screens/StatsHistoryScreen';

type ActiveRoute =
  | { name: 'HOME' }
  | { name: 'GAME'; difficulty: Difficulty; resumeSession?: SavedGameSession }
  | { name: 'SETTINGS' }
  | { name: 'STATS' };

export default function App() {
  const [wallet, setWallet] = useState<WalletData | null>(null);
  const [settings, setSettings] = useState<GameSettings | null>(null);
  const [savedGames, setSavedGames] = useState<Partial<Record<Difficulty, SavedGameSession>>>({});
  const [stats, setStats] = useState<Record<Difficulty, CategoryStats> | null>(null);
  const [history, setHistory] = useState<GameHistoryEntry[]>([]);
  const [route, setRoute] = useState<ActiveRoute>({ name: 'HOME' });

  const refreshAllData = useCallback(async () => {
    const [w, s, sg, st, h] = await Promise.all([
      loadWallet(),
      loadSettings(),
      loadSavedGames(),
      loadAllStats(),
      loadHistory(),
    ]);
    setWallet(w);
    setSettings(s);
    setSavedGames(sg);
    setStats(st);
    setHistory(h);
  }, []);

  useEffect(() => {
    refreshAllData();
  }, [refreshAllData]);

  const navigateHome = async () => {
    await refreshAllData();
    setRoute({ name: 'HOME' });
  };

  if (!wallet || !settings || !stats) return null;

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" />
      <SafeAreaView style={{ flex: 1, backgroundColor: '#0B0F17' }}>
        {route.name === 'GAME' && (
          <GameScreen
            difficulty={route.difficulty}
            resumeSession={route.resumeSession}
            settings={settings}
            wallet={wallet}
            onWalletUpdated={setWallet}
            onExit={navigateHome}
          />
        )}

        {route.name === 'SETTINGS' && (
          <SettingsScreen
            settings={settings}
            onSettingsUpdated={setSettings}
            onOpenStats={() => setRoute({ name: 'STATS' })}
            onBack={navigateHome}
          />
        )}

        {route.name === 'STATS' && (
          <StatsHistoryScreen
            stats={stats}
            history={history}
            onHistoryCleared={async () => setHistory(await loadHistory())}
            onBack={navigateHome}
          />
        )}

        {route.name === 'HOME' && (
          <HomeScreen
            wallet={wallet}
            savedGames={savedGames}
            stats={stats}
            onWalletUpdated={setWallet}
            onStartGame={(difficulty, resumeSession) =>
              setRoute({ name: 'GAME', difficulty, resumeSession })
            }
            onOpenSettings={() => setRoute({ name: 'SETTINGS' })}
            onOpenStats={() => setRoute({ name: 'STATS' })}
          />
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
