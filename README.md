# Yu's Academic Homepage

This repository hosts the personal academic homepage of **Kevin Yu**, an undergraduate student in astronomy at the **University of Science and Technology of China (USTC)**.

🌐 View the live site at: [https://phiyu.github.io](https://phiyu.github.io)

---

## ✨ Features

- Minimal, responsive design built on the [Minimal Mistakes](https://github.com/mmistakes/minimal-mistakes) Jekyll theme
- Academic profile with sections for:
  - Research Experience
  - Honors & Publications
  - Teaching Resources (TA Archive)
  - CV download
- Custom navigation bar
- Ready for custom domain deployment

---

## 📁 Directory Structure

- `_posts/` – Blog articles
- `_pages/` – Custom pages (CV, Research, Teaching, etc.)
- `assets/` – Images, CSS, and JS files
- `_data/navigation.yml` – Menu structure
- `CNAME` – Custom domain support

## Map of Interests

The homepage includes an SVG interest map with selectable, draggable nodes. Edit
`_data/interests.yml` to update themes, concepts, descriptions, and resource links.
Each concept's `group` must match a theme's `id`; all IDs must be unique. Optional
cross-links use pairs of node IDs under `connections`, for example
`- [png, cosmic-shear]`. Connections between different themes are dashed;
connections within a theme, including theme memberships, are solid.

The component lives in `_includes/interest-map.html`, with styles and behavior in
`assets/css/interest-map.css` and `assets/js/interest-map.js`. A page using the
include must set `interest_map: true` in its front matter. Narrow layouts stack
the themes vertically; a text list remains available when JavaScript is disabled.
Use Tab and Enter/Space to select nodes and Escape to clear selection.

Preview locally with `bundle exec jekyll serve --livereload` and open
`http://127.0.0.1:4000`. Saving files such as `_data/interests.yml` rebuilds the
site and refreshes the browser automatically. When switching from a static
preview server, reload the page once to connect LiveReload. Serving a previous
build with `python3 -m http.server` does not rebuild Jekyll source files.

## INSPIRE Publications

The homepage and `/pub/` share `_includes/publications.html`. On page load,
`assets/js/publications.js` fetches the author's papers from the public INSPIRE
API, newest first, including all result pages. The author record is `3218279`
and the disambiguated INSPIRE author identifier is `H.Yu.69`; both are configured
in `_data/publications.yml`. No API key or scheduled deployment is needed.

Successful results are cached in the visitor's browser for six hours. The next
visit after that interval refreshes the list. The homepage shows the latest five
papers; `/pub/` shows all papers. Titles, authors, arXiv/PDF links, DOI links, and
journal details update from INSPIRE. A DOI alone does not imply publication.

The YAML `records` list is the static fallback used without JavaScript or when
the API is unavailable and there is no browser cache. It is not rewritten by
browser updates; update it manually when you want the static HTML/search-engine
snapshot to reflect newer papers. Failed, empty, or incomplete responses preserve
the existing list. New papers appear only after INSPIRE associates them with this
author. Pages including the component must set `publications: true` in front matter.

API documentation: <https://github.com/inspirehep/rest-api-doc>
