/**
 * Spriha's system
 * Desktop windows, phone sheets, and both IDs.
 * Copy lives in content.js — this file is the behaviour.
 */
(function () {
  "use strict";

  if (typeof PORTFOLIO === "undefined") {
    document.body.textContent = "content.js didn’t load, so the desktop can’t start.";
    return;
  }

  const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const MOBILE = window.matchMedia("(max-width: 720px)");

  const WINDOW_SIZES = {
    about: { w: 620, h: 480 },
    projects: { w: 780, h: 540 },
    notes: { w: 420, h: 480 },
    photobooth: { w: 440, h: 520 },
    help: { w: 400, h: 300 },
    resume: { w: 640, h: 540 },
    tool: { w: 420, h: 360 },
  };

  const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  const WIFI = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9.5c4.4-3.8 11.6-3.8 16 0"/><path d="M7.2 13c2.7-2.3 6.9-2.3 9.6 0"/><path d="M10.2 16.2c1.1-.9 2.5-.9 3.6 0"/><circle cx="12" cy="19" r="1" fill="currentColor" stroke="none"/></svg>';
  const BATT = '<svg viewBox="0 0 28 14" aria-hidden="true"><rect x="1" y="1" width="22" height="12" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="24.2" y="4" width="2.2" height="6" rx="0.6" fill="currentColor"/><rect x="3.2" y="3.1" width="15.5" height="7.8" rx="1" fill="currentColor"/></svg>';
  const ICON_X = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 3l6 6M9 3L3 9" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
  const ICON_MIN = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6h7" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
  const ICON_PLUS = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 2.5v7M2.5 6h7" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';

  const state = {
    phase: "welcome",
    id: null,
    busy: false,
    windows: [],
    uid: 0,
    z: 10,
    focus: null,
    cascade: 0,
    menu: null,
    sheet: null,
    detail: null,
    sheetToken: 0,
    selected: { dev: 0, design: 0 },
    deal: { dev: false, design: false },
    photo: { alert: false, index: 0 },
    welcomeTimer: 0,
    clockTimer: 0,
  };

  let swallowClick = false;

  const screenEl = document.getElementById("screen");
  const phoneEl = document.getElementById("phone");
  const welcomeEl = document.getElementById("welcome");

  function isMobile() {
    return MOBILE.matches;
  }

  function current() {
    return PORTFOLIO.ids[state.id] || PORTFOLIO.ids.dev;
  }

  function esc(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeColor(value) {
    return /^#[0-9a-fA-F]{6}$/.test(value) ? value : "#C9BCF3";
  }

  function realUrl(value) {
    const raw = String(value || "").trim();
    if (!raw || /\[|\]|\s|placeholder|YOUR_/i.test(raw)) return "";
    try {
      const url = new URL(raw);
      if (url.protocol !== "http:" && url.protocol !== "https:") return "";
      return url.href;
    } catch (err) {
      return "";
    }
  }

  function realEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());
  }

  function isShown(el) {
    if (!el || !el.isConnected) return false;
    let node = el;
    while (node && node !== document.documentElement) {
      const style = getComputedStyle(node);
      if (style.display === "none" || style.visibility === "hidden") return false;
      node = node.parentElement;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function announce(message) {
    const live = document.getElementById("live");
    if (!live) return;
    live.textContent = "";
    window.setTimeout(function () {
      live.textContent = message;
    }, 30);
  }

  function syncShells() {
    const mobile = isMobile();
    const desk = document.getElementById("desk");
    if ("inert" in desk) {
      desk.inert = mobile;
      phoneEl.inert = !mobile;
    }
  }

  /* ---------- Clock ---------- */

  function clockParts(date) {
    let hour = date.getHours();
    const minute = String(date.getMinutes()).padStart(2, "0");
    const suffix = hour >= 12 ? "PM" : "AM";
    hour = hour % 12 || 12;
    const day = DAYS[date.getDay()] + " " + date.getDate() + " " + MONTHS[date.getMonth()];
    const time = hour + ":" + minute + " " + suffix;
    return { date: day, time: time, iso: date.toISOString(), title: day + " " + time };
  }

  function tickClock() {
    const parts = clockParts(new Date());
    document.querySelectorAll("[data-clock='time']").forEach(function (el) {
      el.textContent = parts.time;
    });
    document.querySelectorAll("[data-clock='date']").forEach(function (el) {
      el.textContent = parts.date;
    });
    document.querySelectorAll("[data-clock-root]").forEach(function (el) {
      el.setAttribute("datetime", parts.iso);
      el.title = parts.title;
    });
  }

  function startClock() {
    tickClock();
    if (state.clockTimer) return;
    state.clockTimer = window.setInterval(tickClock, 1000);
  }

  /* ---------- Small HTML bits ---------- */

  function chips(list) {
    if (!list || !list.length) return "";
    return (
      '<ul class="chips">' +
      list
        .map(function (tag, index) {
          return '<li class="chip chip-' + (index % 4) + '">' + esc(tag) + "</li>";
        })
        .join("") +
      "</ul>"
    );
  }

  function extClass(ext) {
    const known = ["fig", "html", "jsx", "tsx", "py", "ai", "psd", "png", "css", "js"];
    return known.indexOf(ext) !== -1 ? "ext-" + ext : "ext-fig";
  }

  function projectCover(project) {
    const src = String((project && project.image) || "");
    if (!/^assets\/(?:[a-z0-9._-]+\/)*[a-z0-9._-]+$/i.test(src)) {
      return fileIcon(project.ext, true);
    }
    return (
      '<img class="project-cover" src="' +
      esc(src) +
      '" alt="" width="808" height="632">'
    );
  }

  function fileIcon(ext, large) {
    return (
      '<div class="file-icon ' +
      (large ? "is-lg " : "") +
      extClass(ext) +
      '" aria-hidden="true"><span class="file-ext">.' +
      esc(ext) +
      "</span></div>"
    );
  }

  function appMeta(appId) {
    if (appId === "help") return { name: "Help", icon: "assets/logo-starburst.svg" };
    if (appId.indexOf("tool:") === 0) {
      const tool = current().tools.find(function (item) {
        return item.id === appId.slice(5);
      });
      return tool || { name: "Tool", icon: "" };
    }
    const found = PORTFOLIO.desktopApps.find(function (item) {
      return item.id === appId;
    });
    return found || { name: "Window", icon: "" };
  }

  function emailHTML() {
    const email = PORTFOLIO.email;
    if (realEmail(email)) {
      return '<a class="email-link" href="mailto:' + esc(email) + '">' + esc(email) + "</a>";
    }
    return '<span class="email-link">' + esc(email) + "</span>";
  }

  /* ---------- App bodies ---------- */

  function renderAbout() {
    const id = current();
    return (
      '<div class="about">' +
      '<div class="avatar-frame"><img src="' +
      esc(current().avatar) +
      '" alt="" width="200" height="200"></div>' +
      '<div class="about-copy"><h3>' +
      esc(PORTFOLIO.greeting) +
      '</h3><p class="role">' +
      esc(id.role) +
      '</p><p class="bio">' +
      esc(id.bio) +
      "</p>" +
      chips(id.skills) +
      '<div class="about-actions">' +
      '<button type="button" class="btn" data-open="projects">' +
      esc(PORTFOLIO.ctaProjects) +
      "</button>" +
      '<button type="button" class="btn secondary" data-open="notes">' +
      esc(PORTFOLIO.ctaNotes) +
      '</button><button type="button" class="btn secondary" data-open="resume">' +
      esc(PORTFOLIO.ctaResume) +
      "</button></div></div></div>"
    );
  }

  function selectedIndex() {
    const list = current().projects;
    let index = state.selected[state.id] || 0;
    if (!list.length) return 0;
    if (index < 0 || index >= list.length) index = 0;
    state.selected[state.id] = index;
    return index;
  }

  function previewInner(project) {
    if (!project) return "<p>Add a project in content.js.</p>";
    const url = realUrl(project.url);
    const link = url
      ? '<a class="btn" href="' +
        esc(url) +
        '" target="_blank" rel="noopener noreferrer">' +
        esc(project.linkLabel || PORTFOLIO.caseStudyLabel) +
        '<span class="sr-only"> (opens in a new tab)</span></a>'
      : "";
    return (
      projectCover(project) +
      "<h3>" +
      esc(project.name) +
      '</h3><p class="meta">' +
      esc(project.type) +
      " · " +
      esc(project.year) +
      '</p><p class="blurb">' +
      esc(project.blurb) +
      "</p>" +
      chips(project.tags) +
      '<div class="preview-actions">' +
      link +
      "</div>"
    );
  }

  function splitProjects(projects) {
    const featured = [];
    const more = [];
    projects.forEach(function (project, index) {
      if (project.featured) featured.push(index);
      else more.push(index);
    });
    return { featured: featured, more: more };
  }

  function fileButton(project, index, selected) {
    const on = index === selected;
    return (
      '<button type="button" class="file-btn' +
      (on ? " is-selected" : "") +
      '" data-project="' +
      index +
      '" aria-pressed="' +
      (on ? "true" : "false") +
      '">' +
      fileIcon(project.ext) +
      '<span class="file-name">' +
      esc(project.name) +
      "</span></button>"
    );
  }

  function fileRow(project, index, selected) {
    const pressed = selected == null ? "" : ' aria-pressed="' + (index === selected ? "true" : "false") + '"';
    return (
      '<button type="button" class="file-row' +
      (selected != null && index === selected ? " is-selected" : "") +
      '" data-project="' +
      index +
      '"' +
      pressed +
      ">" +
      fileIcon(project.ext) +
      "<span><strong>" +
      esc(project.name) +
      "</strong><small>" +
      esc(project.type) +
      " · ." +
      esc(project.ext) +
      "</small></span></button>"
    );
  }

  function projectGroup(label, indexes, projects, selected, asIcons) {
    return (
      '<p class="file-kicker">' +
      esc(label) +
      "</p>" +
      '<div class="' +
      (asIcons ? "file-grid" : "more-list") +
      '" role="group" aria-label="' +
      esc(label) +
      '">' +
      indexes
        .map(function (index) {
          return asIcons
            ? fileButton(projects[index], index, selected)
            : fileRow(projects[index], index, selected);
        })
        .join("") +
      "</div>"
    );
  }

  function renderProjects(context) {
    const projects = current().projects;
    if (!projects.length) return '<p class="pad">Add projects in content.js.</p>';
    const groups = splitProjects(projects);
    const grouped = groups.featured.length > 0 && groups.more.length > 0;
    if (context === "sheet") {
      if (state.detail != null && projects[state.detail]) {
        return '<div class="preview sheet-preview">' + previewInner(projects[state.detail]) + "</div>";
      }
      if (!grouped) {
        return (
          '<div class="project-list">' +
          projects
            .map(function (project, index) {
              return fileRow(project, index);
            })
            .join("") +
          "</div>"
        );
      }
      return (
        '<div class="project-list">' +
        projectGroup("Top picks", groups.featured, projects, null, false) +
        projectGroup("More projects", groups.more, projects, null, false) +
        "</div>"
      );
    }
    const selected = selectedIndex();
    if (!grouped) {
      return (
        '<div class="finder"><div class="finder-files" role="group" aria-label="Project files">' +
        projects
          .map(function (project, index) {
            return fileButton(project, index, selected);
          })
          .join("") +
        '</div><div class="preview">' +
        previewInner(projects[selected]) +
        "</div></div>"
      );
    }
    return (
      '<div class="finder is-grouped"><div class="finder-files">' +
      projectGroup("Top picks", groups.featured, projects, selected, true) +
      projectGroup("More projects", groups.more, projects, selected, false) +
      '</div><div class="preview">' +
      previewInner(projects[selected]) +
      "</div></div>"
    );
  }

  function renderNotes() {
    const notes = current().notes;
    const done = !!state.deal[state.id];
    const items = notes.items
      .map(function (item) {
        return (
          '<li class="check-item is-done"><span class="box" aria-hidden="true">✓</span><span><span class="sr-only">Done. </span>' +
          esc(item) +
          "</span></li>"
        );
      })
      .join("");
    const deal = done
      ? '<li class="check-item is-done"><span class="box" aria-hidden="true">✓</span><span><span class="sr-only">Done. </span>' +
        esc(notes.closing) +
        "</span></li>"
      : '<li class="check-item"><button type="button" class="deal-btn" data-action="tick-deal" aria-label="' +
        esc(notes.closing + ", " + notes.hint) +
        '"><span class="box pulse" aria-hidden="true"></span><span class="deal-label">' +
        esc(notes.closing) +
        '</span><span class="hint">' +
        esc(notes.hint) +
        "</span></button></li>";
    const reply = done
      ? '<div class="reply"><p>' +
        esc(notes.reply) +
        '</p><div class="reply-row">' +
        emailHTML() +
        '<button type="button" class="btn" data-action="copy-email">Copy</button></div></div>'
      : "";
    return '<div class="notes"><ul class="check-list">' + items + deal + "</ul>" + reply + "</div>";
  }

  function photoAlertHTML() {
    const booth = PORTFOLIO.photoBooth;
    const id = "pb" + Math.random().toString(36).slice(2, 8);
    const message = booth.messages[state.photo.index % booth.messages.length] || "";
    return (
      '<div class="pb-alert"><div class="pb-dialog" role="alertdialog" aria-modal="true" aria-labelledby="' +
      id +
      '-t" aria-describedby="' +
      id +
      '-d"><h3 id="' +
      id +
      '-t">' +
      esc(booth.title) +
      '</h3><p class="pb-msg" id="' +
      id +
      '-d">' +
      esc(message) +
      '</p><div class="pb-actions"><button type="button" class="btn secondary" data-action="photo-again">' +
      esc(booth.tryAgain) +
      '</button><button type="button" class="btn" data-action="photo-ok">' +
      esc(booth.okay) +
      "</button></div></div></div>"
    );
  }

  function renderPhoto() {
    const booth = PORTFOLIO.photoBooth;
    return (
      '<div class="pb"><div class="viewfinder">' +
      '<span class="corner tl"></span><span class="corner tr"></span><span class="corner bl"></span><span class="corner br"></span>' +
      '<img class="vf-avatar" src="' +
      esc(current().avatar) +
      '" alt="" width="160" height="160">' +
      '<p class="vf-caption">' +
      esc(booth.standby) +
      "</p></div>" +
      '<button type="button" class="shutter" data-action="shutter" aria-label="Take a photo"><span class="shutter-core" aria-hidden="true"></span></button>' +
      (state.photo.alert ? photoAlertHTML() : "") +
      "</div>"
    );
  }

  function renderTool(appId) {
    const tool = current().tools.find(function (item) {
      return item.id === appId.slice(5);
    });
    if (!tool) return '<p class="pad">This tool isn’t on this desk.</p>';
    return (
      '<div class="tool"><div class="tool-tile" style="--tile:' +
      safeColor(tool.color) +
      '"><img src="' +
      esc(tool.icon) +
      '" alt="" width="104" height="104"></div><div><h3>' +
      esc(tool.name) +
      '</h3><p class="kicker">How I use it</p><p>' +
      esc(tool.blurb) +
      "</p>" +
      chips(tool.tags) +
      "</div></div>"
    );
  }

  function renderResume() {
    const id = current();
    const resume = id.resume || {};
    const files = (resume.files || [])
      .map(function (file) {
        return (
          '<a class="btn" href="' +
          esc(file.href) +
          '" target="_blank" rel="noopener noreferrer">' +
          esc(file.label) +
          '<span class="sr-only"> (opens in a new tab)</span></a>'
        );
      })
      .join("");
    const groups = (resume.skillGroups || [])
      .map(function (group) {
        return "<p><strong>" + esc(group.name) + ".</strong> " + esc(group.items) + "</p>";
      })
      .join("");
    const jobs = (resume.jobs || [])
      .map(function (job) {
        const points = (job.points || [])
          .map(function (point) {
            return "<li>" + esc(point) + "</li>";
          })
          .join("");
        return (
          '<article class="job"><h4>' +
          esc(job.role) +
          '</h4><p class="meta">' +
          esc(job.dates) +
          " · " +
          esc(job.place) +
          "</p><ul>" +
          points +
          "</ul></article>"
        );
      })
      .join("");
    const school = (resume.education || [])
      .map(function (item) {
        return "<p><strong>" + esc(item.name) + ".</strong> " + esc(item.detail) + "</p>";
      })
      .join("");
    return (
      '<article class="resume"><header class="resume-top"><p class="kicker">' +
      esc(resume.headline || "Resume") +
      "</p><h3>Spriha</h3><p class=\"meta\">" +
      esc(PORTFOLIO.location) +
      " · " +
      esc(PORTFOLIO.phone) +
      " · " +
      emailHTML() +
      '</p><div class="about-actions">' +
      files +
      "</div></header><p>" +
      esc(resume.summary || id.bio) +
      '</p><h4>Experience</h4>' +
      jobs +
      "<h4>Skills</h4>" +
      groups +
      "<h4>Education</h4>" +
      school +
      "</article>"
    );
  }

  function renderHelp() {
    return '<div class="pad help"><p>' + esc(PORTFOLIO.help) + "</p></div>";
  }

  function renderApp(appId, context) {
    if (appId === "about") return renderAbout();
    if (appId === "projects") return renderProjects(context);
    if (appId === "notes") return renderNotes();
    if (appId === "resume") return renderResume();
    if (appId === "photobooth") return renderPhoto();
    if (appId === "help") return renderHelp();
    if (appId.indexOf("tool:") === 0) return renderTool(appId);
    return '<p class="pad">Nothing here yet.</p>';
  }

  function refreshApp(appId) {
    document.querySelectorAll("[data-app-body]").forEach(function (el) {
      if (el.dataset.appBody !== appId) return;
      const context = el.closest(".sheet") ? "sheet" : "window";
      el.innerHTML = renderApp(appId, context);
    });
  }

  /* ---------- Login, dock, phone ---------- */

  /* A wallpaper path from content.js, safe to drop into a CSS url(). */
  function wallpaperURL(id) {
    const raw = String((id && id.wallpaperImage) || "").trim();
    if (!raw || /["'()\\\s]/.test(raw)) return "";
    return raw;
  }

  function wallpaperAttrs(id) {
    const url = wallpaperURL(id);
    if (!url) return "";
    return ' style="background-image:url(\'' + url + '\')"';
  }

  function paintWallpaper() {
    const id = state.id ? current() : null;
    const url = id ? wallpaperURL(id) : "";
    document.querySelectorAll(".wallpaper").forEach(function (el) {
      if (!id) return;
      el.dataset.kind = id.wallpaper;
      el.classList.toggle("has-photo", Boolean(url));
      el.style.backgroundImage = url ? 'url("' + url + '")' : "";
    });
    const showPhoto = Boolean(url) && state.phase === "desktop";
    phoneEl.classList.toggle("has-photo", showPhoto);
    phoneEl.style.backgroundImage = showPhoto ? 'url("' + url + '")' : "";
  }

  function loginCard(key) {
    const id = PORTFOLIO.ids[key];
    return (
      '<div class="id-card" data-id="' +
      esc(key) +
      '"><img class="id-avatar" src="' +
      esc(id.avatar) +
      '" alt="" width="72" height="72"><span class="id-label">' +
      esc(id.label) +
      '</span><button type="button" class="btn id-login" data-id="' +
      esc(key) +
      '">' +
      esc(PORTFOLIO.loginButton) +
      '</button><span class="id-spin" aria-hidden="true"><img src="assets/logo-starburst.svg" alt="" class="spin" width="36" height="36"><span>Logging in…</span></span></div>'
    );
  }

  function loginHTML() {
    return (
      '<div class="login"><p class="eyebrow">' +
      esc(PORTFOLIO.systemName) +
      '</p><div class="login-body"><h1>' +
      esc(PORTFOLIO.loginTitle) +
      '</h1><p class="login-hint">' +
      esc(PORTFOLIO.loginHint) +
      '</p><div class="login-cards">' +
      loginCard("dev") +
      loginCard("design") +
      "</div></div></div>"
    );
  }

  function iconButton(className, appId, name, icon, extra) {
    return (
      '<button type="button" class="' +
      className +
      '" data-open="' +
      esc(appId) +
      '"' +
      (className === "dock-btn" ? ' aria-label="' + esc(name) + '"' : "") +
      ">" +
      (className === "dock-btn" ? '<span class="tip" aria-hidden="true">' + esc(name) + "</span>" : "") +
      '<img src="' +
      esc(icon) +
      '" alt="" draggable="false" width="52" height="52">' +
      (extra || "") +
      (className === "dock-btn" ? "" : "<span>" + esc(name) + "</span>") +
      "</button>"
    );
  }

  function externalLinks() {
    return (PORTFOLIO.links || []).filter(function (link) {
      return (!link.desk || link.desk === state.id) && realUrl(link.url);
    });
  }

  function linkIcon(className, link) {
    const dock = className === "dock-btn";
    return (
      '<button type="button" class="' +
      className +
      '" data-link="' +
      esc(link.id) +
      '"' +
      (dock ? ' aria-label="' + esc(link.name) + '"' : "") +
      ">" +
      (dock ? '<span class="tip" aria-hidden="true">' + esc(link.name) + "</span>" : "") +
      '<img src="' +
      esc(link.icon) +
      '" alt="" draggable="false" width="52" height="52">' +
      (dock ? "" : "<span>" + esc(link.name) + "</span>") +
      "</button>"
    );
  }

  let linkAnchor = null;

  function linkById(id) {
    return externalLinks().find(function (link) {
      return link.id === id;
    });
  }

  function linkPreviewEl() {
    let box = document.getElementById("link-preview");
    if (!box) {
      box = document.createElement("div");
      box.id = "link-preview";
      box.className = "link-preview";
      box.setAttribute("role", "dialog");
      document.body.appendChild(box);
    }
    return box;
  }

  function closeLinkPreview(restore) {
    const box = document.getElementById("link-preview");
    if (!box || !box.classList.contains("is-open")) return;
    box.classList.remove("is-open");
    const anchor = linkAnchor;
    linkAnchor = null;
    if (restore && anchor && anchor.isConnected) anchor.focus({ preventScroll: true });
  }

  function placeLinkPreview(button, box) {
    const shell = button.closest(".screen, #phone");
    const bounds = shell ? shell.getBoundingClientRect() : { top: 0, left: 0, right: window.innerWidth, bottom: window.innerHeight };
    const rect = button.getBoundingClientRect();
    const width = box.offsetWidth;
    const height = box.offsetHeight;
    let left = rect.left + rect.width / 2 - width / 2;
    let top = rect.top - height - 10;
    if (top < bounds.top + 8) top = rect.bottom + 10;
    left = Math.max(bounds.left + 8, Math.min(left, bounds.right - width - 8));
    if (top + height > bounds.bottom - 8) top = Math.max(bounds.top + 8, bounds.bottom - height - 8);
    box.style.left = left + "px";
    box.style.top = top + "px";
  }

  function openLinkPreview(button) {
    const link = linkById(button.dataset.link);
    if (!link) return;
    const box = linkPreviewEl();
    const avatar = (current() && current().avatar) || "assets/pfp.jpeg";
    box.dataset.link = link.id;
    box.setAttribute("aria-label", link.name + " preview");
    box.innerHTML =
      '<p class="link-preview-kicker">' +
      esc(link.name) +
      '</p><img class="link-preview-avatar" src="' +
      esc(avatar) +
      '" alt=""><h2>' +
      esc(link.who || "Spriha") +
      '</h2><p class="link-preview-id">' +
      esc(link.handle) +
      '</p><p class="link-preview-line">' +
      esc(link.line || "") +
      '</p><a class="btn" href="' +
      esc(realUrl(link.url)) +
      '" target="_blank" rel="noopener">Full view<span class="sr-only"> (opens in a new tab)</span></a>';
    linkAnchor = button;
    box.classList.add("is-open");
    box.style.visibility = "hidden";
    placeLinkPreview(button, box);
    box.style.visibility = "";
    const full = box.querySelector(".btn");
    if (full) full.focus({ preventScroll: true });
  }

  function toggleLinkPreview(button) {
    const box = document.getElementById("link-preview");
    if (box && box.classList.contains("is-open") && box.dataset.link === button.dataset.link) {
      closeLinkPreview(true);
      return;
    }
    openLinkPreview(button);
  }

  function dockHTML() {
    const tools = current()
      .tools.map(function (tool) {
        return iconButton("dock-btn", "tool:" + tool.id, tool.name, tool.icon, '<span class="dot" hidden></span>');
      })
      .join("");
    const links = externalLinks()
      .map(function (link) {
        return linkIcon("dock-btn", link);
      })
      .join("");
    return tools + (links ? '<span class="dock-gap" aria-hidden="true"></span>' + links : "");
  }

  function desktopIconsHTML() {
    return PORTFOLIO.desktopApps
      .map(function (app) {
        return iconButton("desk-icon", app.id, app.name, app.icon);
      })
      .join("");
  }

  function phoneGridHTML() {
    const apps = PORTFOLIO.desktopApps.concat(
      current().tools.map(function (tool) {
        return { id: "tool:" + tool.id, name: tool.name, icon: tool.icon };
      })
    );
    return (
      apps
        .map(function (app) {
          return iconButton("app-icon", app.id, app.name, app.icon);
        })
        .join("") +
      externalLinks()
        .map(function (link) {
          return linkIcon("app-icon", link);
        })
        .join("")
    );
  }

  function menuBarHTML() {
    const menus = [
      ["file", "File"],
      ["edit", "Edit"],
      ["view", "View"],
      ["window", "Window"],
      ["help", "Help"],
    ]
      .map(function (pair) {
        return (
          '<div class="menu"><button type="button" class="menu-btn" data-menu="' +
          pair[0] +
          '" aria-expanded="false" aria-haspopup="true" aria-controls="menu-' +
          pair[0] +
          '">' +
          pair[1] +
          '</button><div class="dropdown" id="menu-' +
          pair[0] +
          '" role="menu" hidden></div></div>'
        );
      })
      .join("");
    return (
      '<header class="menubar"><div class="menu-left">' +
      '<button type="button" class="logo-btn" data-open="about" aria-label="About Spriha"><img src="assets/logo-starburst.svg" alt="" width="18" height="18"></button>' +
      '<strong class="app-name" id="active-app">' +
      esc(deskTitle()) +
      '</strong><nav class="menus" aria-label="Menu">' +
      menus +
      '</nav></div><div class="menu-right">' +
      '<button type="button" class="switch-id" data-action="switch-id">Switch ID</button>' +
      '<span class="status-icons" role="img" aria-label="Wi-Fi connected, battery charged">' +
      WIFI +
      BATT +
      "</span>" +
      '<time class="clock" data-clock-root><span class="clock-date" data-clock="date"></span><span data-clock="time"></span></time>' +
      "</div></header>"
    );
  }

  function osHTML() {
    const id = current();
    return (
      '<div class="os"><h1 class="sr-only" id="desk-label">Desktop. ' +
      esc(id.label) +
      '</h1><div class="wallpaper' +
      (wallpaperURL(id) ? " has-photo" : "") +
      '" data-kind="' +
      esc(id.wallpaper) +
      '"' +
      wallpaperAttrs(id) +
      '><span class="b1"></span><span class="b2"></span><span class="b3"></span><span class="b4"></span></div>' +
      menuBarHTML() +
      '<nav class="desktop-icons" aria-label="Desktop">' +
      desktopIconsHTML() +
      '</nav><div class="window-layer" id="window-layer"></div><div class="dock-wrap"><div class="dock" id="dock" aria-label="Dock">' +
      dockHTML() +
      "</div></div></div>"
    );
  }

  function phoneHomeHTML() {
    const id = current();
    return (
      '<div class="phone-ui"><div class="blobs" aria-hidden="true"><span class="b1"></span><span class="b2"></span><span class="b3"></span><span class="b4"></span></div>' +
      '<header class="status"><time class="status-time" data-clock-root data-clock="time"></time>' +
      '<span class="status-icons" role="img" aria-label="Wi-Fi connected, battery charged">' +
      WIFI +
      BATT +
      "</span></header>" +
      '<div class="phone-top"><p class="signed">Signed in as <strong>' +
      esc(id.label) +
      '</strong></p><button type="button" class="switch" data-action="switch-id">Switch ID</button></div>' +
      '<h1 class="sr-only">' +
      esc(id.label) +
      '</h1><nav class="home-grid" aria-label="Apps">' +
      phoneGridHTML() +
      '</nav><span class="home-bar" aria-hidden="true"></span></div>'
    );
  }

  function renderLogin() {
    state.phase = "login";
    screenEl.innerHTML = loginHTML();
    phoneEl.dataset.kind = "login";
    paintWallpaper();
    document.getElementById("phone-root").innerHTML = loginHTML();
    syncShells();
    focusLoginCard();
  }

  function focusLoginCard() {
    const visible = Array.from(document.querySelectorAll(".id-login")).find(isShown);
    if (visible) visible.focus({ preventScroll: true });
  }

  function updateDots() {
    const open = new Set(
      state.windows
        .filter(function (win) {
          return !win.closed;
        })
        .map(function (win) {
          return win.app;
        })
    );
    document.querySelectorAll(".dock-btn, .desk-icon").forEach(function (button) {
      const on = open.has(button.dataset.open);
      button.classList.toggle("is-open", on);
      const dot = button.querySelector(".dot");
      if (dot) dot.hidden = !on;
    });
  }

  function paintId() {
    const kind = current().wallpaper;
    document.querySelectorAll(".wallpaper").forEach(function (el) {
      el.dataset.kind = kind;
    });
    phoneEl.dataset.kind = kind;
    paintWallpaper();
    closeLinkPreview();
    const dock = document.getElementById("dock");
    if (dock) dock.innerHTML = dockHTML();
    const label = document.getElementById("desk-label");
    if (label) label.textContent = "Desktop. " + current().label;
    setAppName(deskTitle());
    if (state.phase === "desktop") {
      const returnFocus =
        document.activeElement &&
        document.activeElement.closest &&
        document.activeElement.closest("[data-action='switch-id']");
      document.getElementById("phone-root").innerHTML = phoneHomeHTML();
      if (returnFocus) {
        const again = Array.from(document.querySelectorAll("[data-action='switch-id']")).find(isShown);
        if (again) again.focus({ preventScroll: true });
      }
    }
    updateDots();
    tickClock();
  }

  /* ---------- Windows ---------- */

  function screenBox() {
    const style = getComputedStyle(screenEl);
    return {
      w: screenEl.clientWidth,
      h: screenEl.clientHeight,
      menu: parseFloat(style.getPropertyValue("--menu-h")) || 34,
      dock: parseFloat(style.getPropertyValue("--dock-space")) || 92,
    };
  }

  /* Keep every window fully on the laptop screen, under the menu and above the dock. */
  function clamp(win, x, y) {
    const box = screenBox();
    const minY = box.menu + 4;
    const maxX = Math.max(0, box.w - win.w);
    const maxY = Math.max(minY, box.h - box.dock - win.h + 10);
    return {
      x: Math.min(Math.max(0, x), maxX),
      y: Math.min(Math.max(minY, y), maxY),
    };
  }

  function fitSize(appId) {
    const key = appId.indexOf("tool:") === 0 ? "tool" : appId;
    const base = WINDOW_SIZES[key] || WINDOW_SIZES.tool;
    const box = screenBox();
    const maxW = Math.max(260, box.w - 20);
    let maxH = box.h - box.dock - 8;
    if (maxH < 200) maxH = Math.max(180, box.h - box.menu - 12);
    return { w: Math.min(base.w, maxW), h: Math.min(base.h, Math.max(180, maxH)) };
  }

  function nextCascade(w, h) {
    const step = state.cascade % 5;
    state.cascade += 1;
    return clamp({ w: w, h: h }, 118 + step * 26, 48 + step * 22);
  }

  function applyGeom(win) {
    const el = win.el;
    if (win.zoomed) {
      el.style.left = "8px";
      el.style.top = "calc(var(--menu-h) + 6px)";
      el.style.width = "calc(100% - 16px)";
      el.style.height = "calc(100% - var(--menu-h) - var(--dock-space) - 6px)";
      return;
    }
    el.style.left = win.x + "px";
    el.style.top = win.y + "px";
    el.style.width = win.w + "px";
    el.style.height = win.h + "px";
  }

  function deskTitle() {
    const id = state.id ? current() : null;
    return (id && id.menuName) || "Spriha";
  }

  function setAppName(name) {
    const el = document.getElementById("active-app");
    if (el) el.textContent = name;
  }

  function topVisibleWindow() {
    let best = null;
    state.windows.forEach(function (win) {
      if (win.closed || win.minimized) return;
      if (!best || win.z > best.z) best = win;
    });
    return best;
  }

  function focusedOrTop() {
    const focused = state.windows.find(function (win) {
      return !win.closed && !win.minimized && win.uid === state.focus;
    });
    return focused || topVisibleWindow();
  }

  function focusWindow(win) {
    if (!win || win.closed) return;
    state.focus = win.uid;
    state.z += 1;
    win.z = state.z;
    win.el.style.zIndex = String(win.z);
    document.querySelectorAll(".window").forEach(function (el) {
      el.classList.toggle("is-active", el === win.el);
    });
    setAppName(deskTitle());
    updateDots();
  }

  function clearDesktopFocus() {
    state.focus = null;
    document.querySelectorAll(".window").forEach(function (el) {
      el.classList.remove("is-active");
    });
    setAppName(deskTitle());
  }

  function bindWindow(win) {
    const bar = win.el.querySelector(".titlebar");
    bar.addEventListener("pointerdown", function (event) {
      if (event.button !== undefined && event.button !== 0) return;
      if (event.target.closest("button")) return;
      focusWindow(win);
      if (win.zoomed || win.minimized) return;
      const startX = event.clientX;
      const startY = event.clientY;
      const origX = win.x;
      const origY = win.y;
      let dragging = false;
      function move(ev) {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        if (!dragging && Math.hypot(dx, dy) < 4) return;
        dragging = true;
        document.body.classList.add("is-dragging");
        const point = clamp(win, origX + dx, origY + dy);
        win.x = point.x;
        win.y = point.y;
        applyGeom(win);
      }
      function end() {
        bar.removeEventListener("pointermove", move);
        bar.removeEventListener("pointerup", end);
        bar.removeEventListener("pointercancel", end);
        document.body.classList.remove("is-dragging");
      }
      bar.setPointerCapture(event.pointerId);
      bar.addEventListener("pointermove", move);
      bar.addEventListener("pointerup", end);
      bar.addEventListener("pointercancel", end);
    });
    bar.addEventListener("dblclick", function (event) {
      if (event.target.closest("button")) return;
      toggleZoom(win);
    });
    win.el.addEventListener("pointerdown", function () {
      focusWindow(win);
    });
  }

  function createWindow(appId, opener) {
    const meta = appMeta(appId);
    const size = fitSize(appId);
    const pos = nextCascade(size.w, size.h);
    const win = {
      uid: (state.uid += 1),
      app: appId,
      x: pos.x,
      y: pos.y,
      w: size.w,
      h: size.h,
      z: (state.z += 1),
      minimized: false,
      zoomed: false,
      mem: null,
      closed: false,
      opener: opener || null,
      el: null,
    };
    const el = document.createElement("section");
    el.className = "window";
    el.dataset.app = appId;
    el.id = "win-" + win.uid;
    el.tabIndex = -1;
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-labelledby", "wintitle-" + win.uid);
    el.style.zIndex = String(win.z);
    el.innerHTML =
      '<header class="titlebar"><div class="traffic">' +
      '<button type="button" class="traffic-btn close" data-win-action="close" aria-label="Close ' +
      esc(meta.name) +
      '">' +
      ICON_X +
      "</button>" +
      '<button type="button" class="traffic-btn min" data-win-action="min" aria-label="Minimise ' +
      esc(meta.name) +
      '">' +
      ICON_MIN +
      "</button>" +
      '<button type="button" class="traffic-btn zoom" data-win-action="zoom" aria-label="Zoom ' +
      esc(meta.name) +
      '">' +
      ICON_PLUS +
      "</button></div>" +
      '<h2 class="title" id="wintitle-' +
      win.uid +
      '">' +
      esc(meta.name) +
      "</h2><span></span></header>" +
      '<div class="window-body" data-app-body="' +
      esc(appId) +
      '">' +
      renderApp(appId, "window") +
      "</div>";
    win.el = el;
    state.windows.push(win);
    const layer = document.getElementById("window-layer");
    if (layer) layer.appendChild(el);
    applyGeom(win);
    bindWindow(win);
    focusWindow(win);
    el.focus({ preventScroll: true });
    return win;
  }

  function closeWindow(win) {
    if (!win || win.closed) return;
    win.closed = true;
    if (win.app === "photobooth") state.photo.alert = false;
    if (win.el) win.el.remove();
    if (state.focus === win.uid) state.focus = null;
    const next = topVisibleWindow();
    if (next) {
      focusWindow(next);
      next.el.focus({ preventScroll: true });
    } else {
      setAppName(deskTitle());
      updateDots();
      if (win.opener && win.opener.isConnected && isShown(win.opener)) {
        win.opener.focus({ preventScroll: true });
      }
    }
  }

  function minimizeWindow(win) {
    if (!win || win.closed || win.minimized) return;
    win.minimized = true;
    win.el.classList.add("is-min");
    win.el.inert = true;
    win.el.setAttribute("aria-hidden", "true");
    if (state.focus === win.uid) {
      state.focus = null;
      const next = topVisibleWindow();
      if (next) {
        focusWindow(next);
        next.el.focus({ preventScroll: true });
      } else {
        setAppName(deskTitle());
        updateDots();
      }
    } else {
      updateDots();
    }
  }

  function restoreWindow(win) {
    if (!win || win.closed) return;
    win.minimized = false;
    win.el.classList.remove("is-min");
    win.el.inert = false;
    win.el.removeAttribute("aria-hidden");
    focusWindow(win);
    win.el.focus({ preventScroll: true });
  }

  function toggleZoom(win) {
    if (!win || win.closed) return;
    if (win.minimized) restoreWindow(win);
    if (win.zoomed) {
      win.zoomed = false;
      win.x = win.mem.x;
      win.y = win.mem.y;
      win.w = win.mem.w;
      win.h = win.mem.h;
      applyGeom(win);
    } else {
      win.mem = { x: win.x, y: win.y, w: win.w, h: win.h };
      win.zoomed = true;
      applyGeom(win);
    }
    focusWindow(win);
  }

  function reflowWindows() {
    if (isMobile()) return;
    const box = screenBox();
    if (box.w < 50) return;
    state.windows.forEach(function (win) {
      if (win.closed || win.zoomed) return;
      const maxW = Math.max(240, box.w - 16);
      const maxH = Math.max(180, box.h - box.dock - 8);
      win.w = Math.min(win.w, maxW);
      win.h = Math.min(win.h, maxH);
      const point = clamp(win, win.x, win.y);
      win.x = point.x;
      win.y = point.y;
      applyGeom(win);
    });
  }

  function openApp(appId, opener) {
    if (state.busy || state.phase !== "desktop") return null;
    if (isMobile()) {
      openSheet(appId);
      return null;
    }
    const existing = state.windows.find(function (win) {
      return !win.closed && win.app === appId;
    });
    if (existing) {
      if (existing.minimized) restoreWindow(existing);
      else focusWindow(existing);
      return existing;
    }
    return createWindow(appId, opener || null);
  }

  function closeApp(appId) {
    state.windows
      .filter(function (win) {
        return !win.closed && win.app === appId;
      })
      .slice()
      .forEach(closeWindow);
    if (state.sheet === appId) closeSheet();
  }

  /* ---------- Phone sheets ---------- */

  function paintSheet(focusMode) {
    const sheet = document.getElementById("sheet");
    const app = state.sheet;
    if (!sheet || !app) return;
    const meta = appMeta(app);
    const backLabel = app === "projects" && state.detail != null ? "Projects" : "Home";
    sheet.innerHTML =
      '<div class="sheet-bar"><button type="button" class="back" data-action="sheet-back">' +
      esc(backLabel) +
      "</button><h2>" +
      esc(meta.name) +
      '</h2></div><div class="sheet-body" data-app-body="' +
      esc(app) +
      '">' +
      renderApp(app, "sheet") +
      "</div>";
    sheet.hidden = false;
    window.requestAnimationFrame(function () {
      sheet.classList.add("is-in");
    });
    let target = sheet.querySelector(".sheet-bar h2");
    if (focusMode === "detail") target = sheet.querySelector(".preview h3") || target;
    if (focusMode === "back") target = sheet.querySelector(".back");
    if (target) {
      if (target.tagName !== "BUTTON") target.tabIndex = -1;
      target.focus({ preventScroll: true });
    }
  }

  function openSheet(appId) {
    state.sheetToken += 1;
    state.sheet = appId;
    state.detail = null;
    paintSheet("title");
  }

  function closeSheet() {
    const sheet = document.getElementById("sheet");
    const token = (state.sheetToken += 1);
    state.sheet = null;
    state.detail = null;
    if (!sheet) return;
    function finish() {
      if (token !== state.sheetToken) return;
      sheet.hidden = true;
      sheet.classList.remove("is-in");
      sheet.innerHTML = "";
    }
    if (REDUCED) finish();
    else {
      sheet.classList.remove("is-in");
      window.setTimeout(finish, 240);
    }
  }

  function sheetBack() {
    if (state.sheet === "projects" && state.detail != null) {
      state.detail = null;
      paintSheet("back");
      return;
    }
    closeSheet();
  }

  /* ---------- Actions ---------- */

  function choose(id) {
    if (state.busy || state.phase !== "login" || !PORTFOLIO.ids[id]) return;
    state.busy = true;
    document.querySelectorAll(".id-login").forEach(function (button) {
      button.disabled = true;
    });
    document.querySelectorAll(".id-card").forEach(function (card) {
      if (card.dataset.id === id) {
        card.classList.add("is-loading");
        card.setAttribute("aria-busy", "true");
      }
    });
    announce("Logging in as " + PORTFOLIO.ids[id].label);
    window.setTimeout(function () {
      enterDesktop(id);
    }, REDUCED ? 160 : 700);
  }

  function enterDesktop(id) {
    state.id = id;
    state.phase = "desktop";
    state.busy = false;
    state.windows = [];
    state.focus = null;
    state.cascade = 0;
    state.sheet = null;
    state.detail = null;
    screenEl.innerHTML = osHTML();
    phoneEl.dataset.kind = current().wallpaper;
    paintWallpaper();
    document.getElementById("phone-root").innerHTML = phoneHomeHTML();
    const sheet = document.getElementById("sheet");
    sheet.hidden = true;
    sheet.innerHTML = "";
    startClock();
    syncShells();
    announce("Logged in as " + current().label);
    if (!isMobile()) {
      window.requestAnimationFrame(function () {
        if (screenBox().w > 50) createWindow("about", null);
      });
    } else {
      const button = Array.from(document.querySelectorAll("[data-action='switch-id']")).find(isShown);
      if (button) button.focus({ preventScroll: true });
    }
  }

  function switchId() {
    if (state.busy || state.phase !== "desktop" || !state.id) return;
    const next = state.id === "dev" ? "design" : "dev";
    const targets = [document.querySelector(".os"), phoneEl].filter(Boolean);
    function mutate() {
      state.id = next;
      state.windows
        .filter(function (win) {
          return !win.closed && win.app.indexOf("tool:") === 0;
        })
        .slice()
        .forEach(closeWindow);
      if (state.sheet && state.sheet.indexOf("tool:") === 0) closeSheet();
      state.detail = null;
      paintId();
      ["about", "notes", "projects", "resume", "photobooth"].forEach(refreshApp);
      if (state.sheet) paintSheet("title");
      announce("Switched to " + current().label);
      window.requestAnimationFrame(function () {
        targets.forEach(function (el) {
          el.classList.remove("is-fading");
        });
        state.busy = false;
      });
    }
    state.busy = true;
    if (REDUCED) {
      mutate();
      return;
    }
    targets.forEach(function (el) {
      el.classList.add("is-fading");
    });
    window.setTimeout(mutate, 260);
  }

  function logout() {
    closeMenu();
    state.windows = [];
    state.focus = null;
    state.cascade = 0;
    state.sheet = null;
    state.detail = null;
    state.photo.alert = false;
    state.busy = false;
    state.id = null;
    const sheet = document.getElementById("sheet");
    sheet.hidden = true;
    sheet.classList.remove("is-in");
    sheet.innerHTML = "";
    renderLogin();
    announce("Logged out. Choose an ID.");
  }

  function tickDeal() {
    if (state.busy || !state.id || state.deal[state.id]) return;
    state.deal[state.id] = true;
    refreshApp("notes");
    const copy = Array.from(document.querySelectorAll("[data-action='copy-email']")).find(isShown);
    if (copy) copy.focus({ preventScroll: true });
    announce(current().notes.reply);
  }

  async function copyText(text) {
    const previous = document.activeElement;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (err) {
      /* fall through */
    }
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.left = "-999px";
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (err) {
      ok = false;
    }
    area.remove();
    if (previous && previous.focus) previous.focus({ preventScroll: true });
    return ok;
  }

  async function copyEmail(button) {
    const ok = await copyText(PORTFOLIO.email);
    if (button) {
      const original = button.textContent;
      button.textContent = ok ? "Copied" : "Select it";
      if (!ok) {
        const link = button.closest(".reply") && button.closest(".reply").querySelector(".email-link");
        if (link) {
          const range = document.createRange();
          range.selectNodeContents(link);
          const selection = window.getSelection();
          selection.removeAllRanges();
          selection.addRange(range);
        }
      }
      window.setTimeout(function () {
        button.textContent = original;
      }, 1600);
    }
    announce(ok ? "Email copied." : "Couldn’t copy. The address is selected.");
  }

  function shutter() {
    if (state.busy) return;
    state.photo.alert = true;
    refreshApp("photobooth");
    const again = Array.from(document.querySelectorAll("[data-action='photo-again']")).find(isShown);
    if (again) again.focus({ preventScroll: true });
    const message = PORTFOLIO.photoBooth.messages[state.photo.index] || "";
    announce(PORTFOLIO.photoBooth.title + ". " + message);
  }

  function photoAgain() {
    const messages = PORTFOLIO.photoBooth.messages;
    state.photo.index = (state.photo.index + 1) % messages.length;
    document.querySelectorAll(".pb-msg").forEach(function (el) {
      el.textContent = messages[state.photo.index];
    });
    if (!REDUCED) {
      document.querySelectorAll(".pb-dialog").forEach(function (el) {
        el.classList.remove("is-shake");
        void el.offsetWidth;
        el.classList.add("is-shake");
      });
    }
    announce(messages[state.photo.index]);
  }

  function updateProjectSelection(index) {
    state.selected[state.id] = index;
    document.querySelectorAll(".window[data-app='projects']").forEach(function (win) {
      win.querySelectorAll("[data-project]").forEach(function (button) {
        const on = Number(button.dataset.project) === index;
        button.classList.toggle("is-selected", on);
        button.setAttribute("aria-pressed", on ? "true" : "false");
      });
      const preview = win.querySelector(".preview");
      if (preview) preview.innerHTML = previewInner(current().projects[index]);
    });
  }

  /* ---------- Menus ---------- */

  function menuItem(label, action, arg, disabled, kbd, checked) {
    return (
      '<button type="button" role="menuitem" data-menu-action="' +
      esc(action) +
      '" data-arg="' +
      esc(arg || "") +
      '"' +
      (disabled ? " disabled" : "") +
      "><span>" +
      (checked ? "✓ " : "") +
      esc(label) +
      "</span>" +
      (kbd ? '<span class="kbd">' + esc(kbd) + "</span>" : "") +
      "</button>"
    );
  }

  function menuHTML(name) {
    const top = focusedOrTop();
    const sep = '<div class="sep" role="separator"></div>';
    if (name === "file") {
      return [
        menuItem("About me", "open", "about"),
        menuItem("Resume", "open", "resume"),
        menuItem("Projects", "open", "projects"),
        menuItem("Notes", "open", "notes"),
        sep,
        menuItem("Close Window", "close-window", "", !top, "esc"),
        sep,
        menuItem("Log Out", "logout"),
      ].join("");
    }
    if (name === "edit") return menuItem("Copy Email", "copy-email");
    if (name === "view") return menuItem("Switch ID", "switch-id");
    if (name === "help") return menuItem("How this desktop works", "open", "help");
    if (name === "window") {
      const wins = state.windows.filter(function (win) {
        return !win.closed;
      });
      const parts = [menuItem("Minimise", "minimize", "", !top), menuItem("Zoom", "zoom", "", !top), sep];
      if (!wins.length) parts.push(menuItem("No open windows", "noop", "", true));
      wins.forEach(function (win) {
        const label = appMeta(win.app).name + (win.minimized ? " — minimised" : "");
        parts.push(menuItem(label, "focus-win", String(win.uid), false, "", win.uid === state.focus && !win.minimized));
      });
      return parts.join("");
    }
    return "";
  }

  function closeMenu() {
    state.menu = null;
    document.querySelectorAll(".dropdown").forEach(function (drop) {
      drop.hidden = true;
    });
    document.querySelectorAll(".menu-btn").forEach(function (button) {
      button.setAttribute("aria-expanded", "false");
    });
  }

  function openMenu(name, button) {
    closeMenu();
    const drop = document.getElementById("menu-" + name);
    if (!drop || !button) return;
    drop.innerHTML = menuHTML(name);
    drop.hidden = false;
    button.setAttribute("aria-expanded", "true");
    state.menu = name;
    const first = drop.querySelector("[role='menuitem']:not(:disabled)");
    if (first) first.focus({ preventScroll: true });
  }

  function toggleMenu(name, button) {
    if (state.menu === name) closeMenu();
    else openMenu(name, button);
  }

  function runMenu(action, arg) {
    if (action === "open") openApp(arg, null);
    else if (action === "close-window") {
      const win = focusedOrTop();
      if (win) closeWindow(win);
    } else if (action === "logout") logout();
    else if (action === "copy-email") copyEmail(null);
    else if (action === "switch-id") switchId();
    else if (action === "minimize") {
      const win = focusedOrTop();
      if (win) minimizeWindow(win);
    } else if (action === "zoom") {
      const win = focusedOrTop();
      if (win) toggleZoom(win);
    } else if (action === "focus-win") {
      const win = state.windows.find(function (item) {
        return String(item.uid) === String(arg) && !item.closed;
      });
      if (!win) return;
      if (win.minimized) restoreWindow(win);
      else {
        focusWindow(win);
        win.el.focus({ preventScroll: true });
      }
    }
  }

  function menuButtons() {
    if (!state.menu) return [];
    const menu = document.getElementById("menu-" + state.menu);
    if (!menu) return [];
    return Array.from(menu.querySelectorAll("[role='menuitem']:not(:disabled)"));
  }

  function visibleAlert() {
    return Array.from(document.querySelectorAll(".pb-alert")).find(isShown) || null;
  }

  /* ---------- Events ---------- */

  function winFrom(node) {
    const el = node.closest(".window");
    if (!el) return null;
    return (
      state.windows.find(function (win) {
        return win.el === el;
      }) || null
    );
  }

  function onClick(event) {
    if (swallowClick) {
      swallowClick = false;
      return;
    }
    if (state.busy) return;
    if (event.target.closest("#welcome")) return;

    const linkButton = event.target.closest("[data-link]");
    if (linkButton) {
      toggleLinkPreview(linkButton);
      return;
    }
    if (!event.target.closest(".link-preview")) closeLinkPreview();

    const menuAction = event.target.closest("[data-menu-action]");
    if (menuAction) {
      const action = menuAction.dataset.menuAction;
      const arg = menuAction.dataset.arg || "";
      closeMenu();
      runMenu(action, arg);
      return;
    }

    const menuButton = event.target.closest(".menu-btn");
    if (menuButton) {
      toggleMenu(menuButton.dataset.menu, menuButton);
      return;
    }

    const winButton = event.target.closest("[data-win-action]");
    if (winButton) {
      const win = winFrom(winButton);
      const action = winButton.dataset.winAction;
      if (!win) return;
      if (action === "close") closeWindow(win);
      if (action === "min") minimizeWindow(win);
      if (action === "zoom") toggleZoom(win);
      return;
    }

    const project = event.target.closest("[data-project]");
    if (project) {
      const index = Number(project.dataset.project);
      if (project.closest(".sheet")) {
        state.detail = index;
        state.selected[state.id] = index;
        paintSheet("detail");
      } else {
        updateProjectSelection(index);
      }
      return;
    }

    if (event.target.closest("[data-action='tick-deal']")) {
      tickDeal();
      return;
    }
    if (event.target.closest("[data-action='copy-email']")) {
      copyEmail(event.target.closest("[data-action='copy-email']"));
      return;
    }
    if (event.target.closest("[data-action='shutter']")) {
      shutter();
      return;
    }
    if (event.target.closest("[data-action='photo-again']")) {
      photoAgain();
      return;
    }
    if (event.target.closest("[data-action='photo-ok']")) {
      state.photo.alert = false;
      closeApp("photobooth");
      return;
    }
    if (event.target.closest("[data-action='switch-id']")) {
      switchId();
      return;
    }
    if (event.target.closest("[data-action='sheet-back']")) {
      sheetBack();
      return;
    }

    const card = event.target.closest(".id-card");
    if (card && state.phase === "login") {
      choose(card.dataset.id);
      return;
    }

    const opener = event.target.closest("[data-open]");
    if (opener) openApp(opener.dataset.open, opener);
  }

  function onPointerDown(event) {
    if (state.menu && !event.target.closest(".menu")) {
      closeMenu();
      swallowClick = true;
    }
    if (!isMobile() && state.phase === "desktop" && event.target.closest(".os")) {
      if (!event.target.closest(".window, .menubar, .dock-wrap, .desktop-icons")) {
        clearDesktopFocus();
      }
    }
  }

  function onKey(event) {
    if (state.phase === "welcome" && event.key === "Enter") {
      event.preventDefault();
      boot();
      return;
    }

    if (event.key === "Escape" && document.getElementById("link-preview") && document.getElementById("link-preview").classList.contains("is-open")) {
      event.preventDefault();
      closeLinkPreview(true);
      return;
    }

    /* Enter on the chooser logs into the focused card, or the first one. */
    if (state.phase === "login" && (event.key === "Enter" || event.key === " ")) {
      const focused =
        document.activeElement &&
        document.activeElement.closest &&
        document.activeElement.closest(".id-card");
      if (!focused) {
        const visible = Array.from(document.querySelectorAll(".id-card")).find(isShown);
        if (visible) {
          event.preventDefault();
          choose(visible.dataset.id);
        }
      }
      return;
    }

    if (state.photo.alert && event.key === "Tab") {
      const alert = visibleAlert();
      if (alert) {
        const buttons = Array.from(alert.querySelectorAll("button"));
        if (buttons.length) {
          const first = buttons[0];
          const last = buttons[buttons.length - 1];
          event.preventDefault();
          if (!alert.contains(document.activeElement)) {
            (event.shiftKey ? last : first).focus();
            return;
          }
          if (event.shiftKey && document.activeElement === first) last.focus();
          else if (!event.shiftKey && document.activeElement === last) first.focus();
          else {
            const index = buttons.indexOf(document.activeElement);
            const next = buttons[index + (event.shiftKey ? -1 : 1)];
            if (next) next.focus();
          }
          return;
        }
      }
    }

    if (state.menu) {
      const buttons = menuButtons();
      if (event.key === "Escape") {
        event.preventDefault();
        const name = state.menu;
        const button = document.querySelector('.menu-btn[data-menu="' + name + '"]');
        closeMenu();
        if (button) button.focus();
        return;
      }
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        if (!buttons.length) return;
        const dir = event.key === "ArrowDown" ? 1 : -1;
        let index = buttons.indexOf(document.activeElement);
        if (index < 0) index = dir === 1 ? -1 : 0;
        buttons[(index + dir + buttons.length) % buttons.length].focus();
        return;
      }
      if (event.key === "Home" && buttons.length) {
        event.preventDefault();
        buttons[0].focus();
        return;
      }
      if (event.key === "End" && buttons.length) {
        event.preventDefault();
        buttons[buttons.length - 1].focus();
        return;
      }
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        const order = ["file", "edit", "view", "window", "help"];
        const index = order.indexOf(state.menu);
        const dir = event.key === "ArrowRight" ? 1 : -1;
        const nextName = order[(index + dir + order.length) % order.length];
        const button = document.querySelector('.menu-btn[data-menu="' + nextName + '"]');
        openMenu(nextName, button);
        return;
      }
      if (event.key === "Tab") {
        event.preventDefault();
        const name = state.menu;
        closeMenu();
        const button = document.querySelector('.menu-btn[data-menu="' + name + '"]');
        if (button) button.focus();
        return;
      }
    }

    const menuButton =
      document.activeElement && document.activeElement.closest && document.activeElement.closest(".menu-btn");
    if (menuButton && (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ")) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        openMenu(menuButton.dataset.menu, menuButton);
        return;
      }
    }

    if (event.key === "Escape") {
      if (isMobile() && state.sheet) {
        if (state.sheet === "projects" && state.detail != null) sheetBack();
        else closeSheet();
        return;
      }
      if (!isMobile()) {
        const top = topVisibleWindow();
        if (top) closeWindow(top);
      }
    }
  }

  function onModeChange() {
    syncShells();
    if (state.phase !== "desktop") return;
    if (!isMobile() && state.sheet) {
      const app = state.sheet;
      const detail = state.detail;
      closeSheet();
      const win = openApp(app, null);
      if (app === "projects" && detail != null && win) {
        state.selected[state.id] = detail;
        updateProjectSelection(detail);
      }
    } else if (!isMobile()) {
      reflowWindows();
    }
  }

  /* Welcome holds for ~3s, then the laptop (or the phone) fades in. */
  function boot() {
    if (state.phase !== "welcome") return;
    state.phase = "login";
    window.clearTimeout(state.welcomeTimer);
    welcomeEl.classList.add("is-done");
    welcomeEl.setAttribute("aria-hidden", "true");
    document.body.classList.add("is-booted");
    renderLogin();
    window.requestAnimationFrame(function () {
      document.body.classList.add("is-in");
    });
    function hide() {
      welcomeEl.hidden = true;
    }
    welcomeEl.addEventListener("transitionend", function (event) {
      if (event.propertyName === "opacity") hide();
    });
    window.setTimeout(hide, 800);
  }

  function prepWelcome() {
    const title = document.getElementById("welcome-title");
    const wanted = String(PORTFOLIO.welcome || "").trim();
    const have = title.textContent.replace(/\s+/g, " ").trim();
    if (have === wanted) return;
    const words = wanted.split(/\s+/).filter(Boolean);
    title.innerHTML = words
      .map(function (word, index) {
        const hi = /spriha/i.test(word) ? " hi" : "";
        return '<span class="w' + hi + '" style="--i:' + index + '">' + esc(word) + "</span>";
      })
      .join("");
  }

  /* Stars, sparkles, and the odd shooting star over the striped sky. */
  function startSky() {
    const canvas = document.getElementById("sky");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const stars = [];
    const sparks = [];
    const shooters = [];
    let width = 0;
    let height = 0;
    let last = 0;
    let nextShot = 0;
    const pointer = { x: 0.5, y: 0.5 };

    function makeStar() {
      const big = Math.random() < 0.14;
      return {
        x: Math.random(),
        y: Math.random(),
        r: big ? 1.7 + Math.random() * 1.3 : 0.55 + Math.random() * 1.05,
        glow: big,
        alpha: 0.4 + Math.random() * 0.6,
        phase: Math.random() * Math.PI * 2,
        speed: 0.55 + Math.random() * 1.7,
        drift: 0.003 + Math.random() * 0.012,
        color: Math.random() < 0.72 ? "#fffdf4" : Math.random() < 0.65 ? "#f5f07c" : "#ffd0ea",
      };
    }

    function sparkSpot() {
      let x = Math.random();
      let y = Math.random();
      let tries = 0;
      while (tries < 8 && x > 0.3 && x < 0.7 && y > 0.22 && y < 0.78) {
        x = Math.random();
        y = Math.random();
        tries += 1;
      }
      return { x: x, y: y };
    }

    function makeSpark() {
      const kinds = ["star", "star", "plus", "star"];
      const spot = sparkSpot();
      return {
        x: spot.x,
        y: spot.y,
        r: 7 + Math.random() * 12,
        rot: Math.random() * Math.PI,
        spin: (Math.random() < 0.5 ? -1 : 1) * (0.12 + Math.random() * 0.38),
        phase: Math.random() * Math.PI * 2,
        drift: 0.005 + Math.random() * 0.012,
        kind: kinds[Math.floor(Math.random() * kinds.length)],
        color: Math.random() < 0.5 ? "#fffdf4" : Math.random() < 0.55 ? "#f5f07c" : "#ff92cf",
      };
    }

    function seed() {
      stars.length = 0;
      sparks.length = 0;
      const count = Math.max(80, Math.min(190, Math.round((width * height) / 8500)));
      for (let i = 0; i < count; i++) stars.push(makeStar());
      const sparkCount = Math.max(9, Math.min(18, Math.round(width / 100)));
      for (let i = 0; i < sparkCount; i++) sparks.push(makeSpark());
    }

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = width + "px";
      canvas.style.height = height + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
      if (REDUCED) draw(performance.now());
    }

    function drawSpark(spark, alpha, scale) {
      const x = spark.x * width + (pointer.x - 0.5) * 22;
      const y = spark.y * height + (pointer.y - 0.5) * 14;
      const radius = spark.r * scale;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(spark.rot);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = spark.color;
      ctx.strokeStyle = "#17142a";
      ctx.lineWidth = 2.4;
      ctx.lineJoin = "round";
      ctx.beginPath();
      if (spark.kind === "plus") {
        const arm = radius;
        const thick = radius * 0.28;
        ctx.rect(-thick, -arm, thick * 2, arm * 2);
        ctx.rect(-arm, -thick, arm * 2, thick * 2);
      } else {
        for (let i = 0; i < 4; i++) {
          const angle = (i * Math.PI) / 2;
          const notch = angle + Math.PI / 4;
          ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
          ctx.lineTo(Math.cos(notch) * radius * 0.34, Math.sin(notch) * radius * 0.34);
        }
        ctx.closePath();
      }
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    function spawnShooter() {
      const fromLeft = Math.random() < 0.55;
      shooters.push({
        x: fromLeft ? -30 : width * (0.15 + Math.random() * 0.7),
        y: Math.random() * height * 0.5,
        vx: (fromLeft ? 1 : -1) * (8 + Math.random() * 5),
        vy: 2.4 + Math.random() * 2.2,
        life: 1,
        len: 80 + Math.random() * 90,
      });
    }

    function draw(now) {
      const dt = last ? Math.min(2.2, (now - last) / 16.67) : 1;
      last = now;
      ctx.clearRect(0, 0, width, height);

      stars.forEach(function (star) {
        if (!REDUCED) {
          star.y -= star.drift * 0.16 * dt;
          star.x += star.drift * 0.05 * dt;
          if (star.y < -0.03) star.y = 1.03;
          if (star.x > 1.03) star.x = -0.03;
          star.phase += 0.035 * star.speed * dt;
        }
        const twinkle = REDUCED ? 1 : 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(star.phase));
        const x = star.x * width + (pointer.x - 0.5) * star.r * 6;
        const y = star.y * height + (pointer.y - 0.5) * star.r * 4;
        if (star.glow) {
          ctx.globalAlpha = twinkle * star.alpha * 0.28;
          ctx.fillStyle = star.color;
          ctx.beginPath();
          ctx.arc(x, y, star.r * 3.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = twinkle * star.alpha;
        ctx.fillStyle = star.color;
        ctx.beginPath();
        ctx.arc(x, y, star.r, 0, Math.PI * 2);
        ctx.fill();
      });

      sparks.forEach(function (spark) {
        if (!REDUCED) {
          spark.y -= spark.drift * 0.11 * dt;
          spark.x += Math.sin(spark.phase) * 0.00035 * dt;
          spark.rot += spark.spin * 0.012 * dt;
          spark.phase += 0.02 * dt;
          if (spark.y < -0.08) {
            const spot = sparkSpot();
            spark.y = 1.08;
            spark.x = spot.x;
          }
        }
        const alpha = REDUCED ? 0.92 : 0.62 + 0.38 * (0.5 + 0.5 * Math.sin(spark.phase * 1.6));
        const scale = REDUCED ? 1 : 0.88 + 0.16 * Math.sin(spark.phase);
        drawSpark(spark, alpha, scale);
      });

      if (!REDUCED && now > nextShot) {
        spawnShooter();
        nextShot = now + 2400 + Math.random() * 3600;
      }

      for (let i = shooters.length - 1; i >= 0; i--) {
        const shot = shooters[i];
        shot.x += shot.vx * dt;
        shot.y += shot.vy * dt;
        shot.life -= 0.014 * dt;
        const angle = Math.atan2(shot.vy, shot.vx);
        const tailX = shot.x - Math.cos(angle) * shot.len;
        const tailY = shot.y - Math.sin(angle) * shot.len;
        const fade = Math.max(0, shot.life);
        const grad = ctx.createLinearGradient(shot.x, shot.y, tailX, tailY);
        grad.addColorStop(0, "rgba(255,253,244," + fade + ")");
        grad.addColorStop(0.35, "rgba(245,240,124," + fade * 0.7 + ")");
        grad.addColorStop(1, "rgba(255,253,244,0)");
        ctx.globalAlpha = 1;
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(shot.x, shot.y);
        ctx.lineTo(tailX, tailY);
        ctx.stroke();
        ctx.globalAlpha = fade;
        ctx.fillStyle = "#fffdf4";
        ctx.beginPath();
        ctx.arc(shot.x, shot.y, 2.4, 0, Math.PI * 2);
        ctx.fill();
        if (fade <= 0 || shot.y > height + 60 || shot.x < -160 || shot.x > width + 160) {
          shooters.splice(i, 1);
        }
      }

      ctx.globalAlpha = 1;
      if (!REDUCED) window.requestAnimationFrame(draw);
    }

    resize();
    window.addEventListener("resize", resize);
    if (!REDUCED) {
      window.addEventListener(
        "pointermove",
        function (event) {
          if (!width || !height) return;
          pointer.x = event.clientX / width;
          pointer.y = event.clientY / height;
        },
        { passive: true }
      );
      nextShot = performance.now() + 900;
      window.requestAnimationFrame(draw);
    }
  }

  function init() {
    startSky();
    prepWelcome();
    syncShells();
    state.welcomeTimer = window.setTimeout(boot, REDUCED ? 3000 : 3000);
    welcomeEl.addEventListener("click", boot);
    document.addEventListener("click", onClick);
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    if (MOBILE.addEventListener) MOBILE.addEventListener("change", onModeChange);
    else if (MOBILE.addListener) MOBILE.addListener(onModeChange);
    window.addEventListener("resize", function () {
      syncShells();
      if (!isMobile()) reflowWindows();
    });
    if (window.ResizeObserver) {
      const observer = new ResizeObserver(function () {
        if (!isMobile()) reflowWindows();
      });
      observer.observe(screenEl);
    }
  }

  init();
})();
