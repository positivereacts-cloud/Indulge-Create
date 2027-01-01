// Fade sections in as they scroll into view, drive the progress bar and hero photo drift.
const root = document.documentElement;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

const observer = new IntersectionObserver(
  (entries) =>
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-visible");
      observer.unobserve(entry.target);
    }),
  { threshold: 0.12 },
);
document.querySelectorAll("[data-reveal]").forEach((el) => {
  if (calm) return el.classList.add("is-visible");
  el.classList.add("reveal-ready");
  observer.observe(el);
});

let frame = 0;
function update() {
  const max = root.scrollHeight - innerHeight;
  root.style.setProperty("--scroll-progress", max > 0 ? scrollY / max : 0);
  if (!calm) root.style.setProperty("--hero-shift", `${Math.min(scrollY * 0.12, 90)}px`);
  frame = 0;
}
addEventListener("scroll", () => (frame ||= requestAnimationFrame(update)), { passive: true });
update();

// Mobile menu and gallery pop-ups.
document.querySelectorAll("[data-open]").forEach((button) =>
  button.addEventListener("click", () => document.getElementById(button.dataset.open).showModal()),
);
const gallery = document.getElementById("gallery-dialog");
document.querySelectorAll(".gallery-image").forEach((button) =>
  button.addEventListener("click", () => {
    const thumb = button.querySelector("img");
    const full = gallery.querySelector("img");
    gallery.querySelector("h2").textContent = button.dataset.galleryTitle;
    gallery.querySelector("p").textContent = thumb.alt;
    full.width = thumb.getAttribute("width");
    full.height = thumb.getAttribute("height");
    full.alt = thumb.alt;
    full.src = thumb.src;
    gallery.showModal();
  }),
);
document.querySelectorAll("dialog").forEach((dialog) => {
  dialog.querySelector("[data-close]").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    const box = dialog.getBoundingClientRect();
    const outside =
      event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
    if (event.target === dialog && outside) dialog.close();
  });
});

// Photo pile on the homepage: flick, tap, use the arrows or pick a thumbnail. The top photo flies off and goes to the back.
document.querySelectorAll("[data-pile]").forEach((pile) => {
  const stage = pile.querySelector(".pile-stage");
  const prints = [...pile.querySelectorAll(".pile-print")];
  const thumbs = [...pile.querySelectorAll(".pile-strip button")];
  const strip = pile.querySelector(".pile-strip");
  const total = prints.length;
  const tilts = [-2.5, 4, -6, 3, -4, 6];
  let current = 0;
  let busy = false;

  function layout() {
    prints.forEach((print, i) => {
      const depth = (i - current + total) % total;
      print.style.zIndex = total - depth;
      print.style.setProperty("--tilt", `${depth ? tilts[i % tilts.length] : tilts[i % tilts.length] / 3}deg`);
      print.style.setProperty("--x", `${depth ? (i % 2 ? 1 : -1) * Math.min(depth, 3) * 9 : 0}px`);
      print.style.setProperty("--y", `${depth ? (i % 3) * 7 - 7 : 0}px`);
      print.classList.toggle("is-top", !depth);
      // Only the next few sit under the top photo, so the rest don't download until they're needed.
      print.classList.toggle("is-hidden", depth > 3 && depth < total - 1);
      print.setAttribute("aria-hidden", depth ? "true" : "false");
    });
    thumbs.forEach((thumb, i) => thumb.setAttribute("aria-current", i === current));
    const thumb = thumbs[current];
    strip.scrollTo({
      left: thumb.offsetLeft - (strip.clientWidth - thumb.offsetWidth) / 2,
      behavior: calm ? "auto" : "smooth",
    });
    pile.querySelector("[data-pile-count]").textContent = `${current + 1} / ${total}`;
    pile.querySelector("[data-pile-caption]").textContent = thumb.dataset.caption;
  }

  function show(index, direction = 1) {
    const next = (index + total) % total;
    if (busy || next === current) return;
    const top = prints[current];
    const finish = () => {
      current = next;
      top.classList.remove("is-leaving");
      top.style.removeProperty("--drag");
      layout();
      busy = false;
    };
    if (calm) return finish();
    busy = true;
    prints[next].classList.remove("is-hidden");
    prints[next].style.zIndex = total;
    top.style.zIndex = total + 1;
    top.classList.add("is-leaving");
    top.style.setProperty("--drag", `${direction * (stage.clientWidth * 0.5 + top.offsetWidth * 0.6)}px`);
    setTimeout(finish, 280);
  }

  pile.querySelectorAll("[data-pile-step]").forEach((button) => {
    const step = Number(button.dataset.pileStep);
    button.addEventListener("click", () => show(current + step, -step));
  });
  thumbs.forEach((thumb, i) => thumb.addEventListener("click", () => show(i, i > current ? -1 : 1)));
  pile.addEventListener("keydown", (event) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    show(current + step, -step);
  });

  let start = null;
  stage.addEventListener("pointerdown", (event) => {
    if (busy || event.button || !prints[current].contains(event.target)) return;
    start = event.clientX;
    stage.setPointerCapture(event.pointerId);
    prints[current].classList.add("is-dragging");
  });
  stage.addEventListener("pointermove", (event) => {
    if (start !== null) prints[current].style.setProperty("--drag", `${event.clientX - start}px`);
  });
  const release = (event) => {
    if (start === null) return;
    const moved = event.clientX - start;
    start = null;
    prints[current].classList.remove("is-dragging");
    const tap = event.type === "pointerup" && Math.abs(moved) < 6;
    const flick = event.type === "pointerup" && Math.abs(moved) > 50;
    if (tap || flick) show(current + 1, flick && moved > 0 ? 1 : -1);
    else prints[current].style.removeProperty("--drag");
  };
  stage.addEventListener("pointerup", release);
  stage.addEventListener("pointercancel", release);

  pile.classList.add("is-live");
  layout();
});
