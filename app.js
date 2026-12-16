/* Gorgeous GRUB — vanilla site logic */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const state = { themes: [], filter: "all", query: "", engine: "all", resolution: "1920x1080" };

async function loadThemes() {
  if (Array.isArray(window.GRUB_THEME_CATALOG)) {
    state.themes = window.GRUB_THEME_CATALOG;
    state.themes.forEach(hydrateThemeConfig);
    return;
  }
  const res = await fetch("./themes.json", { cache: "no-cache" });
  if (!res.ok) throw new Error(`themes.json returned HTTP ${res.status}`);
  state.themes = await res.json();
  await Promise.all(state.themes.map(async (theme) => {
    const themeRes = await fetch(`./${encodeURIComponent(theme.slug)}/theme.txt`, { cache: "no-cache" });
    if (!themeRes.ok) throw new Error(`${theme.slug}/theme.txt returned HTTP ${themeRes.status}`);
    theme.themeText = await themeRes.text();
    if (theme.refind) {
      const refRes = await fetch(`./${encodeURIComponent(theme.slug)}/refind/theme.conf`, { cache: "no-cache" });
      if (refRes.ok) theme.refindText = await refRes.text();
    }
    hydrateThemeConfig(theme);
  }));
}

function parseComponent(source, component, required = false) {
  const block = source.match(new RegExp(`\\+\\s*${component}\\s*\\{([\\s\\S]*?)\\}`));
  if (!block) {
    if (required) throw new Error(`theme.txt has no ${component} component`);
    return null;
  }
  const values = {};
  for (const line of block[1].split("\n")) {
    const property = line.match(/^\s*([a-z_]+)\s*=\s*(?:"([^"]*)"|([^\s#]+))/);
    if (property) values[property[1]] = property[2] ?? property[3];
  }
  return values;
}

function parseComponents(source, component) {
  const blocks = [];
  const expression = new RegExp(`\\+\\s*${component}\\s*\\{([\\s\\S]*?)\\}`, "g");
  for (const match of source.matchAll(expression)) {
    const values = {};
    for (const line of match[1].split("\n")) {
      const property = line.match(/^\s*([a-z_]+)\s*=\s*(?:"([^"]*)"|([^\s#]+))/);
      if (property) values[property[1]] = property[2] ?? property[3];
    }
    blocks.push(values);
  }
  return blocks;
}

function hydrateThemeConfig(theme) {
  const desktop = theme.themeText.match(/^\s*desktop-image:\s*"([^"]+)"/m);
  if (!desktop) throw new Error(`${theme.slug}/theme.txt has no desktop-image`);
  theme.desktopImage = desktop[1];
  theme.desktopScaleMethod = theme.themeText.match(/^\s*desktop-image-scale-method:\s*"?([^"\s]+)"?/m)?.[1] || "stretch";
  theme.bootMenus = parseComponents(theme.themeText, "boot_menu");
  if (!theme.bootMenus.length) throw new Error(`${theme.slug}/theme.txt has no boot_menu component`);
  theme.bootMenu = theme.bootMenus[0];
  theme.componentOrder = Array.from(theme.themeText.matchAll(/\+\s*(image|boot_menu|label|progress_bar)\s*\{/g), m => m[1]);
  theme.progressBar = parseComponent(theme.themeText, "progress_bar");
  theme.labels = parseComponents(theme.themeText, "label");
  theme.images = parseComponents(theme.themeText, "image");
  if (theme.refindText) {
    const banner = theme.refindText.match(/^\s*banner\s+themes\/[^/\s]+\/([^\s#]+)/m);
    if (banner) theme.refindBanner = banner[1];
  }
}

function grubCoordinate(value, total, fallback = 0) {
  if (!value) return fallback;
  return value.endsWith("%") ? Number.parseFloat(value) * total / 100 : Number.parseFloat(value);
}

function styledBoxHtml(theme, pattern, x, y, width, height) {
  if (!pattern) return "";
  const metric = theme.boxMetrics?.[pattern] || { left: 8, right: 8, top: 8, bottom: 8 };
  const l = Math.min(metric.left, width / 2), r = Math.min(metric.right, width / 2);
  const t = Math.min(metric.top, height / 2), b = Math.min(metric.bottom, height / 2);
  const xs = [x, x + l, x + width - r], ys = [y, y + t, y + height - b];
  const widths = [l, Math.max(0, width - l - r), r], heights = [t, Math.max(0, height - t - b), b];
  return [["nw", "n", "ne"], ["w", "c", "e"], ["sw", "s", "se"]].map((row, j) => row.map((part, i) => {
    const asset = `./${encodeURIComponent(theme.slug)}/${pattern.replace("*", part).split("/").map(encodeURIComponent).join("/")}`;
    return `<image href="${asset}" x="${xs[i]}" y="${ys[j]}" width="${widths[i]}" height="${heights[j]}" preserveAspectRatio="none"/>`;
  }).join("")).join("");
}

function grubEntryIcon(entry) {
  const value = String(entry).toLowerCase();
  if (/windows|win\s?1[01]/.test(value)) return "windows";
  if (/firmware|uefi|bios/.test(value)) return "firmware";
  if (/advanced|recovery|rollback|snapshot/.test(value)) return "recovery";
  if (/ubuntu/.test(value)) return "ubuntu";
  if (/fedora/.test(value)) return "fedora";
  if (/debian/.test(value)) return "debian";
  if (/nixos|nix\s?os/.test(value)) return "nixos";
  if (/arch|cachyos/.test(value)) return "arch";
  return "gnu-linux";
}

function actualPreviewHtml(theme, lazy = false, overrideSelected = null, progressRatio = 0.62, scope = "grid") {
  const [canvasWidth, canvasHeight] = (scope === "sim" ? state.resolution : "1920x1080").split("x").map(Number);
  const selectedIndex = overrideSelected !== null ? overrideSelected : (theme.menu.selected || 0);
  const selected = Math.max(0, Math.min(selectedIndex, theme.menu.entries.length - 1));
  const clipId = `menu-${scope}-${theme.slug.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const isInteractive = scope === "sim";
  const menuLayers = (theme.bootMenus || [theme.bootMenu]).map((menu, layerIndex) => {
    const left = grubCoordinate(menu.left, canvasWidth);
    const top = grubCoordinate(menu.top, canvasHeight);
    const width = grubCoordinate(menu.width, canvasWidth, canvasWidth / 2);
    const height = grubCoordinate(menu.height, canvasHeight, canvasHeight / 2);
    const frameMetric = theme.boxMetrics?.[menu.menu_pixmap_style] || { left: 0, right: 0, top: 0, bottom: 0 };
    const contentLeft = left + frameMetric.left;
    const contentTop = top + frameMetric.top;
    const contentWidth = Math.max(0, width - frameMetric.left - frameMetric.right);
    const contentHeight = Math.max(0, height - frameMetric.top - frameMetric.bottom);
    const itemHeight = Number.parseFloat(menu.item_height) || 52;
    const spacing = Number.parseFloat(menu.item_spacing) || 0;
    const padding = Number.parseFloat(menu.item_padding) || 0;
    const configuredFont = menu.item_font || "Unifont Regular 16";
    const fontSize = Number.parseFloat(configuredFont.match(/(\d+)(?!.*\d)/)?.[1]) || 16;
    const normalColor = menu.item_color || "#ffffff";
    const selectedColor = menu.selected_item_color === "inherit" ? normalColor : (menu.selected_item_color || normalColor);
    const iconWidth = Number.parseFloat(menu.icon_width) || 0;
    const iconHeight = Number.parseFloat(menu.icon_height) || iconWidth;
    const iconSpace = Number.parseFloat(menu.item_icon_space) || 0;
    const rowPatterns = [menu.item_pixmap_style, menu.selected_item_pixmap_style].filter(Boolean);
    const rowEdgeHeight = rowPatterns.reduce((largest, pattern) => {
      const metric = theme.boxMetrics?.[pattern];
      return Math.max(largest, metric ? metric.top + metric.bottom : 16);
    }, 0);
    const rowHeight = itemHeight + rowEdgeHeight;
    const capacity = Math.max(1, Math.floor((contentHeight + spacing) / (rowHeight + spacing)));
    const firstVisible = Math.max(0, selected - capacity + 1);
    const entriesToRender = theme.menu.entries.slice(firstVisible, firstVisible + capacity)
      .map((entry, offset) => ({ entry, index: firstVisible + offset, y: contentTop + offset * (rowHeight + spacing) }));

    const rows = entriesToRender.map(({ entry, index, y }) => {
      const rowStyle = index === selected ? menu.selected_item_pixmap_style : menu.item_pixmap_style;
      const rowBox = styledBoxHtml(theme, rowStyle, contentLeft, y, contentWidth, rowHeight);
      const hitTarget = isInteractive
        ? `<rect data-entry-index="${index}" x="${contentLeft}" y="${y}" width="${contentWidth}" height="${rowHeight}" fill="transparent" style="cursor:pointer"/>`
        : "";
      const rowFont = index === selected ? (menu.selected_item_font || configuredFont) : configuredFont;
      const rowFontSize = Number.parseFloat(rowFont.match(/(\d+)(?!.*\d)/)?.[1]) || fontSize;
      const rowFontFamily = rowFont.replace(/\s+(?:Regular|Bold|Italic)?\s*\d+$/i, "");
      const iconName = grubEntryIcon(entry);
      const icon = iconWidth > 0
        ? `<image href="./${encodeURIComponent(theme.slug)}/icons/${iconName}.png" x="${contentLeft + padding}" y="${y + (rowHeight - iconHeight) / 2}" width="${iconWidth}" height="${iconHeight}" preserveAspectRatio="xMidYMid meet"/>`
        : "";
      const textX = contentLeft + padding + (iconWidth > 0 ? iconWidth + iconSpace : 0);
      return `${rowBox}${icon}<text x="${textX}" y="${y + rowHeight / 2 + rowFontSize * 0.34}" fill="${escapeHtml(index === selected ? selectedColor : normalColor)}" font-family="${escapeHtml(rowFontFamily)}, monospace" font-size="${rowFontSize}">${escapeHtml(entry)}</text>${hitTarget}`;
    }).join("");
    const frame = styledBoxHtml(theme, menu.menu_pixmap_style, left, top, width, height);
    return `${frame}<g clip-path="url(#${clipId}-${layerIndex})">${rows}</g><clipPath id="${clipId}-${layerIndex}"><rect x="${contentLeft}" y="${contentTop}" width="${contentWidth}" height="${contentHeight}"/></clipPath>`;
  });
  const imageLayers = (theme.images || []).map((component) => {
    if (!component.file) return "";
    const x = grubCoordinate(component.left, canvasWidth);
    const y = grubCoordinate(component.top, canvasHeight);
    const path = component.file.split("/").map(encodeURIComponent).join("/");
    return `<image href="./${encodeURIComponent(theme.slug)}/${path}" x="${x}" y="${y}"${component.width ? ` width="${grubCoordinate(component.width, canvasWidth)}"` : ""}${component.height ? ` height="${grubCoordinate(component.height, canvasHeight)}"` : ""}/>`;
  });
  const labels = (theme.labels || []).map((label) => {
    const labelLeft = grubCoordinate(label.left, canvasWidth);
    const labelTop = grubCoordinate(label.top, canvasHeight);
    const labelWidth = grubCoordinate(label.width, canvasWidth);
    const labelFont = label.font || "Unifont Regular 16";
    const labelSize = Number.parseFloat(labelFont.match(/(\d+)(?!.*\d)/)?.[1]) || 16;
    const labelFamily = labelFont.replace(/\s+(?:Regular|Bold|Italic)?\s*\d+$/i, "");
    const anchor = label.align === "center" ? "middle" : label.align === "right" ? "end" : "start";
    const labelX = label.align === "center" ? labelLeft + labelWidth / 2 : label.align === "right" ? labelLeft + labelWidth : labelLeft;
    return `<text x="${labelX}" y="${labelTop + labelSize}" text-anchor="${anchor}" fill="${escapeHtml(label.color || "#ffffff")}" font-family="${escapeHtml(labelFamily)}, monospace" font-size="${labelSize}">${escapeHtml(label.text || "")}</text>`;
  });
  let progress = "";
  if (theme.progressBar) {
    const bar = theme.progressBar;
    const barLeft = grubCoordinate(bar.left, canvasWidth);
    const barWidth = grubCoordinate(bar.width, canvasWidth, 500);
    const barHeight = grubCoordinate(bar.height, canvasHeight, 4);
    const barTop = bar.top ? grubCoordinate(bar.top, canvasHeight) : canvasHeight - grubCoordinate(bar.bottom, canvasHeight) - barHeight;
    const currentWidth = Math.max(0, Math.min(barWidth, barWidth * progressRatio));
    progress = `<rect x="${barLeft}" y="${barTop}" width="${barWidth}" height="${barHeight}" fill="${escapeHtml(bar.bg_color || "#000000")}" stroke="${escapeHtml(bar.border_color || "#ffffff")}" stroke-width="1"/><rect class="sim-progress-bar-fill" data-max-width="${barWidth}" x="${barLeft}" y="${barTop}" width="${currentWidth}" height="${barHeight}" fill="${escapeHtml(bar.fg_color || "#ffffff")}"/>`;
  }
  const desktopImage = theme.desktopImage.split("/").map(encodeURIComponent).join("/");
  const queues = { image: [...imageLayers], boot_menu: [...menuLayers], label: [...labels], progress_bar: [progress] };
  const layers = (theme.componentOrder || []).map(type => queues[type].shift() || "").reverse().join("");
  return `<div class="actual-screen" style="aspect-ratio:${canvasWidth}/${canvasHeight};--preview-ratio:${canvasWidth / canvasHeight}">
    <img class="actual-preview scale-${escapeHtml(theme.desktopScaleMethod)}" src="./${encodeURIComponent(theme.slug)}/${desktopImage}" alt="${escapeHtml(theme.title)} GRUB boot screen preview" decoding="async"${lazy ? ' loading="lazy"' : ""}>
    <svg class="actual-menu" viewBox="0 0 ${canvasWidth} ${canvasHeight}" aria-hidden="true">
      ${layers}
    </svg>
  </div>`;
}

function uniqueTags(themes) {
  const set = new Set();
  themes.forEach((t) => (t.tags || []).forEach((tag) => set.add(tag)));
  return Array.from(set).sort();
}

function renderTags() {
  const tags = ["all", ...uniqueTags(state.themes)];
  const container = $("#tags");
  const primary = ["all", "minimal", "dark", "light", "anime", "retro", "automotive", "terminal"];
  const button = t => `<button class="tag${t === state.filter ? " active" : ""}" aria-pressed="${t === state.filter}" data-tag="${escapeHtml(t)}">${t === "all" ? "All styles" : escapeHtml(t)}</button>`;
  const extra = tags.filter(t => !primary.includes(t));
  container.innerHTML = tags.filter(t => primary.includes(t)).map(button).join("")
    + `<details class="more-styles"${extra.includes(state.filter) ? " open" : ""}><summary>More styles</summary><div>${extra.map(button).join("")}</div></details>`;
  $$(".tag", container).forEach((el) =>
    el.addEventListener("click", () => { state.filter = el.dataset.tag; renderTags(); renderGrid(); })
  );
}

function filtered() {
  const q = state.query.trim().toLowerCase();
  return state.themes.filter((t) => {
    const matchesTag = state.filter === "all" || (t.tags || []).includes(state.filter);
    const matchesQuery = !q || t.title.toLowerCase().includes(q) || t.tagline.toLowerCase().includes(q) || (t.tags || []).some((tag) => tag.includes(q));
    return matchesTag && matchesQuery && (state.engine !== "refind" || t.refind);
  });
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

function statusBadge(theme) {
  if (theme.status === "maintenance") {
    return `<span class="badge badge-maintenance">🔧 Maintenance</span>`;
  }
  return `<span class="badge badge-working">Available</span>`;
}

function renderGrid() {
  const items = filtered();
  const grid = $("#theme-grid");
  $("#result-count").textContent = `${items.length} of ${state.themes.length} themes`;
  if (!items.length) {
    grid.innerHTML = `<div class="empty-state"><span>No configs match current filter or query.</span><button type="button" class="btn btn-ghost btn-sm" id="btn-clear-filters">Clear filters</button></div>`;
    const clearBtn = $("#btn-clear-filters", grid);
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        state.filter = "all";
        state.query = "";
        state.engine = "all";
        $("#engine-filter").value = "all";
        const search = $("#search");
        if (search) search.value = "";
        renderTags();
        renderGrid();
      });
    }
    return;
  }
  grid.innerHTML = items.map((t) => {
    const escapedSlug = escapeHtml(t.slug);
    return `
      <article class="card${t.status === "maintenance" ? " card-maintenance" : ""}" data-slug="${escapedSlug}" tabindex="0" role="button" aria-label="Preview ${escapeHtml(t.title)} theme">
        <div class="card-preview">${actualPreviewHtml(t, true, null, 0.62, "grid")}<span class="card-preview-hint" aria-hidden="true">Try the preview ↗</span></div>
        <div class="card-head"><h3>${escapeHtml(t.title)}</h3><span class="engine-label">${t.refind ? "GRUB + rEFInd" : "GRUB"}</span></div>
        <div class="card-meta"><span class="name">${escapeHtml(t.layoutLabel)}</span><span class="card-open" aria-hidden="true">↗</span></div>
        <p class="card-description">${escapeHtml(t.tagline)}</p><code class="card-command">sudo ./install.sh ${escapedSlug}</code>
      </article>`;
  }).join("");
  $$(".card", grid).forEach((card) => {
    card.addEventListener("click", () => openModal(card.dataset.slug));
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openModal(card.dataset.slug);
      }
    });
  });
}

const simulatorState = {
  theme: null,
  selected: 0,
  timerSeconds: 10,
  timerInterval: null,
  isBooted: false,
  mode: "grub"
};

function refindIconSvg(label, cx, cy) {
  const lower = label.toLowerCase();
  if (lower.includes("win")) {
    return `<g transform="translate(${cx - 46},${cy - 46})">
      <rect x="6" y="10" width="38" height="36" fill="#00adef" rx="2"/>
      <rect x="48" y="6" width="38" height="40" fill="#00adef" rx="2"/>
      <rect x="6" y="50" width="38" height="36" fill="#00adef" rx="2"/>
      <rect x="48" y="50" width="38" height="40" fill="#00adef" rx="2"/>
    </g>`;
  }
  if (lower.includes("fedora") || lower.includes("heatblast") || lower.includes("whiskey")) {
    return `<g transform="translate(${cx},${cy})">
      <circle r="44" fill="#3c6eb4"/>
      <path d="M-8,20 a18,18 0 1,1 18,-18 v16 a18,18 0 1,1 -18,-18" fill="none" stroke="#ffffff" stroke-width="9" stroke-linecap="round"/>
    </g>`;
  }
  if (lower.includes("ubuntu") || lower.includes("vodka") || lower.includes("deb")) {
    return `<g transform="translate(${cx},${cy})">
      <circle r="44" fill="#e95420"/>
      <circle r="22" fill="none" stroke="#ffffff" stroke-width="8"/>
      <circle cx="0" cy="-31" r="7" fill="#ffffff"/>
      <circle cx="27" cy="15" r="7" fill="#ffffff"/>
      <circle cx="-27" cy="15" r="7" fill="#ffffff"/>
    </g>`;
  }
  if (lower.includes("bios") || lower.includes("uefi") || lower.includes("ghost") || lower.includes("gin")) {
    return `<g transform="translate(${cx},${cy})">
      <rect x="-34" y="-34" width="68" height="68" rx="8" fill="#ffb000"/>
      <rect x="-18" y="-18" width="36" height="36" rx="4" fill="#182030"/>
      <circle r="8" fill="#ffb000"/>
    </g>`;
  }
  return `<g transform="translate(${cx},${cy})">
    <path d="M0,-46 L14,-16 L42,42 L18,32 L8,10 L-8,10 L-18,32 L-42,42 L-14,-16 Z" fill="#1793d1"/>
  </g>`;
}

function refindPreviewHtml(theme, overrideSelected = 0, timerSeconds = 10) {
  const entries = (theme.menu?.entries || ["Arch Linux", "Fedora", "Ubuntu", "Windows"]).slice(0, 5);
  const selected = Math.max(0, Math.min(overrideSelected, entries.length - 1));
  const spacing = 190;
  const startX = 960 - ((entries.length - 1) * spacing) / 2;
  const iconY = 490;

  const tiles = entries.map((entry, idx) => {
    const cx = startX + idx * spacing;
    const isSel = idx === selected;
    const selBox = isSel
      ? `<rect x="${cx - 72}" y="${iconY - 72}" width="144" height="144" rx="16" fill="rgba(255,255,255,0.20)" stroke="rgba(255,255,255,0.72)" stroke-width="2.5"/>`
      : "";
    return `${selBox}${refindIconSvg(entry, cx, iconY)}<rect data-entry-index="${idx}" x="${cx - 72}" y="${iconY - 72}" width="144" height="144" rx="16" fill="transparent" style="cursor:pointer"/>`;
  }).join("");

  const toolColors = ["#ff4a4a", "#f5df3b", "#ff9d2e", "#4b7cff"];
  const tools = toolColors.map((col, idx) => {
    const tx = 960 + (idx - 1.5) * 66;
    return `<circle cx="${tx}" cy="640" r="18" fill="${col}" stroke="rgba(0,0,0,0.35)" stroke-width="2"/>`;
  }).join("");

  const isLight = (theme.tags || []).includes("light");
  const textFill = isLight ? "#141414" : "#f5f8ff";
  const textShadow = isLight ? "" : ' style="text-shadow:0 2px 6px rgba(0,0,0,0.9)"';
  const entryLabel = entries[selected] || "Arch Linux";
  const bannerRel = (theme.refindBanner || theme.desktopImage).split("/").map(encodeURIComponent).join("/");
  const timerLine = timerSeconds > 0
    ? `Automatic boot in ${Math.ceil(timerSeconds)} seconds`
    : "Boot timer paused";

  return `<div class="actual-screen" style="aspect-ratio:16/9;--preview-ratio:1.7777778">
    <img class="actual-preview scale-crop" src="./${encodeURIComponent(theme.slug)}/${bannerRel}" alt="${escapeHtml(theme.title)} rEFInd horizontal dock preview" decoding="async">
    <svg class="actual-menu" viewBox="0 0 1920 1080" aria-hidden="true">
      ${tiles}
      ${tools}
      <text x="960" y="726" text-anchor="middle" fill="${textFill}" font-family="Space Grotesk, sans-serif" font-size="24" font-weight="600"${textShadow}>Boot ${escapeHtml(entryLabel)} via rEFInd UEFI</text>
      <text id="sim-refind-timer" x="960" y="762" text-anchor="middle" fill="${textFill}" font-family="Space Grotesk, sans-serif" font-size="20" opacity="0.88"${textShadow}>${escapeHtml(timerLine)}</text>
    </svg>
  </div>`;
}

function simulatorPreviewHtml() {
  const ratio = Math.max(0, Math.min(1, simulatorState.timerSeconds / 10));
  if (simulatorState.mode === "refind" && simulatorState.theme?.refind) {
    return refindPreviewHtml(simulatorState.theme, simulatorState.selected, simulatorState.timerSeconds);
  }
  return actualPreviewHtml(simulatorState.theme, false, simulatorState.selected, ratio, "sim");
}

function mountSimulator() {
  const modal = $("#theme-modal");
  const previewContainer = $("[data-field=preview]", modal);
  if (!simulatorState.theme) return;

  const html = simulatorPreviewHtml();

  previewContainer.innerHTML = `
    <div class="actual-preview-wrap simulator-wrap" id="sim-viewport" tabindex="0">
      <button type="button" class="sim-exit-fullscreen-btn" id="btn-exit-sim" aria-label="Exit Fullscreen">✕ Exit Fullscreen (Esc)</button>
      <div id="sim-screen-container">
        ${html}
      </div>
      <div id="sim-accessible-menu" class="sim-entry-controls" role="group" aria-label="Preview boot entries"></div>
      <p id="sim-selection-status" class="sr-only" aria-live="polite"></p>
      <div class="boot-screen-overlay" id="sim-boot-overlay" style="display:none;">
        <div class="boot-terminal">
          <p class="boot-line" id="boot-terminal-entry" role="status">Booting '${escapeHtml(simulatorState.theme.menu.entries[simulatorState.selected] || "Linux")}'...</p>
          <p class="boot-line">Loading Linux linux...</p>
          <p class="boot-line">Loading initial ramdisk...</p>
          <p class="boot-line boot-cursor">_</p>
          <button type="button" class="btn btn-ghost btn-sm" id="btn-reboot-sim" style="margin-top:20px;">↺ Reboot Test Drive</button>
        </div>
      </div>
    </div>
  `;

  updateAccessibleMenu();
  $("#sim-accessible-menu", previewContainer).addEventListener("click", e => {
    const button = e.target.closest("[data-select-entry]");
    if (!button) return;
    stopSimulatorTimer();
    simulatorState.selected = Number(button.dataset.selectEntry);
    simulatorState.isBooted = false;
    updateSimulatorScreen();
  });

  const rebootBtn = $("#btn-reboot-sim", previewContainer);
  if (rebootBtn) {
    rebootBtn.addEventListener("click", () => {
      simulatorState.isBooted = false;
      simulatorState.timerSeconds = 10;
      const overlay = $("#sim-boot-overlay", previewContainer);
      if (overlay) overlay.style.display = "none";
      updateSimulatorScreen();
      startSimulatorTimer();
    });
  }

  const exitBtn = $("#btn-exit-sim", previewContainer);
  if (exitBtn) {
    exitBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      exitFullscreenSimulator();
    });
  }

  const screenContainer = $("#sim-screen-container", previewContainer);
  if (screenContainer) {
    screenContainer.addEventListener("click", (e) => {
      const target = e.target.closest("[data-entry-index]");
      if (!target || simulatorState.isBooted) return;
      const nextIndex = Number.parseInt(target.dataset.entryIndex, 10);
      if (Number.isNaN(nextIndex)) return;
      stopSimulatorTimer();
      simulatorState.selected = nextIndex;
      updateSimulatorScreen();
    });
  }
}

function updateAccessibleMenu() {
  const controls = $("#sim-accessible-menu");
  if (!controls || !simulatorState.theme) return;
  const entries = simulatorState.theme.menu.entries.slice(0, simulatorState.mode === "refind" ? 5 : undefined);
  if (controls.children.length !== entries.length) {
    controls.innerHTML = entries.map((entry, index) => `<button type="button" data-select-entry="${index}">${escapeHtml(entry)}</button>`).join("");
  }
  Array.from(controls.children).forEach((button, index) => button.setAttribute("aria-pressed", String(index === simulatorState.selected)));
  $("#sim-selection-status").textContent = `Selected: ${entries[simulatorState.selected] || entries[0]}`;
}

function updateSimulatorScreen() {
  const screenContainer = document.getElementById("sim-screen-container");
  if (!screenContainer || !simulatorState.theme) return;
  screenContainer.innerHTML = simulatorPreviewHtml();
  updateAccessibleMenu();
}

function updateSimulatorTimerTick() {
  const viewport = document.getElementById("sim-viewport");
  if (!viewport || !simulatorState.theme || simulatorState.isBooted) return;

  if (simulatorState.mode === "refind") {
    const label = viewport.querySelector("#sim-refind-timer");
    if (label) {
      label.textContent = `Automatic boot in ${Math.max(1, Math.ceil(simulatorState.timerSeconds))} seconds`;
    }
    return;
  }

  const bar = viewport.querySelector(".sim-progress-bar-fill");
  if (bar) {
    const maxWidth = Number.parseFloat(bar.dataset.maxWidth) || 0;
    const ratio = Math.max(0, Math.min(1, simulatorState.timerSeconds / 10));
    bar.setAttribute("width", String(Math.max(0, Math.min(maxWidth, maxWidth * ratio))));
  }
}

function setSimulatorMode(mode) {
  const theme = simulatorState.theme;
  if (!theme) return;
  const resolved = mode === "refind" && theme.refind ? "refind" : "grub";
  simulatorState.mode = resolved;

  const modal = $("#theme-modal");
  $$(".engine-btn", modal).forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.engine === resolved);
    btn.setAttribute("aria-pressed", String(btn.dataset.engine === resolved));
  });

  const cmdEl = $("[data-field=cmd]", modal);
  const cfgTitleEl = $("[data-field=config-title]", modal);
  const txtEl = $("[data-field=theme-txt]", modal);
  const hintsEl = $("[data-field=hints]", modal);

  if (resolved === "refind") {
    if (cmdEl) cmdEl.textContent = `sudo ./install.sh -r ${theme.slug}`;
    if (cfgTitleEl) cfgTitleEl.textContent = "refind/theme.conf";
    if (txtEl) txtEl.textContent = theme.refindText || "(refind/theme.conf not found)";
    if (hintsEl) hintsEl.innerHTML = "Use <b>←</b> <b>→</b> or click OS icon · <b>Enter</b> to boot · <b>Esc</b> to exit";
  } else {
    if (cmdEl) cmdEl.textContent = `sudo ./install.sh ${theme.slug}`;
    if (cfgTitleEl) cfgTitleEl.textContent = "theme.txt";
    if (txtEl) txtEl.textContent = theme.themeText || "(theme.txt not found)";
    if (hintsEl) hintsEl.innerHTML = "Use <b>↑</b> <b>↓</b> or click entry · <b>Enter</b> to boot · <b>Esc</b> to exit";
  }

  simulatorState.isBooted = false;
  simulatorState.timerSeconds = 10;
  const overlay = $("#sim-boot-overlay", modal);
  if (overlay) overlay.style.display = "none";
  updateSimulatorScreen();
  startSimulatorTimer();
}

function startSimulatorTimer() {
  stopSimulatorTimer();
  simulatorState.timerInterval = setInterval(() => {
    if (simulatorState.isBooted) return;
    if (simulatorState.timerSeconds > 0) {
      simulatorState.timerSeconds = Math.max(0, simulatorState.timerSeconds - 0.2);
      updateSimulatorTimerTick();
    } else {
      triggerSimulatorBoot();
    }
  }, 200);
}

function stopSimulatorTimer() {
  if (simulatorState.timerInterval) {
    clearInterval(simulatorState.timerInterval);
    simulatorState.timerInterval = null;
  }
}

function triggerSimulatorBoot() {
  stopSimulatorTimer();
  simulatorState.isBooted = true;
  const overlay = document.getElementById("sim-boot-overlay");
  const entryText = document.getElementById("boot-terminal-entry");
  if (overlay && simulatorState.theme) {
    const entryName = simulatorState.theme.menu.entries[simulatorState.selected] || "Linux";
    if (entryText) entryText.textContent = `Booting '${entryName}'...`;
    overlay.style.display = "flex";
  }
}

function isSimulatorFullscreen() {
  const el = document.getElementById("sim-viewport");
  return Boolean(
    document.fullscreenElement ||
    document.webkitFullscreenElement ||
    document.mozFullScreenElement ||
    document.msFullscreenElement ||
    (el && el.classList.contains("is-fullscreen-sim"))
  );
}

function updateFullscreenButtonState() {
  const btn = document.getElementById("btn-fullscreen-drive");
  if (!btn) return;
  const isFs = isSimulatorFullscreen();
  if (isFs) {
    btn.textContent = "✕ Exit Fullscreen (F)";
    btn.classList.add("btn-active-fs");
  } else {
    btn.textContent = "⛶ Fullscreen (F)";
    btn.classList.remove("btn-active-fs");
  }
}

function enterFullscreenSimulator() {
  const el = document.getElementById("sim-viewport");
  if (!el) return;

  const rfs = el.requestFullscreen ||
              el.webkitRequestFullscreen ||
              el.mozRequestFullScreen ||
              el.msRequestFullscreen;

  if (rfs) {
    try {
      const p = rfs.call(el);
      if (p && typeof p.catch === "function") {
        p.catch(() => {
          el.classList.add("is-fullscreen-sim");
          document.body.classList.add("sim-fullscreen-active");
          updateFullscreenButtonState();
        });
      }
    } catch {
      el.classList.add("is-fullscreen-sim");
      document.body.classList.add("sim-fullscreen-active");
      updateFullscreenButtonState();
    }
  } else {
    el.classList.add("is-fullscreen-sim");
    document.body.classList.add("sim-fullscreen-active");
    updateFullscreenButtonState();
  }
  updateFullscreenButtonState();
  el.focus();
}

function exitFullscreenSimulator() {
  const el = document.getElementById("sim-viewport");
  if (el) el.classList.remove("is-fullscreen-sim");
  document.body.classList.remove("sim-fullscreen-active");

  if (document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement) {
    const efs = document.exitFullscreen ||
                document.webkitExitFullscreen ||
                document.mozCancelFullScreen ||
                document.msExitFullscreen;
    if (efs) {
      try {
        const p = efs.call(document);
        if (p && typeof p.catch === "function") p.catch(() => {});
      } catch {}
    }
  }
  updateFullscreenButtonState();
}

function toggleFullscreenSimulator() {
  if (isSimulatorFullscreen()) {
    exitFullscreenSimulator();
  } else {
    enterFullscreenSimulator();
  }
}

function handleSimulatorKey(e) {
  const modal = $("#theme-modal");
  if (!modal || (!modal.open && !modal.hasAttribute("open"))) return;
  if (!simulatorState.theme) return;
  if (!e.target.closest?.("#sim-viewport") || e.target.closest("button, input, select, textarea, a")) return;

  const entryCount = simulatorState.mode === "refind"
    ? Math.min(5, (simulatorState.theme.menu.entries || []).length || 4)
    : simulatorState.theme.menu.entries.length;
  const entriesCount = Math.max(1, entryCount);

  if (e.key === "f" || e.key === "F") {
    if (e.target.tagName !== "INPUT" && e.target.tagName !== "TEXTAREA") {
      e.preventDefault();
      toggleFullscreenSimulator();
      return;
    }
  }

  if (e.key === "Escape") {
    if (isSimulatorFullscreen()) {
      e.preventDefault();
      exitFullscreenSimulator();
      return;
    }
  }

  if (simulatorState.isBooted) return;

  if (e.key === "ArrowDown" || (simulatorState.mode === "refind" && e.key === "ArrowRight")) {
    e.preventDefault();
    stopSimulatorTimer();
    simulatorState.selected = (simulatorState.selected + 1) % entriesCount;
    updateSimulatorScreen();
  } else if (e.key === "ArrowUp" || (simulatorState.mode === "refind" && e.key === "ArrowLeft")) {
    e.preventDefault();
    stopSimulatorTimer();
    simulatorState.selected = (simulatorState.selected - 1 + entriesCount) % entriesCount;
    updateSimulatorScreen();
  } else if (e.key === "Enter") {
    e.preventDefault();
    triggerSimulatorBoot();
  }
}

async function openModal(slug) {
  const theme = state.themes.find((t) => t.slug === slug);
  if (!theme) return;
  const modal = $("#theme-modal");
  $("[data-field=title]", modal).innerHTML = `${escapeHtml(theme.title)} ${statusBadge(theme)}`;
  $("[data-field=layout]", modal).textContent = `${theme.layoutLabel} · ${theme.font}`;
  $("[data-field=tagline]", modal).textContent = theme.tagline;
  const runs = theme.testing?.runs || [];
  $("#theme-evidence").textContent = runs.length
    ? `QEMU captures: ${runs.map(r => `${r.engine} ${r.resolution} (${r.status})`).join(", ")}. Captures require visual review; they do not certify OS boot.`
    : "No recorded QEMU captures yet.";
  if (theme.testing?.notes) $("#theme-evidence").textContent += ` ${theme.testing.notes}`;
  $("#theme-attribution").textContent = `Artwork: ${theme.attribution?.artwork?.note || "Attribution pending"} Fonts: ${theme.attribution?.fonts?.note || "License notices pending"}`;
  $("[data-field=cmd]", modal).textContent = `sudo ./install.sh ${theme.slug}`;

  const refindEl = $("#modal-refind-note", modal);
  const switchEl = $("#engine-switch", modal);
  if (switchEl) {
    switchEl.style.display = theme.refind ? "inline-flex" : "none";
  }
  if (refindEl) {
    if (theme.refind) {
      refindEl.style.display = "block";
      refindEl.innerHTML = `💡 <b>Dual-Engine Theme:</b> Preview <b>GRUB2 Vertical</b> or toggle <b>rEFInd Dock (←→)</b> above to see the native UEFI horizontal icon dock installed by <code>sudo ./install.sh -r ${escapeHtml(theme.slug)}</code>.`;
    } else {
      refindEl.style.display = "none";
      refindEl.innerHTML = "";
    }
  }

  simulatorState.theme = theme;
  simulatorState.selected = theme.menu.selected || 0;
  simulatorState.timerSeconds = 10;
  simulatorState.isBooted = false;
  simulatorState.mode = "grub";

  mountSimulator();
  setSimulatorMode("grub");
  updateFullscreenButtonState();

  if (typeof modal.showModal === "function") modal.showModal();
  else modal.setAttribute("open", "");
  $("#sim-viewport", modal)?.focus({ preventScroll: true });
}

function wireModal() {
  const modal = $("#theme-modal");
  modal.addEventListener("click", (e) => {
    if (e.target === modal || e.target.matches("[data-close]")) {
      exitFullscreenSimulator();
      stopSimulatorTimer();
      if (typeof modal.close === "function") modal.close();
      else modal.removeAttribute("open");
    }
  });
  modal.addEventListener("cancel", (e) => {
    if (isSimulatorFullscreen()) {
      e.preventDefault();
      exitFullscreenSimulator();
    }
  });
  modal.addEventListener("close", () => {
    exitFullscreenSimulator();
    stopSimulatorTimer();
  });
  const driveBtn = $("#btn-fullscreen-drive");
  if (driveBtn) driveBtn.addEventListener("click", toggleFullscreenSimulator);
  $$(".engine-btn", modal).forEach((btn) => {
    btn.addEventListener("click", () => setSimulatorMode(btn.dataset.engine));
  });
  const copyBtn = $("#btn-copy-cmd");
  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      const cmdText = $("[data-field=cmd]", modal)?.textContent || "";
      if (!cmdText) return;
      try {
        await navigator.clipboard.writeText(cmdText);
      } catch {
        const tmp = document.createElement("textarea");
        tmp.value = cmdText;
        tmp.setAttribute("readonly", "");
        tmp.style.position = "fixed";
        tmp.style.opacity = "0";
        document.body.appendChild(tmp);
        tmp.select();
        document.execCommand("copy");
        tmp.remove();
      }
      copyBtn.textContent = "✓ Copied";
      setTimeout(() => { copyBtn.textContent = "Copy"; }, 1400);
    });
  }
  window.addEventListener("keydown", handleSimulatorKey);
  document.addEventListener("fullscreenchange", updateFullscreenButtonState);
  document.addEventListener("webkitfullscreenchange", () => {
    const el = document.getElementById("sim-viewport");
    if (el && document.webkitFullscreenElement === el && !document.fullscreenElement) {
      el.classList.add("is-fullscreen-sim");
    } else if (el && !document.webkitFullscreenElement && !document.fullscreenElement) {
      el.classList.remove("is-fullscreen-sim");
    }
    updateFullscreenButtonState();
  });
  document.addEventListener("mozfullscreenchange", updateFullscreenButtonState);
  document.addEventListener("MSFullscreenChange", updateFullscreenButtonState);
}

function wireSearch() {
  $("#engine-filter").addEventListener("change", e => { state.engine = e.target.value; renderGrid(); });
  $("#preview-resolution").addEventListener("change", e => { state.resolution = e.target.value; updateSimulatorScreen(); });
  const search = $("#search");
  search.addEventListener("input", (e) => { state.query = e.target.value; renderGrid(); });
  search.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && search.value) {
      e.preventDefault();
      search.value = "";
      state.query = "";
      renderGrid();
    }
  });
  window.addEventListener("keydown", (e) => {
    if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
    const modal = $("#theme-modal");
    if (modal && (modal.open || modal.hasAttribute("open"))) return;
    const tag = e.target?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    e.preventDefault();
    search.focus();
  });
}

const heroRotation = { index: 0, timer: null, paused: false };

function renderFeaturedTheme() {
  const featured = state.themes[heroRotation.index];
  if (!featured) return;
  $("#hero-theme-preview").innerHTML = actualPreviewHtml(featured, false, null, 0.62, "hero");
  $("#hero-theme-preview").setAttribute("aria-label", `Open ${featured.title} preview`);
  $(".featured-name").textContent = featured.title;
  $("#featured-position").textContent = `${heroRotation.index + 1} / ${state.themes.length}`;
  // Warm the next background while the current theme stays on screen.
  const next = state.themes[(heroRotation.index + 1) % state.themes.length];
  const image = new Image();
  image.src = `./${encodeURIComponent(next.slug)}/${next.desktopImage.split("/").map(encodeURIComponent).join("/")}`;
}

function scheduleHeroRotation() {
  clearInterval(heroRotation.timer);
  heroRotation.timer = null;
  if (heroRotation.paused || document.hidden || state.themes.length < 2) return;
  heroRotation.timer = setInterval(() => {
    heroRotation.index = (heroRotation.index + 1) % state.themes.length;
    renderFeaturedTheme();
  }, 10000);
}

function updateCtaCount() {
  $("#cta-count").textContent = `Explore ${state.themes.length}`;
  const initial = state.themes.findIndex(t => t.slug === "nimbus");
  heroRotation.index = Math.max(0, initial);
  renderFeaturedTheme();
  $("#hero-theme-preview").addEventListener("click", () => {
    const featured = state.themes[heroRotation.index];
    if (featured) openModal(featured.slug);
  });
  scheduleHeroRotation();
  $("#hero-autoplay-toggle").addEventListener("click", () => {
    heroRotation.paused = !heroRotation.paused;
    $("#hero-autoplay-toggle").textContent = heroRotation.paused ? "Resume slideshow" : "Pause slideshow";
    scheduleHeroRotation();
  });
  document.addEventListener("visibilitychange", scheduleHeroRotation);
}

function wireColorMode() {
  const button = $("#color-mode-toggle");
  const system = matchMedia("(prefers-color-scheme: dark)");
  let preference = null;
  try {
    const saved = localStorage.getItem("grub-color-mode");
    if (saved === "dark" || saved === "light") preference = saved;
  } catch { /* Storage may be unavailable when opened locally. */ }
  const apply = mode => {
    document.documentElement.dataset.colorMode = mode;
    const dark = mode === "dark";
    button.textContent = dark ? "☀ Light mode" : "☾ Dark mode";
    button.setAttribute("aria-label", `Switch to ${dark ? "light" : "dark"} mode`);
    button.setAttribute("aria-pressed", String(dark));
  };
  apply(preference || (system.matches ? "dark" : "light"));
  button.addEventListener("click", () => {
    preference = document.documentElement.dataset.colorMode === "dark" ? "light" : "dark";
    try { localStorage.setItem("grub-color-mode", preference); } catch {}
    apply(preference);
  });
  system.addEventListener("change", event => {
    if (!preference) apply(event.matches ? "dark" : "light");
  });
}

(async function init() {
  wireColorMode();
  wireModal();
  wireSearch();
  try {
    await loadThemes();
    renderTags();
    renderGrid();
    updateCtaCount();
  } catch (error) {
    console.error(error);
    $("#theme-grid").innerHTML = `<p class="loading">Could not load the theme catalog. Serve this directory over HTTP and try again.</p>`;
  }
})();
