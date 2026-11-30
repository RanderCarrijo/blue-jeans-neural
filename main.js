const { ItemView, Plugin } = require('obsidian');

const VIEW = 'blue-jeans-neural';
const TAU = 2 * Math.PI;
const LIMIT = 750;
const EDGE_LIMIT = 3000;

module.exports = class BlueJeansNeural extends Plugin {
  onload() {
    this.registerView(VIEW, leaf => new NeuralView(leaf, this.manifest.version));
    const open = async () => {
      const workspace = this.app.workspace;
      let leaf = workspace.getLeavesOfType(VIEW)[0];
      if (!leaf) {
        leaf = workspace.getLeaf('tab');
        await leaf.setViewState({ type: VIEW, active: true });
      }
      await workspace.revealLeaf(leaf);
    };
    this.addRibbonIcon('network', 'Abrir gráfico neural', open);
    this.addCommand({ id: 'open', name: 'Abrir gráfico neural', callback: open });
  }

  onunload() {
    this.app.workspace.detachLeavesOfType(VIEW);
  }
};

class NeuralView extends ItemView {
  constructor(leaf, version) {
    super(leaf);
    this.version = version;
    this.neural = false;
    this.zoom = 1;
    this.pan = { x: 0, y: 0 };
    this.nodes = [];
    this.edges = [];
    this.elapsed = 0;
  }

  getViewType() { return VIEW; }
  getDisplayText() { return 'Gráfico neural'; }
  getIcon() { return 'network'; }

  async onOpen() {
    this.contentEl.empty();
    this.contentEl.addClass('blue-jeans-neural');
    const toolbar = this.contentEl.createDiv('bjn-toolbar');
    const toggle = toolbar.createEl('button', { text: 'Modo neural', attr: { 'aria-pressed': 'false' } });
    const status = toolbar.createSpan({ attr: { 'aria-live': 'polite' } });
    toolbar.createSpan({ cls: 'bjn-version', text: this.version });
    const stage = this.contentEl.createDiv('bjn-stage');
    const canvas = stage.createEl('canvas', { attr: { 'aria-label': 'Gráfico de conexões entre notas' } });
    const empty = stage.createDiv({ cls: 'bjn-empty', text: 'Nenhuma nota para exibir.' });
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.win = canvas.ownerDocument.defaultView;
    this.motion = this.win.matchMedia('(prefers-reduced-motion: reduce)');
    if (!this.ctx) {
      empty.textContent = 'O gráfico não pôde ser desenhado neste dispositivo.';
      toggle.disabled = true;
      return;
    }

    const sync = () => {
      this.rebuild();
      empty.hidden = this.nodes.length > 0;
      status.textContent = this.summary();
      canvas.title = 'Arraste para mover · role para ampliar · clique em uma nota para abrir';
      this.refresh();
    };
    this.registerDomEvent(toggle, 'click', () => {
      this.neural = !this.neural;
      this.elapsed = 0;
      toggle.setAttribute('aria-pressed', String(this.neural));
      status.textContent = this.summary();
      this.refresh();
    });
    this.registerDomEvent(this.motion, 'change', () => {
      status.textContent = this.summary();
      this.refresh();
    });
    this.registerDomEvent(canvas.ownerDocument, 'visibilitychange', () => this.refresh());
    this.registerEvent(this.app.workspace.on('css-change', () => this.refresh()));
    const resize = new this.win.ResizeObserver(() => this.refresh());
    resize.observe(stage);
    this.register(() => resize.disconnect());

    let pending;
    const queue = () => {
      this.win.clearTimeout(pending);
      pending = this.win.setTimeout(sync, 100);
    };
    this.register(() => this.win.clearTimeout(pending));
    this.registerEvent(this.app.metadataCache.on('resolved', queue));
    for (const event of ['create', 'delete', 'rename']) {
      this.registerEvent(this.app.vault.on(event, queue));
    }
    this.bindPointer();
    sync();
  }

  async onClose() { this.stop(); }

  summary() {
    const shown = this.total > this.nodes.length ? ' de ' + this.total : '';
    const reduced = this.neural && this.motion.matches ? ' · movimento reduzido' : '';
    return this.nodes.length + shown + ' notas · ' + this.edges.length + ' conexões' + reduced;
  }

  rebuild() {
    const files = this.app.vault.getMarkdownFiles();
    const links = this.app.metadataCache.resolvedLinks;
    const all = new Map(files.map(file => [file.path, { file, neighbors: new Set() }]));
    for (const [path, targets] of Object.entries(links)) {
      const from = all.get(path);
      if (!from) continue;
      for (const target of Object.keys(targets)) {
        const to = all.get(target);
        if (!to || to === from) continue;
        from.neighbors.add(to);
        to.neighbors.add(from);
      }
    }
    this.total = files.length;
    this.hover = undefined;
    this.nodes = [...all.values()].sort((a, b) =>
      b.neighbors.size - a.neighbors.size || a.file.path.localeCompare(b.file.path)).slice(0, LIMIT);

    const hubs = this.nodes.slice(0, Math.min(12, Math.ceil(Math.sqrt(this.nodes.length / 4))));
    const hubSet = new Set(hubs);
    const cluster = new Map(hubs.map(hub => [hub, []]));
    hubs.forEach((hub, index) => {
      const angle = (index - 1) / Math.max(1, hubs.length - 1) * TAU - Math.PI / 2;
      hub.x = index ? Math.cos(angle) * .68 : 0;
      hub.y = index ? Math.sin(angle) * .68 : 0;
    });
    this.nodes.slice(hubs.length).forEach((node, index) => {
      const hub = hubs.find(candidate => node.neighbors.has(candidate)) ?? hubs[index % hubs.length];
      cluster.get(hub).push(node);
    });
    for (const [hub, members] of cluster) {
      const spread = Math.min(.31, .12 + Math.sqrt(members.length) * .019);
      members.forEach((node, index) => {
        const angle = index * 2.39996323;
        const radius = spread * Math.sqrt((index + 1) / members.length);
        node.x = hub.x + Math.cos(angle) * radius;
        node.y = hub.y + Math.sin(angle) * radius;
      });
    }
    const rank = new Map(this.nodes.map((node, index) => [node, index]));
    this.edges = [];
    for (const [from, index] of rank) {
      for (const to of from.neighbors) {
        if (rank.has(to) && rank.get(to) > index) this.edges.push([from, to]);
        if (this.edges.length === EDGE_LIMIT) break;
      }
      if (this.edges.length === EDGE_LIMIT) break;
    }
    this.labels = [...hubSet, ...this.nodes.slice(hubs.length, hubs.length + 20)];
  }

  stop() {
    if (this.frame !== undefined) this.win.cancelAnimationFrame(this.frame);
    this.frame = undefined;
  }

  refresh() {
    this.stop();
    if (!this.ctx || !this.win) return;
    const { width, height } = this.canvas.getBoundingClientRect();
    if (!width || !height) return;
    const dpr = Math.min(this.win.devicePixelRatio || 1, 2);
    const pixelWidth = Math.round(width * dpr);
    const pixelHeight = Math.round(height * dpr);
    if (this.canvas.width !== pixelWidth) this.canvas.width = pixelWidth;
    if (this.canvas.height !== pixelHeight) this.canvas.height = pixelHeight;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.width = width;
    this.height = height;
    const css = this.win.getComputedStyle(this.contentEl);
    const color = name => css.getPropertyValue('--bjn-' + name).trim();
    this.colors = Object.fromEntries(['background', 'field', 'node', 'edge', 'pulse', 'label'].map(name => [name, color(name)]));
    this.render();
    if (!this.neural || this.motion.matches || this.canvas.ownerDocument.hidden || !this.nodes.length) return;
    let last = this.win.performance.now();
    const tick = now => {
      if (now - last >= 30) {
        this.elapsed += Math.min(now - last, 100);
        last = now;
        this.render();
      }
      this.frame = this.win.requestAnimationFrame(tick);
    };
    this.frame = this.win.requestAnimationFrame(tick);
  }

  render() {
    const { ctx, width, height, colors } = this;
    const scale = Math.min(width, height) * .47 * this.zoom;
    const running = this.neural && !this.motion.matches;
    const t = running ? this.elapsed / 1000 : 0;
    ctx.clearRect(0, 0, width, height);
    const bg = ctx.createRadialGradient(width * .48, height * .48, 0, width * .48, height * .48, Math.max(width, height) * .65);
    bg.addColorStop(0, colors.field);
    bg.addColorStop(1, colors.background);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    for (const [i, node] of this.nodes.entries()) {
      const orbit = t ? 2.4 : 0;
      const angle = t * (.45 + i % 4 * .08) + i;
      node.px = width / 2 + this.pan.x + node.x * scale + Math.cos(angle) * orbit;
      node.py = height / 2 + this.pan.y + node.y * scale + Math.sin(angle) * orbit;
      node.radius = Math.min(9, 2.4 + Math.sqrt(node.neighbors.size) * .72);
    }
    ctx.beginPath();
    for (const [a, b] of this.edges) {
      ctx.moveTo(a.px, a.py);
      ctx.lineTo(b.px, b.py);
    }
    ctx.lineWidth = .85;
    ctx.strokeStyle = colors.edge;
    ctx.stroke();

    if (running) {
      const stride = Math.max(1, Math.ceil(this.edges.length / 96));
      for (let i = 0; i < this.edges.length; i += stride) {
        const [a, b] = this.edges[i];
        const phase = (t * .49 + i * .61803399) % 1;
        const tail = Math.max(0, phase - .15);
        const x = a.px + (b.px - a.px) * phase;
        const y = a.py + (b.py - a.py) * phase;
        const tx = a.px + (b.px - a.px) * tail;
        const ty = a.py + (b.py - a.py) * tail;
        if (Math.hypot(x - tx, y - ty) < .5) continue;
        const trail = ctx.createLinearGradient(tx, ty, x, y);
        trail.addColorStop(0, 'transparent');
        trail.addColorStop(1, colors.pulse);
        ctx.strokeStyle = trail;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.fillStyle = colors.pulse;
        ctx.beginPath();
        ctx.arc(x, y, 1.8, 0, TAU);
        ctx.fill();
      }
    }

    for (const node of this.nodes) {
      if (node.radius > 4 || node === this.hover) {
        ctx.fillStyle = colors.node;
        ctx.globalAlpha = .17;
        ctx.beginPath();
        ctx.arc(node.px, node.py, node.radius + 4, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = node === this.hover ? colors.pulse : colors.node;
      ctx.beginPath();
      ctx.arc(node.px, node.py, node.radius, 0, TAU);
      ctx.fill();
    }
    ctx.font = '600 12px system-ui';
    ctx.textBaseline = 'middle';
    const occupied = [];
    const drawLabel = (node, alpha) => {
      const x = node.px + node.radius + 6;
      const y = node.py;
      const label = node.file.basename;
      const w = Math.min(ctx.measureText(label).width, 180);
      if (x < 0 || x + w > width || y < 9 || y > height - 9) return;
      if (occupied.some(box => x < box.x + box.w && x + w > box.x && Math.abs(y - box.y) < 16)) return;
      occupied.push({ x, y, w });
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = colors.background;
      ctx.fillStyle = colors.label;
      ctx.strokeText(label, x, y, 180);
      ctx.fillText(label, x, y, 180);
      ctx.globalAlpha = 1;
    };
    if (this.hover) drawLabel(this.hover, 1);
    if (this.neural) this.labels.forEach((node, i) => {
      if (node === this.hover) return;
      const cycle = (t - i * .42 + 14) % 14;
      const alpha = running ? Math.min(1, cycle / .85, (5.8 - cycle) / 1.2) : i < 10 ? 1 : 0;
      if (alpha > .06) drawLabel(node, alpha);
    });
  }

  bindPointer() {
    const canvas = this.canvas;
    let drag;
    const nearest = (x, y) => {
      let found;
      let distance = 12;
      for (const node of this.nodes) {
        const d = Math.hypot(x - node.px, y - node.py);
        if (d < distance) {
          distance = d;
          found = node;
        }
      }
      return found;
    };
    this.registerDomEvent(canvas, 'pointerdown', event => {
      if (event.button !== 0) return;
      drag = { x: event.clientX, y: event.clientY, ...{ panX: this.pan.x, panY: this.pan.y }, moved: false };
      canvas.setPointerCapture(event.pointerId);
    });
    this.registerDomEvent(canvas, 'pointermove', event => {
      if (drag) {
        const dx = event.clientX - drag.x;
        const dy = event.clientY - drag.y;
        drag.moved ||= Math.hypot(dx, dy) > 4;
        if (drag.moved) this.pan = { x: drag.panX + dx, y: drag.panY + dy };
      } else {
        this.hover = nearest(event.offsetX, event.offsetY);
      }
      this.render();
    });
    this.registerDomEvent(canvas, 'pointerup', event => {
      if (!drag) return;
      const node = !drag.moved && nearest(event.offsetX, event.offsetY);
      drag = undefined;
      if (node) void this.app.workspace.getLeaf('tab').openFile(node.file);
    });
    this.registerDomEvent(canvas, 'pointercancel', () => { drag = undefined; });
    this.registerDomEvent(canvas, 'pointerleave', () => { this.hover = undefined; this.render(); });
    this.registerDomEvent(canvas, 'wheel', event => {
      event.preventDefault();
      const before = this.zoom;
      this.zoom = Math.min(5, Math.max(.4, before * Math.exp(-event.deltaY * .001)));
      const ratio = this.zoom / before;
      const x = event.offsetX - this.width / 2;
      const y = event.offsetY - this.height / 2;
      this.pan = { x: x - (x - this.pan.x) * ratio, y: y - (y - this.pan.y) * ratio };
      this.render();
    }, { passive: false });
  }
}
