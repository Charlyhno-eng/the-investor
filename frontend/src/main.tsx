import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { App } from "./App";
import "./theme/index.css";
import { migrateSp500Storage } from "./lib/sp500Migration";
import { loadProfile, watchProfile } from "./lib/profile";
async function start() {
  migrateSp500Storage();
  await loadProfile();
  watchProfile();
  createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<App />} />
          <Route path="/assets/:id" element={<App />} />
          <Route path="/markets/:categoryId" element={<App />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </React.StrictMode>,
  );
}
void start().catch(() => {
  document.getElementById("root")!.textContent =
    "Impossible de charger le profil partagé. Vérifiez le serveur local et le stockage du navigateur, puis rechargez cette page.";
});
