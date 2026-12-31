(function () {
  const root = document.documentElement;
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
  };

  // ---- Theme toggle ----
  const themeBtn = document.querySelector(".theme-toggle");
  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      const current = root.getAttribute("data-theme") ||
        (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
      const next = current === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      themeBtn.setAttribute("aria-label", next === "dark" ? "Switch to light mode" : "Switch to dark mode");
      store.set("theme", next);
    });
  }

  // ---- Mobile nav ----
  const menuBtn = document.querySelector(".menu-toggle");
  const links = document.querySelector(".nav-links");
  if (menuBtn && links) {
    menuBtn.addEventListener("click", () => {
      const open = links.classList.toggle("open");
      menuBtn.setAttribute("aria-expanded", String(open));
    });
    links.addEventListener("click", (e) => {
      if (e.target.closest("a")) { links.classList.remove("open"); menuBtn.setAttribute("aria-expanded", "false"); }
    });
  }

  // ---- Header rule on scroll ----
  const header = document.querySelector(".site-header");
  const onScroll = () => header && header.classList.toggle("scrolled", window.scrollY > 8);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // ---- Highlighter swipes + reveals ----
  const watch = document.querySelectorAll(".hl, .reveal");
  if ("IntersectionObserver" in window && !reduceMotion) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const el = en.target, isHl = el.classList.contains("hl");
        setTimeout(() => el.classList.add(isHl ? "lit" : "in"), isHl ? 350 : 0);
        io.unobserve(el);
      });
    }, { rootMargin: "0px 0px -12% 0px" });
    watch.forEach((el) => io.observe(el));
  } else {
    watch.forEach((el) => el.classList.add(el.classList.contains("hl") ? "lit" : "in"));
  }

  // ---- Freeform canvas: drag stickies and polaroids (mouse/trackpad only) ----
  const canvas = document.querySelector(".canvas");
  if (canvas && matchMedia("(pointer: fine)").matches) {
    let z = 5;
    canvas.querySelectorAll(".movable").forEach((el) => {
      let down = false, moved = false, sx = 0, sy = 0, ox = 0, oy = 0, bounds = null;
      el.addEventListener("dragstart", (e) => e.preventDefault());
      el.addEventListener("pointerdown", (e) => {
        if (e.button !== 0) return;
        down = true; moved = false; sx = e.clientX; sy = e.clientY;
        ox = parseFloat(el.style.getPropertyValue("--dx")) || 0;
        oy = parseFloat(el.style.getPropertyValue("--dy")) || 0;
        const c = canvas.getBoundingClientRect(), r = el.getBoundingClientRect();
        // keep at least 60px of the item inside the canvas
        bounds = { minX: c.left - r.right + 60, maxX: c.right - r.left - 60, minY: c.top - r.bottom + 60, maxY: c.bottom - r.top - 60 };
      });
      el.addEventListener("pointermove", (e) => {
        if (!down) return;
        let dx = e.clientX - sx, dy = e.clientY - sy;
        if (!moved) {
          if (Math.hypot(dx, dy) < 5) return;
          moved = true; el.setPointerCapture(e.pointerId); el.classList.add("dragging"); el.style.zIndex = ++z;
        }
        dx = Math.min(bounds.maxX, Math.max(bounds.minX, dx));
        dy = Math.min(bounds.maxY, Math.max(bounds.minY, dy));
        el.style.setProperty("--dx", ox + dx + "px");
        el.style.setProperty("--dy", oy + dy + "px");
      });
      const end = () => { down = false; el.classList.remove("dragging"); };
      el.addEventListener("pointerup", end);
      el.addEventListener("pointercancel", end);
      // a drag shouldn't count as a click on the sticky's link
      el.addEventListener("click", (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    });
    const tidy = canvas.querySelector("[data-tidy]");
    if (tidy) tidy.addEventListener("click", () => {
      canvas.classList.add("tidying");
      canvas.querySelectorAll(".movable").forEach((el) => { el.style.removeProperty("--dx"); el.style.removeProperty("--dy"); });
      setTimeout(() => canvas.classList.remove("tidying"), 750);
    });
  }

  // ---- Footer year ----
  document.querySelectorAll("[data-year]").forEach((y) => (y.textContent = new Date().getFullYear()));
})();

// ---- Evidence tabs (arrow keys move between tabs) ----
(function () {
  const tabs = [...document.querySelectorAll('[role="tab"]')];
  if (!tabs.length) return;
  const select = (t) => {
    tabs.forEach((x) => {
      const on = x === t;
      x.setAttribute("aria-selected", String(on));
      x.tabIndex = on ? 0 : -1;
      document.getElementById(x.getAttribute("aria-controls")).hidden = !on;
    });
  };
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => select(t));
    t.addEventListener("keydown", (e) => {
      const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!d) return;
      const n = tabs[(i + d + tabs.length) % tabs.length];
      select(n); n.focus(); e.preventDefault();
    });
  });
})();

// ---- Contact form: until a Formspree id is set, fall back to the visitor's email app ----
(function () {
  const form = document.querySelector("form[data-mailto]");
  if (!form || !form.action.includes("your-form-id")) return;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const d = new FormData(form);
    const body = `${d.get("message")}\n\n— ${d.get("name")} (${d.get("email")})`;
    location.href = `mailto:${form.dataset.mailto}?subject=${encodeURIComponent("Hello from your portfolio")}&body=${encodeURIComponent(body)}`;
  });
})();

// ---- Detective board: drag a pin (its ropes follow), or drag a collage (its label and pin come along) ----
(function () {
  const board = document.querySelector(".board");
  if (!board) return;
  const pins = [...board.querySelectorAll(".b-pin")];
  const ropes = [...board.querySelectorAll(".b-rope")];
  const nodes = [...board.querySelectorAll(".b-node")];
  const tags = [...board.querySelectorAll(".b-tag")];
  const xy = (el) => ({ x: parseFloat(el.style.left), y: parseFloat(el.style.top) });
  const pos = pins.map((p) => ({ x: parseFloat(p.dataset.x), y: parseFloat(p.dataset.y) }));
  const nodePos = nodes.map(xy), tagPos = tags.map(xy);
  const home = { pins: pos.map((p) => ({ ...p })), nodes: nodePos.map((p) => ({ ...p })), tags: tagPos.map((p) => ({ ...p })) };
  const set = (el, p) => { el.style.left = p.x + "%"; el.style.top = p.y + "%"; };
  const drawRope = (r) => {
    const a = pos[+r.dataset.a], b = pos[+r.dataset.b];
    const dx = b.x - a.x, dy = b.y - a.y;            // board is square, so % is the same unit on both axes
    r.style.left = a.x + "%"; r.style.top = a.y + "%";
    r.style.width = Math.hypot(dx, dy) + "%";
    r.style.transform = `rotate(${Math.atan2(dy, dx) * 180 / Math.PI}deg)`;
  };
  const redraw = (i) => ropes.forEach((r) => { if (+r.dataset.a === i || +r.dataset.b === i) drawRope(r); });
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const pct = (e) => { const r = board.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * 100, y: (e.clientY - r.top) / r.width * 100 }; };
  let z = 10;

  function draggable(el, onStart, onMove, touchOk) {
    let start = null;
    el.addEventListener("dragstart", (e) => e.preventDefault());
    el.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || (!touchOk && e.pointerType === "touch")) return;
      start = pct(e); onStart(); el.setPointerCapture(e.pointerId); el.classList.add("dragging"); e.preventDefault(); e.stopPropagation();
    });
    el.addEventListener("pointermove", (e) => { if (!start) return; const p = pct(e); onMove(p.x - start.x, p.y - start.y); });
    const end = () => { start = null; el.classList.remove("dragging"); };
    el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end);
  }

  // touch: a sideways swipe, or a short press and hold, picks the picture up; a quick swipe up or down still scrolls the page
  function touchDraggable(el, onStart, onMove) {
    let start = null, active = false, given = false, hold = 0;
    const pick = () => { if (active || given || !start) return; active = true; onStart(); el.classList.add("dragging"); };
    const stop = () => { clearTimeout(hold); start = null; active = given = false; el.classList.remove("dragging"); };
    el.addEventListener("contextmenu", (e) => { if (start) e.preventDefault(); });
    el.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 1) { stop(); return; }
      const t = e.touches[0]; start = { ...pct(t), cx: t.clientX, cy: t.clientY };
      hold = setTimeout(pick, 160);
    }, { passive: true });
    el.addEventListener("touchmove", (e) => {
      if (!start || given) return;
      const t = e.touches[0], mx = Math.abs(t.clientX - start.cx), my = Math.abs(t.clientY - start.cy);
      if (!active) {
        if (Math.max(mx, my) < 6) return;
        if (mx >= my) pick(); else { given = true; clearTimeout(hold); return; }
      }
      if (e.cancelable) e.preventDefault();
      const p = pct(t); onMove(p.x - start.x, p.y - start.y);
    }, { passive: false });
    el.addEventListener("touchend", stop); el.addEventListener("touchcancel", stop);
  }

  // pins: move on their own (mouse and touch)
  pins.forEach((pin, i) => {
    let from;
    draggable(pin, () => { from = { ...pos[i] }; }, (dx, dy) => {
      pos[i] = { x: clamp(from.x + dx, 2, 98), y: clamp(from.y + dy, 4, 98) }; set(pin, pos[i]); redraw(i);
    }, true);
  });

  // collages + polaroid: the whole group moves together (mouse, pen or touch)
  nodes.forEach((node) => {
    const i = +node.dataset.i, n = nodes.indexOf(node), t = tags.findIndex((g) => +g.dataset.i === i);
    let from;
    const lift = () => {
      from = { node: { ...nodePos[n] }, tag: t >= 0 ? { ...tagPos[t] } : null, pin: { ...pos[i] } };
      z += 1; node.style.zIndex = z; if (t >= 0) tags[t].style.zIndex = z;
    };
    const move = (dx, dy) => {
      dx = clamp(dx, -from.node.x - 12, 88 - from.node.x); const low = 100 - node.offsetHeight / board.offsetWidth * 100;   // keep pictures off the line below the board
      dy = clamp(dy, -from.node.y - 8, Math.max(home.nodes[n].y, low) - from.node.y);
      nodePos[n] = { x: from.node.x + dx, y: from.node.y + dy }; set(node, nodePos[n]);
      if (t >= 0) { tagPos[t] = { x: from.tag.x + dx, y: from.tag.y + dy }; set(tags[t], tagPos[t]); }
      pos[i] = { x: from.pin.x + dx, y: from.pin.y + dy }; set(pins[i], pos[i]); redraw(i);
    };
    draggable(node, lift, move, false);
    touchDraggable(node, lift, move);
  });

  const reset = board.querySelector("[data-board-reset]");
  if (reset) reset.addEventListener("click", () => {
    board.classList.add("tidying");
    home.pins.forEach((h, i) => { pos[i] = { ...h }; set(pins[i], h); });
    home.nodes.forEach((h, n) => { nodePos[n] = { ...h }; set(nodes[n], h); nodes[n].style.zIndex = ""; });
    home.tags.forEach((h, t) => { tagPos[t] = { ...h }; set(tags[t], h); tags[t].style.zIndex = ""; });
    ropes.forEach(drawRope);
    setTimeout(() => board.classList.remove("tidying"), 550);
  });
})();

// ---- Portfolio access: password page, 7-day memory, locked/unlocked states ----
// Mirrors tools/build.py: PBKDF2-SHA256 -> 64 bytes (32 enc, 32 mac); keystream = HMAC(enc, nonce||counter);
// tag = HMAC(mac, salt||nonce||ct). Only the derived key is remembered (never the password), for 7 days.
(() => {
  const P = window.CS_PROTECTED;
  const KEY = "portfolio_access", MAX_AGE = 7 * 24 * 60 * 60 * 1000;
  const b64 = (s) => Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0));
  const tob64 = (u) => btoa(String.fromCharCode(...u));
  const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
  const ok = !!(P && window.crypto && crypto.subtle);

  async function derive(password) {
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
    return new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", salt: b64(P.s), iterations: P.i, hash: "SHA-256" }, base, 512));
  }
  async function decrypt(bits) {
    const nonce = b64(P.n), ct = b64(P.c);
    const hk = (raw, use) => crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, [use]);
    if (!(await crypto.subtle.verify("HMAC", await hk(bits.slice(32), "verify"), b64(P.t), cat(b64(P.s), nonce, ct)))) return null;
    const ek = await hk(bits.slice(0, 32), "sign"), out = new Uint8Array(ct.length);
    for (let i = 0; i * 32 < ct.length; i++) {
      const ks = new Uint8Array(await crypto.subtle.sign("HMAC", ek, cat(nonce, new Uint8Array([i >>> 24, (i >>> 16) & 255, (i >>> 8) & 255, i & 255]))));
      for (let j = 0; j < 32 && i * 32 + j < ct.length; j++) out[i * 32 + j] = ct[i * 32 + j] ^ ks[j];
    }
    return JSON.parse(new TextDecoder().decode(out));
  }
  const readKey = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || "null"); if (!v || v.exp < Date.now()) { localStorage.removeItem(KEY); return null; } return b64(v.k); } catch (e) { return null; } };
  const saveKey = (bits) => { try { localStorage.setItem(KEY, JSON.stringify({ k: tob64(bits), exp: Date.now() + MAX_AGE })); } catch (e) {} };
  const lock = () => { try { localStorage.removeItem(KEY); } catch (e) {} };
  async function load() { if (!ok) return null; const k = readKey(); if (!k) return null; const c = await decrypt(k).catch(() => null); if (!c) lock(); return c; }
  const safeNext = (n) => (typeof n === "string" && /^[a-z0-9][a-z0-9\-\/.]*(#[a-z0-9\-]+)?$/i.test(n) && !n.includes("..")) ? n : "index.html#work";

  // Unlock page
  const form = document.querySelector("[data-unlock-form]");
  if (form) {
    const hint = form.querySelector("[data-pw-hint]"), input = form.password, label = form.querySelector("[data-submit-label]"), btn = form.querySelector("button[type=submit]");
    const next = safeNext(new URLSearchParams(location.search).get("next"));
    const toggle = form.querySelector("[data-pw-toggle]");
    toggle.addEventListener("click", () => { const show = input.type === "password"; input.type = show ? "text" : "password"; toggle.setAttribute("aria-label", show ? "Hide password" : "Show password"); toggle.classList.toggle("on", show); input.focus(); });
    const setHint = (text, err) => { hint.textContent = text; hint.classList.toggle("error", !!err); hint.setAttribute("role", err ? "alert" : ""); input.setAttribute("aria-invalid", err ? "true" : "false"); };
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const pw = input.value;
      if (!pw || pw.length > 200) return setHint("Please enter the password you were given.", true);
      if (!ok) return setHint("This browser can't unlock the case studies. Please request access instead.", true);
      btn.disabled = true; label.textContent = "Checking…";
      const bits = await derive(pw); const content = await decrypt(bits).catch(() => null);
      btn.disabled = false; label.textContent = "Unlock case studies";
      if (!content) { setHint("That password didn’t match. Check your invitation email and try again.", true); form.classList.add("shake"); setTimeout(() => form.classList.remove("shake"), 450); return; }
      saveKey(bits); location.href = next;
    });
    load().then((c) => { if (c) { setHint("You're already unlocked in this browser.", false); } });
  }

  // Every page: header pill, card badges, NDA note, case study reveal
  load().then((content) => {
    const unlocked = !!content;
    document.documentElement.classList.toggle("is-unlocked", unlocked);
    const pill = document.querySelector("[data-access-pill]");
    if (pill && unlocked) {
      pill.classList.add("open");
      pill.querySelector("[data-access-label]").textContent = "Lock portfolio";
      pill.addEventListener("click", (ev) => { ev.preventDefault(); lock(); location.reload(); });
    }
    document.querySelectorAll("[data-protected-badge] span").forEach((s) => { s.textContent = unlocked ? "Unlocked ↗" : "Protected"; });
    const note = document.querySelector("[data-nda-note]");
    if (note && unlocked) note.textContent = "Thanks for visiting. All six case studies are unlocked for this browser.";
    const target = document.querySelector("[data-unlocked]");
    if (target && content && content[target.dataset.slug]) {
      target.innerHTML = content[target.dataset.slug]; target.hidden = false;
      const locked = document.querySelector("[data-locked]"); if (locked) locked.hidden = true;
      if (location.hash === "#full") setTimeout(() => target.scrollIntoView({ block: "start" }), 50);
    }
  });
})();
