/**
 * brand-config.js
 * Detects hostname and returns brand settings.
 * Same scanner, different branding per domain.
 */

(function(global) {
  const host = window.location.hostname.toLowerCase();

  const BRANDS = {
    tbg: {
      name:        "Trading Bot Guru",
      short:       "TBG Scanner",
      domain:      "tradingbotguru.com",
      homeUrl:     "https://tradingbotguru.com",
      logoText:    "TBG",
      primaryColor:"#00f5ff",
      accentColor: "#00ffaa",
      bgColor:     "#060a0d",
      cardBg:      "#0b1015",
      borderColor: "rgba(0,245,255,0.2)",
      fontFamily:  "'Space Mono', monospace",
      tagline:     "AI-Powered Market Scanner",
      logoFile:    "/logo.webp",
    },
    gupdates: {
      name:        "GUpdates",
      short:       "G Scanner",
      domain:      "gupdates.com",
      homeUrl:     "https://gupdates.info",
      logoText:    "G",
      primaryColor:"#00f5ff",
      accentColor: "#7c3aed",
      bgColor:     "#080810",
      cardBg:      "#0d0d1a",
      borderColor: "rgba(124,58,237,0.25)",
      fontFamily:  "'Space Mono', monospace",
      tagline:     "Live Market Intelligence",
      logoFile:    "/logo.webp",
    },
    gilded: {
      name:        "Gilded Signals",
      short:       "Gilded Scanner",
      domain:      "gildedsignals.com",
      homeUrl:     "https://gildedsignals.com",
      logoText:    "GS",
      primaryColor:"#d4af37",
      accentColor: "#f0d060",
      bgColor:     "#0a0a0a",
      cardBg:      "#111111",
      borderColor: "rgba(212,175,55,0.2)",
      fontFamily:  "'Cormorant Garamond', 'Playfair Display', serif",
      tagline:     "Premium Market Intelligence",
      logoFile:    "/logo.webp",
    },
  };

  function detectBrand() {
    if (host.includes("gupdates"))      return BRANDS.gupdates;
    if (host.includes("gildedsignals")) return BRANDS.gilded;
    return BRANDS.tbg; // default
  }

  const brand = detectBrand();

  // Apply CSS variables to :root
  const root = document.documentElement;
  root.style.setProperty("--primary",    brand.primaryColor);
  root.style.setProperty("--accent",     brand.accentColor);
  root.style.setProperty("--bg",         brand.bgColor);
  root.style.setProperty("--card-bg",    brand.cardBg);
  root.style.setProperty("--border",     brand.borderColor);
  root.style.setProperty("--font",       brand.fontFamily);

  // Set page title
  document.title = brand.short + " — Live Stocks & Crypto";

  // Expose globally
  global.BRAND = brand;

})(window);
