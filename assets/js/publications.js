(function () {
  "use strict";

  var cacheLifetime = 6 * 60 * 60 * 1000;
  var apiOrigin = "https://inspirehep.net";

  function displayName(name) {
    var parts = name.split(",");
    return parts.length === 2 ? parts[1].trim() + " " + parts[0].trim() : name;
  }

  function normalize(record, authorId) {
    var metadata = record.metadata;
    if (!/^\d+$/.test(String(record.id)) || !metadata || !metadata.titles || !metadata.titles[0].title) {
      throw new Error("Incomplete INSPIRE record");
    }
    var publication = (metadata.publication_info || []).find(function (entry) {
      return entry.journal_title && !entry.material;
    }) || (metadata.publication_info || []).find(function (entry) { return entry.journal_title; });
    var journal = publication ? [publication.journal_title, publication.journal_volume,
      publication.artid || publication.page_start].filter(Boolean).join(" ") : "";
    var date = metadata.earliest_date || (publication && publication.year) || "";
    return {
      id: String(record.id),
      title: metadata.titles[0].title,
      year: String(date).slice(0, 4),
      authors: (metadata.authors || []).map(function (author) {
        var reference = author.record && author.record.$ref;
        return { name: displayName(author.full_name || ""), owner: Boolean(reference && reference.replace(/\/$/, "").endsWith("/authors/" + authorId)) };
      }),
      arxiv: metadata.arxiv_eprints && metadata.arxiv_eprints[0] ? metadata.arxiv_eprints[0].value : "",
      doi: metadata.dois && metadata.dois[0] ? metadata.dois[0].value : "",
      journal: journal
    };
  }

  function append(parent, tag, text, className) {
    var child = document.createElement(tag);
    if (text) child.textContent = text;
    if (className) child.className = className;
    parent.appendChild(child);
    return child;
  }

  function link(parent, text, url) {
    append(parent, "a", text).href = url;
  }

  function render(root, papers) {
    var list = document.createElement("ol");
    list.className = "publications__list";
    papers.slice(0, Number(root.dataset.limit)).forEach(function (paper) {
      var item = append(list, "li", "", "publications__item");
      var recordUrl = apiOrigin + "/literature/" + encodeURIComponent(paper.id);
      link(append(item, "h3"), paper.title, recordUrl);
      var authors = append(item, "p", "", "publications__authors");
      paper.authors.forEach(function (author, index) {
        if (index) authors.appendChild(document.createTextNode(", "));
        append(authors, author.owner ? "strong" : "span", author.name);
      });
      append(item, "p", [paper.year, paper.journal || (paper.arxiv ? "Preprint" : "INSPIRE record")].filter(Boolean).join(" · "), "publications__venue");
      var links = append(item, "p", "", "publications__links");
      if (paper.arxiv) {
        link(links, "arXiv:" + paper.arxiv, "https://arxiv.org/abs/" + encodeURIComponent(paper.arxiv));
        link(links, "PDF", "https://arxiv.org/pdf/" + encodeURIComponent(paper.arxiv));
      }
      if (paper.doi) link(links, "DOI", "https://doi.org/" + encodeURIComponent(paper.doi));
      link(links, "INSPIRE", recordUrl);
    });
    root.querySelector(".publications__list").replaceWith(list);
  }

  function readCache(key) {
    try {
      var saved = JSON.parse(localStorage.getItem(key));
      if (saved && Number.isFinite(saved.updated) && saved.updated <= Date.now() &&
          Array.isArray(saved.papers) && saved.papers.length && saved.papers.every(function (paper) {
            return paper.id && typeof paper.title === "string" && Array.isArray(paper.authors);
          })) return saved;
    } catch (error) {}
    return null;
  }

  async function fetchPapers(root) {
    var papers = new Map();
    var expectedTotal = null;
    for (var page = 1; page <= 100; page++) {
      var url = new URL("/api/literature", apiOrigin);
      url.search = new URLSearchParams({
        q: "a " + root.dataset.authorBai,
        sort: "mostrecent", size: "100", page: String(page),
        fields: "titles,authors.full_name,authors.record,arxiv_eprints,dois,publication_info,earliest_date"
      }).toString();
      var controller = new AbortController();
      var timeout = setTimeout(function () { controller.abort(); }, 12000);
      var payload;
      try {
        var response = await fetch(url, { signal: controller.signal, credentials: "omit" });
        if (!response.ok) throw new Error("INSPIRE HTTP " + response.status);
        payload = await response.json();
      } finally {
        clearTimeout(timeout);
      }
      if (!payload.hits || !Array.isArray(payload.hits.hits)) throw new Error("Invalid INSPIRE response");
      var total = typeof payload.hits.total === "number" ? payload.hits.total : payload.hits.total && payload.hits.total.value;
      if (!Number.isInteger(total) || total <= 0 || (expectedTotal !== null && total !== expectedTotal)) {
        throw new Error("Empty or changing INSPIRE results");
      }
      expectedTotal = total;
      var previousSize = papers.size;
      payload.hits.hits.forEach(function (record) {
        var paper = normalize(record, root.dataset.authorId);
        papers.set(paper.id, paper);
      });
      if (papers.size >= total) return Array.from(papers.values());
      if (papers.size === previousSize) throw new Error("Incomplete INSPIRE pagination");
    }
    throw new Error("INSPIRE pagination limit reached");
  }

  async function update(root) {
    var status = root.querySelector(".publications__status");
    var key = "inspire-publications-v1-" + root.dataset.authorId + "-" + root.dataset.authorBai;
    var saved = readCache(key);
    if (saved) {
      render(root, saved.papers);
      if (Date.now() - saved.updated < cacheLifetime) return;
    }
    try {
      var papers = await fetchPapers(root);
      render(root, papers);
      status.textContent = "Updated from INSPIRE · " + papers.length + (papers.length === 1 ? " publication." : " publications.");
      try { localStorage.setItem(key, JSON.stringify({ updated: Date.now(), papers: papers })); } catch (error) {}
    } catch (error) {
      status.textContent = "Showing the saved publication list. Live updates are temporarily unavailable; see INSPIRE for the latest records.";
    }
  }

  document.querySelectorAll(".publications").forEach(function (root) { update(root); });
})();
