
if (typeof window !== "undefined") {
  window.addEventListener("vite:preloadError", (event) => {
    event.preventDefault();
    const key = "erp_chunk_reload_once";
    if (!sessionStorage.getItem(key)) {
      sessionStorage.setItem(key, "1");
      window.location.reload();
    }
  });
  window.addEventListener("load", () => {
    setTimeout(() => sessionStorage.removeItem("erp_chunk_reload_once"), 10000);
  });
}

import "./styles/print-receipt.css";
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles/glass.css";

// Critical resource preloading - runs before React mounts
if (typeof window !== "undefined") {
  // Preconnect to API origin
  const apiOrigin = import.meta.env.VITE_API_URL || `${window.location.protocol}//${window.location.hostname}:5001`;
  const preconnect = document.createElement("link");
  preconnect.rel = "preconnect";
  preconnect.href = apiOrigin;
  preconnect.crossOrigin = "anonymous";
  document.head.appendChild(preconnect);

  // DNS prefetch for external resources
  const dnsPrefetch = document.createElement("link");
  dnsPrefetch.rel = "dns-prefetch";
  dnsPrefetch.href = "https://api.qrserver.com";
  document.head.appendChild(dnsPrefetch);

  // Preload background image for auth pages
  const bgPreload = document.createElement("link");
  bgPreload.rel = "preload";
  bgPreload.href = "/college-bg.jpg";
  bgPreload.as = "image";
  bgPreload.fetchPriority = "high";
  document.head.appendChild(bgPreload);

  // Preload logo
  const logoPreload = document.createElement("link");
  logoPreload.rel = "preload";
  logoPreload.href = "/logo.png";
  logoPreload.as = "image";
  logoPreload.fetchPriority = "high";
  document.head.appendChild(logoPreload);

  // Preload fonts for better performance
  const fontPreload1 = document.createElement("link");
  fontPreload1.rel = "preload";
  fontPreload1.href = "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap";
  fontPreload1.as = "style";
  fontPreload1.crossOrigin = "anonymous";
  document.head.appendChild(fontPreload1);

  const fontPreconnect = document.createElement("link");
  fontPreconnect.rel = "preconnect";
  fontPreconnect.href = "https://fonts.gstatic.com";
  fontPreconnect.crossOrigin = "anonymous";
  document.head.appendChild(fontPreconnect);
}

// Create root with concurrent features
const root = ReactDOM.createRoot(document.getElementById("root"));

// Render with concurrent mode for better responsiveness
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// Service Worker registration for offline caching and performance
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  // Register after initial load to not block critical resources
  window.addEventListener("load", () => {
    // Use requestIdleCallback if available for non-blocking registration
    const registerSW = () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // SW registration failed silently
      });
    };

    if ("requestIdleCallback" in window) {
      requestIdleCallback(registerSW, { timeout: 2000 });
    } else {
      setTimeout(registerSW, 0);
    }
  });
}

// Performance monitoring
if (import.meta.env.PROD && typeof window !== "undefined") {
  // Log Core Web Vitals
  const logVitals = () => {
    // LCP
    new PerformanceObserver((entryList) => {
      const entries = entryList.getEntries();
      const lastEntry = entries[entries.length - 1];
      console.log("[Performance] LCP:", lastEntry.startTime.toFixed(2), "ms");
    }).observe({ type: "largest-contentful-paint", buffered: true });

    // FID
    new PerformanceObserver((entryList) => {
      const entries = entryList.getEntries();
      entries.forEach((entry) => {
        console.log("[Performance] FID:", entry.processingStart - entry.startTime, "ms");
      });
    }).observe({ type: "first-input", buffered: true });

    // CLS
    new PerformanceObserver((entryList) => {
      let clsValue = 0;
      for (const entry of entryList.getEntries()) {
        if (!entry.hadRecentInput) {
          clsValue += entry.value;
        }
      }
      console.log("[Performance] CLS:", clsValue.toFixed(4));
    }).observe({ type: "layout-shift", buffered: true });
  };

  // Start monitoring after load
  if (document.readyState === "complete") {
    logVitals();
  } else {
    window.addEventListener("load", logVitals);
  }
}
