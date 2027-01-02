# Indulge + Create website

The Indulge + Create agency site. Plain HTML, CSS and a little JavaScript, built with Node and hosted on GitHub Pages. Nothing to install.

GitHub Pages serves the `docs/` folder on `main` as is. After any change, run `npm run build` and commit the updated `docs/` folder with it. Merging to `main` publishes it.

`docs/.nojekyll` must stay: it tells GitHub to publish the files without a build step, so the site does not depend on GitHub Actions.

## Where things are

| What | Where |
| --- | --- |
| Page copy (home, agency, events, community, projects, insights) | `src/pages/` |
| Blog posts, one file each, named `date-address.html` | `src/insights/` |
| Forwards from old page addresses | `src/data/redirects.json` |
| Portfolio projects: text, categories, credits, images | `src/data/projects.json` |
| Site address | `src/data/site.json` |
| Order of the projects | `src/data/project-order.json` |
| Studio names and links used in credits | `src/data/studios.json` |
| Photo pile on the homepage (images in `docs/images/meet/`) | `src/data/meet-photos.json` |
| The services in the accordion | `src/data/services.json` |
| Images | `docs/images/` |
| Header, footer, contact block, project page layout | `build.mjs` |
| Styles | `src/styles.css`, pop-ups in `src/dialogs.css` |
| Scroll effects, mobile menu, gallery | `src/app.js` |

To add a project, put its images in `docs/images/projects/` and add an entry to `src/data/projects.json`. Cover images look best at 1081 x 588. For a bare logo, add `"frame": "logo"` so it gets white space around it. Set `studio` to the studio that did the work; it is shown on the card and project page. Add `website` to link the client's live site; it opens in a new tab. Its page, the archive grid and the project count update on the next build. Before adding phone photos, remove their location data, because this repository is public.

## Preview on your computer

Requires Node 20 or newer.

```
npm run dev
```

Then open the address it prints.

## Custom domain

Set it in the repository under Settings > Pages > Custom domain. GitHub adds a `docs/CNAME` file, and the build leaves it alone. Links are relative, so nothing breaks when the domain changes. `url` in `src/data/site.json` only feeds social share previews and should match the current domain.
