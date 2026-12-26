(function () {
  "use strict";

  var root = document.getElementById("map-of-interests");
  if (!root) return;

  var data = JSON.parse(root.querySelector(".interest-map__data").textContent);
  var host = root.querySelector(".interest-map__canvas");
  var panel = root.querySelector(".interest-map__panel");
  var namespace = "http://www.w3.org/2000/svg";
  var nodes = [];
  var edges = [];
  var byId = new Map();
  var selected = null;
  var width = 0;
  var height = 0;
  var svg;
  var drag = null;
  var suppressClick = false;

  function element(tag, attributes, parent) {
    var result = document.createElementNS(namespace, tag);
    Object.keys(attributes).forEach(function (key) {
      result.setAttribute(key, attributes[key]);
    });
    parent.appendChild(result);
    return result;
  }

  function wrap(label) {
    var lines = [""];
    label.split(" ").forEach(function (word) {
      var last = lines.length - 1;
      if (lines[last] && lines[last].length + word.length > 18) lines.push(word);
      else lines[last] += (lines[last] ? " " : "") + word;
    });
    return lines;
  }

  data.groups.forEach(function (group) {
    nodes.push(Object.assign({ hub: true, group: group.id }, group));
    data.nodes.filter(function (node) { return node.group === group.id; }).forEach(function (node) {
      nodes.push(Object.assign({ hub: false }, node));
      edges.push({ source: group.id, target: node.id });
    });
  });
  nodes.forEach(function (node) { byId.set(node.id, node); });
  (data.connections || []).forEach(function (pair) {
    if (byId.has(pair[0]) && byId.has(pair[1])) edges.push({ source: pair[0], target: pair[1] });
  });

  function highlight(id) {
    var related = new Set([id]);
    edges.forEach(function (edge) {
      var active = edge.source === id || edge.target === id;
      edge.element.classList.toggle("is-related", active);
      if (active) { related.add(edge.source); related.add(edge.target); }
    });
    host.classList.toggle("has-active", Boolean(id));
    nodes.forEach(function (node) {
      node.element.classList.toggle("is-related", related.has(node.id));
    });
  }

  function paragraph(text) {
    var result = document.createElement("p");
    result.textContent = text;
    panel.appendChild(result);
  }

  function select(id) {
    selected = id;
    nodes.forEach(function (node) {
      node.element.classList.toggle("is-selected", node.id === id);
      node.element.setAttribute("aria-pressed", String(node.id === id));
    });
    highlight(id);
    panel.replaceChildren();
    if (!id) {
      paragraph("Select a theme or concept to explore its description and related research.");
      return;
    }
    var node = byId.get(id);
    var heading = document.createElement("h3");
    heading.textContent = node.label;
    panel.appendChild(heading);
    paragraph(node.description);
    if (node.hub) {
      paragraph(data.nodes.filter(function (child) { return child.group === id; })
        .map(function (child) { return child.label; }).join(" · "));
    }
    if (node.links && node.links.length) {
      var list = document.createElement("ul");
      list.className = "interest-map__links";
      node.links.forEach(function (link) {
        var item = document.createElement("li");
        var anchor = document.createElement("a");
        anchor.textContent = link.label;
        anchor.href = link.url.startsWith("/") ? root.dataset.baseurl + link.url : link.url;
        item.appendChild(anchor);
        list.appendChild(item);
      });
      panel.appendChild(list);
    }
  }

  function constrain(node) {
    node.x = Math.max(node.halfWidth + 6, Math.min(width - node.halfWidth - 6, node.x));
    node.y = Math.max(24, Math.min(height - node.bottom - 8, node.y));
  }

  function place() {
    nodes.forEach(function (node) {
      node.element.setAttribute("transform", "translate(" + node.x + "," + node.y + ")");
    });
    edges.forEach(function (edge) {
      var source = byId.get(edge.source);
      var target = byId.get(edge.target);
      edge.element.setAttribute("x1", source.x);
      edge.element.setAttribute("y1", source.y);
      edge.element.setAttribute("x2", target.x);
      edge.element.setAttribute("y2", target.y);
    });
  }

  function point(event) {
    var position = svg.createSVGPoint();
    position.x = event.clientX;
    position.y = event.clientY;
    return position.matrixTransform(svg.getScreenCTM().inverse());
  }

  function wire(node) {
    var target = node.element;
    target.addEventListener("pointerenter", function (event) {
      if (event.pointerType === "mouse" && !drag) highlight(node.id);
    });
    target.addEventListener("pointerleave", function () { if (!drag) highlight(selected); });
    target.addEventListener("focus", function () { highlight(node.id); });
    target.addEventListener("blur", function () { highlight(selected); });
    target.addEventListener("keydown", function (event) {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        select(selected === node.id ? null : node.id);
      }
    });
    target.addEventListener("click", function () {
      if (!suppressClick) select(selected === node.id ? null : node.id);
    });
    target.addEventListener("pointerdown", function (event) {
      if (event.button !== 0 || !event.isPrimary) return;
      var start = point(event);
      suppressClick = false;
      drag = { node: node, pointer: event.pointerId, start: start, x: node.x, y: node.y, moved: false };
      target.setPointerCapture(event.pointerId);
    });
    target.addEventListener("pointermove", function (event) {
      if (!drag || drag.node !== node || drag.pointer !== event.pointerId) return;
      var position = point(event);
      var deltaX = position.x - drag.start.x;
      var deltaY = position.y - drag.start.y;
      if (!drag.moved && Math.hypot(deltaX, deltaY) < 5) return;
      drag.moved = true;
      node.x = drag.x + deltaX;
      node.y = drag.y + deltaY;
      constrain(node);
      place();
    });
    function end(event) {
      if (!drag || drag.node !== node || drag.pointer !== event.pointerId) return;
      suppressClick = drag.moved;
      drag = null;
      highlight(selected);
      setTimeout(function () { suppressClick = false; }, 0);
    }
    target.addEventListener("pointerup", end);
    target.addEventListener("pointercancel", end);
    target.addEventListener("lostpointercapture", end);
  }

  function build() {
    var focused = document.activeElement;
    var focusedId = focused && focused.getAttribute("data-node");
    width = host.clientWidth;
    if (!width) return;
    drag = null;
    var columns = width < 620 ? 1 : 2;
    var cellHeight = 245;
    height = Math.ceil(data.groups.length / columns) * cellHeight;
    host.replaceChildren();
    svg = element("svg", { viewBox: "0 0 " + width + " " + height, height: height, role: "group", "aria-label": "Interactive research interests" }, host);
    var edgeLayer = element("g", { "aria-hidden": "true" }, svg);
    var nodeLayer = element("g", {}, svg);
    edges.forEach(function (edge) {
      var crossGroup = byId.get(edge.source).group !== byId.get(edge.target).group;
      edge.element = element("line", { class: "interest-map__edge" + (crossGroup ? " is-cross-group" : "") }, edgeLayer);
    });
    data.groups.forEach(function (group, index) {
      var row = Math.floor(index / columns);
      var count = Math.min(columns, data.groups.length - row * columns);
      var cellWidth = width / columns;
      var left = (width - count * cellWidth) / 2 + (index % columns) * cellWidth;
      var top = row * cellHeight;
      var hub = byId.get(group.id);
      hub.x = left + cellWidth * 0.5;
      hub.y = top + cellHeight * 0.44;
      var children = nodes.filter(function (node) { return !node.hub && node.group === group.id; });
      children.forEach(function (node, childIndex) {
        var angle = children.length === 2 ? Math.PI * (childIndex ? 0.2 : 0.8) : -Math.PI * 0.85 + childIndex * Math.PI * 2 / children.length;
        node.x = hub.x + Math.cos(angle) * cellWidth * 0.3;
        node.y = hub.y + Math.sin(angle) * 82;
      });
    });
    nodes.forEach(function (node) {
      var radius = node.hub ? 8 : 5;
      node.element = element("g", {
        class: "interest-map__node interest-map__theme--" + node.group + (node.hub ? " is-hub" : ""),
        role: "button", tabindex: "0", "aria-pressed": "false", "data-node": node.id,
        "aria-label": node.label + (node.hub ? " theme" : ", " + byId.get(node.group).label)
      }, nodeLayer);
      var lines = node.hub ? [node.label] : wrap(node.label);
      var label = element("text", { y: 28 }, node.element);
      lines.forEach(function (line, index) {
        element("tspan", { x: 0, dy: index ? 16 : 0 }, label).textContent = line;
      });
      node.halfWidth = Math.max(24, label.getBBox().width / 2 + 5);
      node.bottom = 32 + (lines.length - 1) * 16;
      var hitArea = element("rect", { x: -node.halfWidth, y: -22, width: node.halfWidth * 2, height: node.bottom + 24, fill: "transparent" }, node.element);
      node.element.insertBefore(hitArea, label);
      element("circle", { r: radius + 12, class: "interest-map__halo", "pointer-events": "none" }, node.element);
      element("circle", { r: radius, class: "interest-map__core", "pointer-events": "none" }, node.element);
      element("circle", { r: radius + 15, class: "interest-map__focus", "pointer-events": "none" }, node.element);
      constrain(node);
      wire(node);
    });
    place();
    select(selected);
    if (focusedId && byId.has(focusedId)) byId.get(focusedId).element.focus({ preventScroll: true });
  }

  root.querySelector(".interest-map__interactive").hidden = false;
  build();
  root.querySelector(".interest-map__fallback").hidden = true;
  function clearBackground(event) {
    if (!event.target.closest(".interest-map__node")) select(null);
  }
  host.addEventListener("click", clearBackground);
  root.addEventListener("keydown", function (event) {
    if (event.key === "Escape") select(null);
  });
  var resizeFrame;
  function resize() {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(function () {
      if (Math.abs(host.clientWidth - width) > 1) build();
    });
  }
  if (window.ResizeObserver) new ResizeObserver(resize).observe(host);
  else window.addEventListener("resize", resize);
  if (document.fonts) document.fonts.ready.then(build);
})();
