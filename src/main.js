const contactEmail = "fenrirswakeig@gmail.com";
const calendarFrame = document.querySelector(".calendar-card__frame");
const calendarUrl = new URL("https://calendar.google.com/calendar/embed");

calendarUrl.search = new URLSearchParams({
  src: contactEmail,
  ctz: "Asia/Kolkata",
  mode: "MONTH",  // Show current month view only
  showTitle: "0",
  showTabs: "0",
  showPrint: "0",
  showCalendars: "0",
  showTz: "0",
  bgcolor: "#0b0b0b",
}).toString();

if (calendarFrame) {
  calendarFrame.src = calendarUrl.toString();
  calendarFrame.title = `Upcoming rides and events for ${contactEmail}`;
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
