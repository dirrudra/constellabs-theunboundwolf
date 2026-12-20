import { getAuth } from "./auth.js";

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

/* ------------------------------------------------------------------ */
/* The Pack — rotating member gallery                                  */
/* ------------------------------------------------------------------ */

const TIER_LABELS = {
  free: "Free Member",
  sled_dogs: "Sled Dog",
  army_dogs: "Army Dog",
  track_dogs: "Track Dog",
};

// Fallback faces shown until real members opt into the gallery in Supabase.
const DEMO_MEMBERS = [
  { display_name: "Arjun", city: "Pune", current_tier: "free", handle: "arjun" },
  { display_name: "Meera", city: "Bengaluru", current_tier: "free", handle: "meera" },
  { display_name: "Kabir", city: "Goa", current_tier: "free", handle: "kabir" },
  { display_name: "Rhea", city: "Mumbai", current_tier: "free", handle: "rhea" },
  { display_name: "Dev", city: "Hyderabad", current_tier: "free", handle: "dev" },
  { display_name: "Anaya", city: "Kochi", current_tier: "free", handle: "anaya" },
  { display_name: "Ishaan", city: "Delhi", current_tier: "free", handle: "ishaan" },
];

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[character]));
}

function safeImageUrl(value) {
  if (!value) return "";
  try {
    const url = new URL(value, window.location.origin);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

function renderPackCard(member, index) {
  const name = member.display_name || member.handle || "Rider";
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0])
      .join("")
      .toUpperCase() || "UW";
  const avatar = safeImageUrl(member.avatar_url);
  const tier = TIER_LABELS[member.current_tier] || "Member";
  const hue = 148 + ((index * 41) % 86);

  return `<article class="pack-card" style="--pack-hue:${hue}">
    <div class="pack-card__photo">
      <span class="pack-card__initials" aria-hidden="true">${escapeHtml(initials)}</span>
      ${
        avatar
          ? `<img src="${escapeHtml(avatar)}" alt="${escapeHtml(name)}" loading="lazy" decoding="async" onerror="this.remove()" />`
          : ""
      }
    </div>
    <div class="pack-card__meta">
      <h3>${escapeHtml(name)}</h3>
      <p>${escapeHtml(member.city || "On the road")}</p>
      <span class="pack-card__tier">${escapeHtml(tier)}</span>
    </div>
  </article>`;
}

async function loadGalleryMembers() {
  const { configured, client, config } = await getAuth();
  let fromDb = [];

  if (configured && client && config.features?.galleryFromDb !== false) {
    const { data, error } = await client
      .from("public_member_gallery")
      .select("id, handle, display_name, avatar_url, city, current_tier, rider_no")
      .limit(7);
    if (!error && Array.isArray(data)) {
      fromDb = data;
    }
  }

  // Keep the carousel stocked with seven faces while the real pack is still forming.
  if (fromDb.length >= 7) return fromDb.slice(0, 7);

  const taken = new Set(
    fromDb.flatMap((member) => [member.handle, member.display_name].filter(Boolean))
  );
  const fillers = DEMO_MEMBERS.filter(
    (member) => !taken.has(member.handle) && !taken.has(member.display_name)
  );
  return [...fromDb, ...fillers].slice(0, 7);
}

let galleryAbort = null;

async function initPackGallery() {
  const track = document.querySelector("[data-pack-track]");
  if (!track) return;

  if (galleryAbort) galleryAbort.abort();
  galleryAbort = new AbortController();
  const { signal } = galleryAbort;

  const members = await loadGalleryMembers();
  if (signal.aborted) return;
  track.innerHTML = members.map(renderPackCard).join("");
  track.scrollLeft = 0;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const prevButton = document.querySelector("[data-pack-prev]");
  const nextButton = document.querySelector("[data-pack-next]");
  const AUTOPLAY_MS = 4200;

  let index = 0;
  let timer = null;
  let hovering = false;
  let focused = false;
  let pressing = false;
  let scrollIdle = null;
  let resizeFrame = null;

  const metrics = () => {
    const cards = track.querySelectorAll(".pack-card");
    const card = cards[0];
    if (!card) return { step: 0, maxIndex: 0 };
    const gap = Number.parseFloat(getComputedStyle(track).columnGap) || 0;
    const step = card.getBoundingClientRect().width + gap;
    if (!step) return { step: 0, maxIndex: 0 };
    // Three cards on wide screens, two on tablets, one with a peek on phones.
    const perView = Math.max(
      1,
      Math.min(cards.length, Math.floor((track.clientWidth + gap) / step + 0.01))
    );
    return { step, maxIndex: Math.max(0, cards.length - perView) };
  };

  const syncControls = (maxIndex) => {
    const disabled = maxIndex === 0;
    if (prevButton) prevButton.disabled = disabled;
    if (nextButton) nextButton.disabled = disabled;
  };

  const goTo = (requested) => {
    const { step, maxIndex } = metrics();
    syncControls(maxIndex);
    if (!step || maxIndex === 0) {
      index = 0;
      return;
    }
    let next = requested;
    if (next > maxIndex) next = 0;
    if (next < 0) next = maxIndex;
    index = next;
    track.scrollTo({
      left: index * step,
      behavior: reduceMotion ? "auto" : "smooth",
    });
  };

  const canAutoplay = () =>
    !reduceMotion && !hovering && !focused && !pressing && !document.hidden;

  const stop = () => {
    if (timer !== null) {
      window.clearInterval(timer);
      timer = null;
    }
  };

  const start = () => {
    stop();
    if (!canAutoplay() || metrics().maxIndex === 0) return;
    timer = window.setInterval(() => goTo(index + 1), AUTOPLAY_MS);
  };

  const nudge = (direction) => {
    stop();
    goTo(index + direction);
    start();
  };

  prevButton?.addEventListener("click", () => nudge(-1), { signal });
  nextButton?.addEventListener("click", () => nudge(1), { signal });

  track.addEventListener(
    "pointerenter",
    (event) => {
      if (event.pointerType !== "mouse") return;
      hovering = true;
      stop();
    },
    { signal }
  );
  track.addEventListener(
    "pointerleave",
    (event) => {
      if (event.pointerType !== "mouse") return;
      hovering = false;
      start();
    },
    { signal }
  );

  track.addEventListener(
    "pointerdown",
    () => {
      pressing = true;
      stop();
    },
    { signal }
  );
  const endPress = () => {
    if (!pressing) return;
    pressing = false;
    start();
  };
  window.addEventListener("pointerup", endPress, { signal });
  window.addEventListener("pointercancel", endPress, { signal });

  track.addEventListener(
    "focusin",
    () => {
      focused = true;
      stop();
    },
    { signal }
  );
  track.addEventListener(
    "focusout",
    () => {
      focused = false;
      start();
    },
    { signal }
  );

  track.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        nudge(-1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        nudge(1);
      }
    },
    { signal }
  );

  track.addEventListener(
    "scroll",
    () => {
      window.clearTimeout(scrollIdle);
      scrollIdle = window.setTimeout(() => {
        const { step, maxIndex } = metrics();
        syncControls(maxIndex);
        if (step) {
          index = Math.min(
            maxIndex,
            Math.max(0, Math.ceil(track.scrollLeft / step - 0.05))
          );
        }
        start();
      }, 140);
    },
    { passive: true, signal }
  );

  const realign = () => {
    stop();
    const { step, maxIndex } = metrics();
    syncControls(maxIndex);
    if (step) {
      index = Math.min(index, maxIndex);
      track.scrollTo({ left: index * step, behavior: "auto" });
    }
    start();
  };

  const queueRealign = () => {
    window.cancelAnimationFrame(resizeFrame);
    resizeFrame = window.requestAnimationFrame(realign);
  };

  const resizeObserver =
    typeof ResizeObserver === "function" ? new ResizeObserver(queueRealign) : null;
  resizeObserver?.observe(track);
  window.addEventListener("resize", queueRealign, { signal });

  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden) stop();
      else start();
    },
    { signal }
  );

  signal.addEventListener("abort", () => {
    stop();
    window.clearTimeout(scrollIdle);
    window.cancelAnimationFrame(resizeFrame);
    resizeObserver?.disconnect();
  });

  syncControls(metrics().maxIndex);
  start();
}

/* ------------------------------------------------------------------ */
/* Join the Pack — tier modal + Free-tier signup / sign-in             */
/* ------------------------------------------------------------------ */

async function initJoinFlow() {
  const modal = document.querySelector("#join-modal");
  if (!modal) return;

  const intro = modal.querySelector(".join-modal__intro");
  const tierGrid = modal.querySelector(".tier-grid");
  const joinSwitch = modal.querySelector("[data-join-switch]");
  const joinForm = modal.querySelector("[data-join-form]");
  const joinNote = modal.querySelector("[data-join-note]");
  const joinSubmit = joinForm.querySelector("button[type=submit]");
  const signinForm = modal.querySelector("[data-signin-form]");
  const signinNote = modal.querySelector("[data-signin-note]");
  const signinSubmit = signinForm.querySelector("button[type=submit]");
  const success = modal.querySelector("[data-join-success]");
  const successTitle = success.querySelector("h3");
  const successMessage = success.querySelector("[data-success-message]");
  const whatsappLink = modal.querySelector("[data-whatsapp-link]");

  const { configured, client, config } = await getAuth();

  if (whatsappLink && config.whatsappInviteUrl) {
    whatsappLink.href = config.whatsappInviteUrl;
    whatsappLink.target = "_blank";
    whatsappLink.rel = "noreferrer";
  }

  function showJoin() {
    intro.hidden = false;
    tierGrid.hidden = false;
    joinForm.hidden = false;
    joinSwitch.hidden = false;
    signinForm.hidden = true;
    success.hidden = true;
    joinNote.textContent = "";
    signinNote.textContent = "";
  }

  function showSignin() {
    intro.hidden = true;
    tierGrid.hidden = true;
    joinForm.hidden = true;
    joinSwitch.hidden = true;
    signinForm.hidden = false;
    success.hidden = true;
    joinNote.textContent = "";
    signinNote.textContent = "";
  }

  function showSuccess(name, message) {
    intro.hidden = true;
    tierGrid.hidden = true;
    joinForm.hidden = true;
    joinSwitch.hidden = true;
    signinForm.hidden = true;
    success.hidden = false;
    successTitle.textContent = name ? `Welcome to the pack, ${name}.` : "Welcome to the pack.";
    successMessage.textContent = message || "Your free rider pass is ready.";
  }

  function welcomeMember(name, hasSession) {
    if (hasSession) {
      showSuccess(
        name,
        "You’re in. Your free rider pass is active — say hello in the WhatsApp community next."
      );
    } else {
      showSuccess(
        name,
        "Check your email to confirm your account, then sign in. Your free rider pass is waiting."
      );
    }
    window.dispatchEvent(new CustomEvent("pack:member-joined"));
  }

  function openModal(mode) {
    if (!modal.open) modal.showModal();
    if (mode === "signin") showSignin();
    else showJoin();
  }

  function closeModal() {
    if (modal.open) modal.close();
  }

  document.querySelectorAll("[data-open-join]").forEach((button) => {
    button.addEventListener("click", () => openModal("join"));
  });
  document.querySelectorAll("[data-open-signin]").forEach((button) => {
    button.addEventListener("click", () => openModal("signin"));
  });
  modal.querySelectorAll("[data-close-join]").forEach((button) => {
    button.addEventListener("click", closeModal);
  });
  modal.addEventListener("click", (event) => {
    if (event.target === modal) closeModal();
  });

  modal.querySelector("[data-show-signin]")?.addEventListener("click", showSignin);
  modal.querySelector("[data-show-join]")?.addEventListener("click", showJoin);

  // Shareable deep link: /#join opens the signup modal directly.
  const openFromHash = () => {
    if (window.location.hash === "#join") openModal("join");
  };
  openFromHash();
  window.addEventListener("hashchange", openFromHash);

  joinForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!configured || !client) {
      joinNote.textContent = `Membership signup is opening shortly. Email ${contactEmail} to join the pack today.`;
      return;
    }
    if (!joinForm.reportValidity()) return;

    const data = new FormData(joinForm);
    const email = String(data.get("email") || "").trim();
    const password = String(data.get("password") || "");
    const displayName = String(data.get("display_name") || "").trim();

    joinNote.textContent = "Creating your rider pass…";
    joinSubmit.disabled = true;

    const { data: result, error } = await client.auth.signUp({
      email,
      password,
      options: {
        data: {
          display_name: displayName,
          whatsapp: String(data.get("whatsapp") || "").trim(),
          bike: String(data.get("bike") || "").trim(),
          city: String(data.get("city") || "").trim(),
          mailing_list: data.get("mailing_list") === "on",
          show_in_gallery: data.get("show_in_gallery") === "on",
        },
      },
    });

    joinSubmit.disabled = false;

    if (error) {
      joinNote.textContent = error.message;
      return;
    }

    joinNote.textContent = "";
    welcomeMember(displayName, Boolean(result?.session));
  });

  signinForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!configured || !client) {
      signinNote.textContent = "Member sign-in opens with the club database.";
      return;
    }
    if (!signinForm.reportValidity()) return;

    const data = new FormData(signinForm);
    signinNote.textContent = "Signing in…";
    signinSubmit.disabled = true;

    const { data: result, error } = await client.auth.signInWithPassword({
      email: String(data.get("email") || "").trim(),
      password: String(data.get("password") || ""),
    });

    signinSubmit.disabled = false;

    if (error) {
      signinNote.textContent = error.message;
      return;
    }

    signinNote.textContent = "";
    const name = result.user?.user_metadata?.display_name || "rider";
    welcomeMember(name, true);
  });
}

// Refresh the gallery after a successful join so opted-in members appear.
window.addEventListener("pack:member-joined", () => {
  initPackGallery();
});

initPackGallery();
initJoinFlow();
