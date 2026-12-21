import { createRoot } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import { registerSW } from "virtual:pwa-register";

import "./index.css";
import "./security/apiSecurity";

import App from "./App.jsx";
import { Toaster } from "react-hot-toast";
import ThemeProvider from "./theme/ThemeProvider";

// ======================================================
// SERVICE WORKER / PWA
// ======================================================

registerSW({
  immediate: true,
});

// ======================================================
// APPLICATION REACT
// HelmetProvider permet aux composants Helmet de gérer
// les métadonnées SEO dans l'application.
// ======================================================

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error('Élément racine "#root" introuvable dans index.html.');
}

createRoot(rootElement).render(
  <HelmetProvider>
    <Toaster />

    <ThemeProvider>
      <App />
    </ThemeProvider>
  </HelmetProvider>
);