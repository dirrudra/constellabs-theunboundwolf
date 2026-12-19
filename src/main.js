const contactEmail = "fenrirswakeig@gmail.com";
const calendarFrame = document.querySelector(".calendar-card__frame");

const THEME_KEY = "unbound-wolf-theme";
const DARK = "dark";
const LIGHT = "light";

function getSystemTheme() {
  return window.matchMedia("(prefers-color-scheme: light)").matches ? LIGHT : DARK;
}

function getStoredTheme() {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === DARK || stored === LIGHT) return stored;
  } catch (_) {
    // localStorage unavailable — fall through
  }
  return null;
}

function setTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  document.querySelector('meta[name="theme-color"]').content =
    theme === LIGHT ? "#f4ead7" : "#0b0b0b";

  const toggle = document.querySelector(".theme-toggle");
  if (toggle) {
    const isLight = theme === LIGHT;
    toggle.setAttribute("aria-pressed", String(isLight));
    toggle.setAttribute("aria-label", isLight ? "Switch to dark theme" : "Switch to light theme");
    toggle.querySelector(".theme-toggle__icon").textContent = isLight ? "🌙" : "☀️";
    toggle.querySelector(".theme-toggle__label").textContent = isLight ? "Dark" : "Light";
  }

  updateCalendarTheme(theme);

  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch (_) {
    // localStorage unavailable — ignore
  }
}

function updateCalendarTheme(theme) {
  const bgColor = theme === LIGHT ? "#ffffff" : "#0b0b0b";
  const url = new URL("https://calendar.google.com/calendar/embed");
  url.search = new URLSearchParams({
    src: contactEmail,
    ctz: "Asia/Kolkata",
    mode: "MONTH",
    showTitle: "0",
    showTabs: "0",
    showPrint: "0",
    showCalendars: "0",
    showTz: "0",
    bgcolor: bgColor,
  }).toString();

  if (calendarFrame) {
    calendarFrame.src = url.toString();
  }
}

function initTheme() {
  const stored = getStoredTheme();
  const theme = stored || getSystemTheme();
  setTheme(theme);
}

document.querySelector("#current-year").textContent = String(new Date().getFullYear());

const menuButton = document.querySelector(".blade-toggle");
const mobileMenu = document.querySelector("#mobile-menu");

function setMenuOpen(open) {
  menuButton.setAttribute("aria-expanded", String(open));
  menuButton.setAttribute("aria-label", open ? "Close navigation menu" : "Open navigation menu");
  mobileMenu.hidden = !open;
}

menuButton.addEventListener("click", () => {
  setMenuOpen(menuButton.getAttribute("aria-expanded") !== "true");
});

mobileMenu.addEventListener("click", (event) => {
  if (event.target.closest("a")) {
    setMenuOpen(false);
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    if (!mobileMenu.hidden) {
      menuButton.focus();
    }
    setMenuOpen(false);
    closeHotspots();
  }
});

const hotspots = [...document.querySelectorAll(".hotspot")].map((element) => ({
  element,
  button: element.querySelector(".hotspot__button"),
  tip: element.querySelector(".hotspot__tip"),
  focused: false,
  pinned: false,
  pointerOver: false,
}));

function updateHotspot(hotspot) {
  const open = hotspot.focused || hotspot.pinned || hotspot.pointerOver;
  hotspot.button.setAttribute("aria-expanded", String(open));
  hotspot.tip.hidden = !open;
}

function closeHotspots(except = null) {
  for (const hotspot of hotspots) {
    if (hotspot === except) continue;
    hotspot.focused = false;
    hotspot.pinned = false;
    hotspot.pointerOver = false;
    updateHotspot(hotspot);
  }
}

for (const hotspot of hotspots) {
  function showTip() {
    closeHotspots(hotspot);
    updateHotspot(hotspot);
  }

  hotspot.element.addEventListener("pointerenter", (event) => {
    if (event.pointerType === "mouse") {
      hotspot.pointerOver = true;
      showTip();
    }
  });
  hotspot.element.addEventListener("pointerleave", (event) => {
    if (event.pointerType === "mouse") {
      hotspot.pointerOver = false;
      updateHotspot(hotspot);
    }
  });
  hotspot.button.addEventListener("focus", () => {
    hotspot.focused = true;
    showTip();
  });
  hotspot.button.addEventListener("blur", () => {
    hotspot.focused = false;
    updateHotspot(hotspot);
  });
  hotspot.button.addEventListener("click", () => {
    hotspot.pinned = !hotspot.pinned;
    if (hotspot.pinned) {
      showTip();
    } else {
      updateHotspot(hotspot);
    }
  });
}

document.addEventListener("click", (event) => {
  if (!event.target.closest(".hotspot")) {
    closeHotspots();
  }
});

// Theme toggle
const themeToggle = document.querySelector(".theme-toggle");
themeToggle.addEventListener("click", () => {
  const current = document.documentElement.getAttribute("data-theme");
  const next = current === LIGHT ? DARK : LIGHT;
  setTheme(next);
});

// Listen for system theme changes (only if no manual override stored)
window
  .matchMedia("(prefers-color-scheme: light)")
  .addEventListener("change", (event) => {
    if (!getStoredTheme()) {
      setTheme(event.matches ? LIGHT : DARK);
    }
  });

// Initialize theme on load
initTheme();
