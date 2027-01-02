// Builds the whole site into docs/, which GitHub Pages serves. No dependencies, just Node.
// Images and the favicon live in docs/ already; this writes the pages, styles and script around them.
// Links between pages are relative, so the site works on any domain or in a subfolder.
// The address in src/data/site.json is only used for social share previews.
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const src = (...p) => join(root, "src", ...p);
const dist = join(root, "docs");
const site = JSON.parse(readFileSync(src("data", "site.json"), "utf8"));
const siteUrl = site.url.replace(/\/+$/, "");

const EMAIL = "kevin@indulgecreate.com";
const allProjects = JSON.parse(readFileSync(src("data", "projects.json"), "utf8"));
// project-order.json sets the order everywhere. Projects missing from it go last.
const order = JSON.parse(readFileSync(src("data", "project-order.json"), "utf8"));
for (const slug of order) if (!allProjects.some((p) => p.slug === slug)) throw new Error(`Unknown project "${slug}"`);
const rank = (p) => (order.includes(p.slug) ? order.indexOf(p.slug) : order.length);
const projects = allProjects.sort((a, b) => rank(a) - rank(b));
const services = JSON.parse(readFileSync(src("data", "services.json"), "utf8"));
const meetPhotos = JSON.parse(readFileSync(src("data", "meet-photos.json"), "utf8"));
const studios = JSON.parse(readFileSync(src("data", "studios.json"), "utf8"));
for (const p of projects) if (!studios[p.studio]) throw new Error(`${p.slug}: unknown studio "${p.studio}"`);
const redirects = JSON.parse(readFileSync(src("data", "redirects.json"), "utf8"));
const nav = [
  ["Agency", "/agency", "01"],
  ["Events", "/events", "02"],
  ["Community", "/community", "03"],
  ["Insights", "/insights", "04"],
];

const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Pages and posts start with a "---" block of fields, followed by HTML.
function readPage(...file) {
  const [, meta, body] = readFileSync(src(...file), "utf8").match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  const fields = Object.fromEntries(meta.split(/\r?\n/).map((line) => line.match(/^(\w+): (.*)$/).slice(1)));
  return { ...fields, body };
}

// Newest first. The address keeps the date format the old WordPress site used, so old links still work.
const posts = readdirSync(src("insights"))
  .sort()
  .reverse()
  .map((file) => {
    const post = readPage("insights", file);
    const [, date, slug] = file.match(/^(\d{4}-\d{2}-\d{2})-(.+)\.html$/);
    return {
      ...post,
      path: `/${date.replaceAll("-", "/")}/${slug}`,
      dateText: new Date(date).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" }),
      minutes: Math.max(1, Math.round(post.body.replace(/<[^>]+>/g, " ").split(/\s+/).length / 230)),
    };
  });

const ICONS = {
  "arrow-up-right": '<path d="M7 7h10v10"/><path d="M7 17 17 7"/>',
  "arrow-down": '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
  "arrow-up": '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
  "arrow-right": '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  "arrow-left": '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  menu: '<path d="M4 5h16"/><path d="M4 12h16"/><path d="M4 19h16"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
};
function icon(name, { size = 24, stroke = 2, class: cls = "" } = {}) {
  if (!ICONS[name]) throw new Error(`Unknown icon "${name}"`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-${name}${cls ? ` ${cls}` : ""}" aria-hidden="true">${ICONS[name]}</svg>`;
}
const arrow = (size, opts) => icon("arrow-up-right", { size, ...opts });

const workGrid = (items, { arrows = true } = {}) =>
  `<div class="work-grid project-cards${items.length > 3 ? " even" : ""}">${items
    .map(
      (p, i) =>
        `<a href="/project/${p.slug}" class="work-card" data-reveal aria-label="View ${esc(p.title)}">` +
        `<div class="work-image${p.frame ? " logo" : ""}"><img src="${p.image}" alt="${esc(p.alt)}" width="${p.width}" height="${p.height}" loading="lazy">` +
        `<span class="work-number">${String(i + 1).padStart(2, "0")}</span>${arrows ? `<span class="work-open">${arrow(24)}</span>` : ""}</div>` +
        `<div class="work-caption"><span class="section-kicker">${esc(p.category || p.industry)}</span><span class="section-kicker work-by">BY ${esc(p.studio)}${p.year ? ` / ${esc(p.year)}` : ""}</span><h3>${esc(p.title)}</h3><p>${esc(p.description)}</p></div></a>`,
    )
    .join("")}</div>`;

const insightsGrid = (items) =>
  `<div class="work-grid insights-grid">${items
    .map(
      (p) =>
        `<a href="${p.path}" class="work-card" data-reveal><div class="work-image"><img src="${p.thumb || p.image}" alt="" loading="lazy"><span class="work-open">${arrow(24)}</span></div>` +
        `<div class="work-caption"><span class="section-kicker">${p.dateText}</span><h3>${esc(p.title)}</h3><p>${esc(p.description)}</p></div></a>`,
    )
    .join("")}</div>`;

// The pile of event photos on the homepage. app.js makes it flick through; without scripts the first photo shows.
const photoPile = () =>
  `<div class="pile" role="group" aria-label="Photos from Race Cars &amp; Coffee" data-pile>
<div class="pile-stage">${meetPhotos
    .map(
      (p) =>
        `<figure class="pile-print" style="--w: ${p.width}; --h: ${p.height}"><img src="/images/meet/${p.name}.jpg" alt="${esc(p.alt)}" width="${p.width}" height="${p.height}" loading="lazy" draggable="false"></figure>`,
    )
    .join("")}</div>
<div class="pile-bar"><p class="pile-caption" aria-live="polite"><span data-pile-count>1 / ${meetPhotos.length}</span> <span data-pile-caption>${esc(meetPhotos[0].caption)}</span></p>
<div class="pile-buttons"><button type="button" data-pile-step="-1" aria-label="Previous photo">${icon("arrow-left", { size: 20 })}</button><button type="button" data-pile-step="1" aria-label="Next photo">${icon("arrow-right", { size: 20 })}</button></div></div>
<div class="pile-strip">${meetPhotos
    .map(
      (p) =>
        `<button type="button" aria-label="Show photo: ${esc(p.caption)}" data-caption="${esc(p.caption)}"><img src="/images/meet/${p.name}-thumb.jpg" alt="" width="${p.thumbWidth}" height="${p.thumbHeight}" loading="lazy"></button>`,
    )
    .join("")}</div></div>`;
const servicesList = (openFirst) =>
  `<div class="services-list">${services
    .map(
      (s, i) =>
        `<details class="service-row"${openFirst && i === 0 ? " open" : ""}><summary><span class="service-index">0${i + 1}</span>` +
        `<h3>${esc(s.title)}</h3><span class="service-tags">${esc(s.tags)}</span>${icon("plus", { size: openFirst ? 24 : 23, class: "service-plus" })}</summary>` +
        `<div class="service-detail"><p>${esc(s.detail)}</p></div></details>`,
    )
    .join("")}</div>`;

const contact = `<section class="contact-block" id="contact">
<div class="section-kicker"><span class="status-dot"></span> GOOD THINGS START WITH A CONVERSATION</div>
<div class="contact-heading"><h2>LET’S MAKE<br>SOMETHING <span>MATTER.</span></h2><a class="contact-arrow" href="mailto:${EMAIL}" aria-label="Email Indulge + Create to start a project">${arrow(24, { stroke: 1.3 })}</a></div>
<div class="contact-bottom"><p>Have a brand, an idea, or a cultural crossover in mind?<br>We’d love to hear it.</p><a href="mailto:${EMAIL}">${EMAIL}${arrow(18)}</a></div>
</section>`;

const closeButton = `<button type="button" data-close class="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background cursor-pointer transition-opacity hover:opacity-100 focus:outline-hidden focus:ring-2 focus:ring-ring focus:ring-offset-2">${icon("x", { class: "h-4 w-4" })}<span class="sr-only">Close</span></button>`;

const header = (path) => `<header class="site-header">
<a class="brand" aria-label="Indulge + Create home" href="/"><span class="brand-mark">I<span>+</span>C</span><span class="brand-name">INDULGE<br>CREATE</span></a>
<nav class="desktop-nav" aria-label="Main navigation">${nav
  .map(
    ([name, href]) =>
      `<a class="nav-link${href === path ? " current" : ""}"${href === path ? ' aria-current="page"' : ""} href="${href}"><span class="nav-dot"></span>${name}</a>`,
  )
  .join("")}</nav>
<a class="header-contact" href="mailto:${EMAIL}">Let’s create ${arrow(17)}</a>
<button class="mobile-menu" type="button" aria-label="Open navigation" aria-haspopup="dialog" data-open="mobile-panel">${icon("menu", { size: 26 })}</button>
</header>
<dialog id="mobile-panel" class="mobile-panel bg-background shadow-lg" aria-labelledby="menu-title">${closeButton}
<h2 id="menu-title" class="menu-title"><img src="/images/indulge-create-logo.png" alt="Indulge + Create" width="751" height="59"></h2>
<nav aria-label="Mobile navigation"><a href="/">Home</a><a href="/projects">Projects ${arrow(24)}</a>${nav
  .map(([name, href, n]) => `<a href="${href}"><span>${n}</span>${name}${arrow(24)}</a>`)
  .join("")}</nav>
<a href="mailto:${EMAIL}" class="text-link">Let’s create together ${arrow(20)}</a></dialog>`;

const footer = `<footer class="site-footer"><a class="footer-brand" href="/">INDULGE <span>+</span> CREATE</a><p>Indulge in life. Create from the experience.</p>
<div><a href="/insights">INSIGHTS ${arrow(14)}</a><a href="/projects">ALL PROJECTS ${arrow(14)}</a><span>© 2026 I+C</span><a href="#top" aria-label="Back to top">BACK TO TOP ${icon("arrow-up", { size: 14 })}</a></div></footer>`;

function projectPage(p) {
  const at = projects.indexOf(p);
  const more = [1, 2, 3].map((n) => projects[(at + n) % projects.length]);
  const gallery = p.gallery
    .map(
      (g, i) =>
        `<button type="button" class="gallery-image${g.frame ? ` ${g.frame}` : ""}" aria-haspopup="dialog" aria-label="Enlarge ${esc(p.title)} image ${i + 1}" data-gallery-title="${esc(p.title)}: image ${i + 1}">` +
        `<img src="${g.image}" alt="${esc(g.alt)}" width="${g.width}" height="${g.height}" loading="lazy" style="max-width:${Math.round(g.width * (g.frame === "logo" ? 1.2 : 1.8))}px"></button>`,
    )
    .join("");
  const studio = studios[p.studio];
  const facts = [
    ["Studio", studio.url ? `<a href="${studio.url}" target="_blank" rel="noopener">${esc(p.studio)}<span class="sr-only"> (opens in a new tab)</span></a>` : esc(p.studio)],
    ["Client", esc(p.client)],
    ["Year", esc(p.year)],
    [
      "Website",
      p.website &&
        `<a class="website-link" href="${esc(p.website)}" target="_blank" rel="noopener">${esc(new URL(p.website).hostname.replace(/^www\./, ""))} ${arrow(14)}<span class="sr-only"> (opens in a new tab)</span></a>`,
    ],
    ["Industry", esc(p.industry)],
    ["Services", esc(p.category)],
  ]
    .filter(([, value]) => value)
    .map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`)
    .join("");
  const note = studio.own
    ? ""
    : `<p class="studio-note">This is a ${esc(p.studio)} project, from the studio of Indulge + Create co-founder ${esc(studio.founder)}. It was not an Indulge + Create project. We share it as an example of the work we can do.</p>`;
  const mail = `mailto:${EMAIL}?subject=${encodeURIComponent(`Let’s create: ${p.title}`)}`;
  return `<main id="top"><section class="page-hero project-hero"><a href="/projects" class="text-link">${icon("arrow-left", { size: 16 })} All projects</a>
<h1>${esc(p.title)}</h1><div class="project-meta"><span class="work-studio${studio.own ? " own" : ""}">PROJECT BY ${esc(p.studio)}</span><span class="section-kicker">${[p.year, p.category].filter(Boolean).map(esc).join(" / ")}</span></div></section>
<div class="project-cover${p.frame ? " logo" : ""}"><img src="${p.image}" alt="${esc(p.alt)}" width="${p.width}" height="${p.height}" fetchpriority="high"></div>
<section class="section-pad project-about"><div><span class="section-kicker">THE PROJECT</span><h2>ABOUT.</h2></div>
<div class="project-story">${note}<dl class="project-facts">${facts}</dl>${p.paragraphs.map((t) => `<p>${esc(t)}</p>`).join("")}<a class="text-link" href="${esc(mail)}">Start a conversation ${arrow(18)}</a></div></section>
${
  p.gallery.length
    ? `<section class="section-pad project-gallery-section"><div class="section-label"><span class="section-kicker">THE WORK / A CLOSER LOOK</span><span class="section-kicker">${p.gallery.length} ${p.gallery.length === 1 ? "IMAGE" : "IMAGES"}</span></div><div class="project-gallery${p.gallery.length === 1 ? " single" : ""}">${gallery}</div></section>
<dialog id="gallery-dialog" class="gallery-dialog gap-4 border bg-background shadow-lg sm:rounded-lg" aria-labelledby="gallery-title"><h2 id="gallery-title" class="text-lg font-semibold leading-none tracking-tight"></h2><p class="text-sm text-muted-foreground"></p><img alt="">${closeButton}</dialog>`
    : ""
}
<section class="section-pad"><div class="section-label"><span class="section-kicker">MORE PROJECTS</span><a href="/projects" class="text-link">Explore all ${projects.length} projects ${arrow(18)}</a></div>${workGrid(more, { arrows: false })}</section>
${contact}</main>`;
}

function postPage(p) {
  const more = posts.filter((o) => o !== p).slice(0, 3);
  return `<main id="top"><article><section class="page-hero project-hero"><a href="/insights" class="text-link">${icon("arrow-left", { size: 16 })} All insights</a>
<h1>${esc(p.title)}</h1><div class="project-meta"><span class="section-kicker">${esc(p.author)} / ${p.dateText}</span><span class="section-kicker">${p.minutes} MIN READ</span></div></section>
<div class="post-cover"><img src="${p.image}" alt="${esc(p.alt)}" fetchpriority="high"></div>
<section class="section-pad"><div class="post-body">${p.body}</div></section></article>
<section class="section-pad"><div class="section-label"><span class="section-kicker">MORE INSIGHTS</span><a href="/insights" class="text-link">All insights ${arrow(18)}</a></div>${insightsGrid(more)}</section>
${contact}</main>`;
}

const notFound = `<div class="flex min-h-screen items-center justify-center bg-background px-4"><div class="max-w-md text-center">
<h1 class="text-7xl font-bold text-foreground">404</h1><h2 class="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
<p class="mt-2 text-sm text-muted-foreground">The page you're looking for doesn't exist or has been moved.</p>
<div class="mt-6"><a href="/" class="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90">Go home</a></div></div></div>`;

// GitHub shows 404.html at whatever address was mistyped, so it has to work out where the site root is.
const NOT_FOUND_BASE = `<script>document.write('<base href="' + (location.hostname.endsWith(".github.io") ? "/" + location.pathname.split("/")[1] + "/" : "/") + '">')</script>`;

function layout({ path, title, description, body, image = "/images/social-share.png" }) {
  const t = esc(title);
  const d = esc(description);
  const share = `<meta property="og:url" content="${siteUrl}${path === "/" ? "/" : `${path}/`}">
<meta property="og:image" content="${siteUrl}${image}">
<meta name="twitter:image" content="${siteUrl}${image}">`;
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
${path === "/404" ? NOT_FOUND_BASE : ""}
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${t}</title>
<meta name="author" content="Indulge + Create">
<meta name="description" content="${d}">
<meta property="og:title" content="${t}">
<meta property="og:description" content="${d}">
<meta property="og:type" content="website">
<meta name="twitter:card" content="summary_large_image">
${share}
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700;800&amp;family=IBM+Plex+Mono:wght@400;500&amp;family=Space+Grotesk:wght@400;500;600;700&amp;display=swap">
<link rel="stylesheet" href="/styles.css">
<link rel="stylesheet" href="/dialogs.css">
<script src="/app.js" defer></script>
</head>
<body>
${header(path)}
${body}
<div class="scroll-progress" aria-hidden="true"></div>
${footer}
</body>
</html>
`;
  return relativeLinks(html, path);
}

// Links and images are written from the site root ("/agency"). Turn them into relative ones.
function relativeLinks(html, path) {
  const up = path === "/404" ? "" : "../".repeat(path.split("/").filter(Boolean).length);
  return html.replace(/(\s(?:href|src)=")\/(?!\/)([^"#?]*)/g, (_, attr, to) => {
    const isPage = to && !/\.\w+$/.test(to);
    return attr + (up + to + (isPage ? "/" : "") || "./");
  });
}

function fill(template) {
  return template.replace(/\{\{([\w-]+)([^}]*)\}\}/g, (_, name, rest) => {
    const args = rest.trim().split(/\s+/).filter(Boolean);
    if (name === "icon") return icon(args[0], Object.fromEntries(args.slice(1).map((a) => a.split("="))));
    if (name === "contact") return contact;
    if (name === "insights") return insightsGrid(posts);
    if (name === "photo-pile") return photoPile();
    if (name === "services") return servicesList(args[0] === "open-first");
    if (name === "project-count") return String(projects.length);
    if (name === "work") {
      for (const slug of args) if (!projects.some((p) => p.slug === slug)) throw new Error(`No project "${slug}"`);
      return workGrid(args.length ? args.map((slug) => projects.find((p) => p.slug === slug)) : projects);
    }
    throw new Error(`Unknown placeholder "${name}"`);
  });
}

// Each page is a folder with an index.html, so /agency and /agency/ both work.
function write(page) {
  const file = page.path === "/404" ? "404.html" : join(page.path, "index.html");
  mkdirSync(dirname(join(dist, file)), { recursive: true });
  writeFileSync(join(dist, file), layout(page));
}

// Clear old pages so removed ones don't linger. Leaves images, favicon, .nojekyll and CNAME alone.
for (const f of readdirSync(dist, { recursive: true })) if (f.endsWith(".html")) rmSync(join(dist, f));
for (const f of ["styles.css", "dialogs.css", "app.js"]) cpSync(src(f), join(dist, f));

for (const file of readdirSync(src("pages"))) {
  const page = readPage("pages", file);
  const name = file.replace(/\.html$/, "");
  write({ ...page, path: name === "home" ? "/" : `/${name}`, body: fill(page.body) });
}
for (const p of posts) write({ ...p, title: `${p.title} | Indulge + Create`, body: postPage(p) });
for (const p of projects) {
  write({
    path: `/project/${p.slug}`,
    title: `${p.title} | Indulge + Create`,
    description: p.description,
    body: projectPage(p),
  });
}
write({
  path: "/404",
  title: "Indulge + Create | Culture in motion",
  description: "Media, cultural experiences, and communities that turn brand stories into real connections.",
  body: notFound,
});
// Old WordPress addresses that moved.
for (const [from, to] of Object.entries(redirects)) {
  const file = join(dist, from, "index.html");
  mkdirSync(dirname(file), { recursive: true });
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Moved | Indulge + Create</title><link rel="canonical" href="${siteUrl}${to.replace(/#.*/, "").replace(/\/?$/, "/")}"></head>
<body><a href="${to}">This page has moved</a></body></html>`;
  const relative = relativeLinks(html, from);
  const target = relative.match(/<a href="([^"]*)"/)[1];
  writeFileSync(file, relative.replace("<title>", `<meta http-equiv="refresh" content="0; url=${target}"><title>`));
}
console.log(`Built ${projects.length + posts.length + readdirSync(src("pages")).length + 1} pages into docs/`);
