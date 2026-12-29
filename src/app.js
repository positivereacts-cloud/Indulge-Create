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
