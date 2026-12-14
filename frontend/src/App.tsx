import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { FantasyBackground } from "./components/FantasyBackground";
import { Navbar } from "./components/Navbar";
import { GameProvider } from "./context/GameContext";
import { AccessibilityPage } from "./pages/AccessibilityPage";
import { GameLobbyPage } from "./pages/GameLobbyPage";
import { GameplayPage } from "./pages/GameplayPage";
import { GestureLabPage } from "./pages/GestureLabPage";
import { LandingPage } from "./pages/LandingPage";
import { PlayerSetupPage } from "./pages/PlayerSetupPage";
import { ResultsDashboardPage } from "./pages/ResultsDashboardPage";

export function App() {
  return (
    <GameProvider>
      <BrowserRouter>
        <div className="relative min-h-screen flex flex-col">
          <FantasyBackground />
          <Navbar />
          <main className="flex-1">
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/setup" element={<PlayerSetupPage />} />
              <Route path="/lobby" element={<GameLobbyPage />} />
              <Route path="/play/:levelId" element={<GameplayPage />} />
              <Route path="/lab" element={<GestureLabPage />} />
              <Route path="/settings" element={<AccessibilityPage />} />
              <Route path="/dashboard" element={<ResultsDashboardPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
      </BrowserRouter>
    </GameProvider>
  );
}

export default App;
