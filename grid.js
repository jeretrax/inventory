'use strict';
// Only column display preferences are stored here. Inventory data stays on the server.
document.querySelectorAll('.table-wrap table').forEach(table => {
  const header = table.tHead?.rows[0];
  if (!header || header.cells.length < 2) return;
  const columns = [...header.cells].map((cell, i) => ({
    id: cell.dataset.column || (i === 0 ? 'record' : 'column-' + i),
    label: cell.textContent.trim().replace(/\s*[↑↓]$/, ''),
    cell,
    width: i === 0 ? 156 : Math.max(100, Math.min(250, cell.textContent.trim().length * 7 + 36))
  }));
  const known = new Map(columns.map(c => [c.id, c]));
  const defaults = columns.map(c => c.id);
  const rowCells = [...table.tBodies].flatMap(body => [...body.rows]).map(row => {
    if (row.cells.length === 1 && row.cells[0].colSpan > 1) return {row, empty: row.cells[0]};
    return {row, cells: new Map([...row.cells].map((cell, i) => [columns[i].id, cell]))};
  });
  const key = 'inventory-grid-v1:' + location.pathname.replace(/\/$/, '/hardware') + ':' + (table.getAttribute('aria-label') || 'billing');
  let saved;
  try { saved = JSON.parse(localStorage.getItem(key) || 'null'); } catch {}
  const savedOrder = Array.isArray(saved?.order) ? saved.order : [];
  const newFront = columns.filter(c => c.cell.hasAttribute('data-grid-front') && !savedOrder.includes(c.id)).map(c => c.id);
  const optional = columns.filter(c => c.cell.hasAttribute('data-grid-optional')).map(c => c.id);
  let order = ['record', ...new Set([...newFront, ...savedOrder, ...defaults].filter(id => known.has(id) && id !== 'record'))];
  let hidden = new Set([...(Array.isArray(saved?.hidden) ? saved.hidden : []), ...optional.filter(id => !savedOrder.includes(id))].filter(id => known.has(id) && id !== 'record'));
  const widths = Object.fromEntries(columns.map(c => [c.id, Number.isFinite(saved?.widths?.[c.id]) ? Math.max(64, Math.min(600, saved.widths[c.id])) : c.width]));
  const colgroup = document.createElement('colgroup');
  for (const c of columns) { c.col = document.createElement('col'); colgroup.append(c.col); }
  table.prepend(colgroup);
  table.classList.add('grid-ready');
  const tools = document.createElement('div'); tools.className = 'grid-tools';
  const chooser = document.createElement('details'); chooser.className = 'field-chooser';
  const summary = document.createElement('summary'); summary.className = 'button';
  const menu = document.createElement('div'); menu.className = 'field-menu';
  const actions = document.createElement('div'); actions.className = 'field-actions';
  const list = document.createElement('div');
  const live = document.createElement('span'); live.className = 'grid-announcement'; live.setAttribute('role', 'status');
  chooser.append(summary, menu); menu.append(actions, list); tools.append(chooser, live);
  table.closest('.table-wrap').before(tools);
  function announce(text) { live.textContent = text; }
  function persist() {
    try { localStorage.setItem(key, JSON.stringify({order, hidden: [...hidden], widths})); }
    catch { announce('Layout updated. Browser storage is unavailable, so it will reset when you leave this page.'); }
  }
  function applyWidths() {
    for (const c of columns) { c.col.style.width = widths[c.id] + 'px'; c.col.hidden = hidden.has(c.id); c.handle?.setAttribute('aria-valuenow', String(Math.round(widths[c.id]))); }
    table.style.width = order.filter(id => !hidden.has(id)).reduce((sum, id) => sum + widths[id], 0) + 'px';
  }
  function render() {
    for (const id of order) {
      const c = known.get(id); header.append(c.cell); colgroup.append(c.col); c.cell.hidden = hidden.has(id);
      for (const item of rowCells) {
        if (item.empty) item.empty.colSpan = order.length - hidden.size;
        else { const cell = item.cells.get(id); cell.hidden = hidden.has(id); item.row.append(cell); }
      }
    }
    applyWidths();
    summary.textContent = 'Fields (' + (order.length - hidden.size) + '/' + order.length + ')';
    list.replaceChildren();
    for (const id of order.filter(id => id !== 'record')) {
      const c = known.get(id), item = document.createElement('div'); item.className = 'field-option';
      const label = document.createElement('label'), checkbox = document.createElement('input'); checkbox.type = 'checkbox'; checkbox.checked = !hidden.has(id);
      checkbox.addEventListener('change', () => {
        if (checkbox.checked) hidden.delete(id); else hidden.add(id);
        render(); persist();
        list.querySelector('[data-field="' + id + '"] input')?.focus();
      });
      item.dataset.field = id; label.append(checkbox, document.createTextNode(c.label)); item.append(label);
      for (const [delta, symbol, direction] of [[-1, '←', 'left'], [1, '→', 'right']]) {
        const button = document.createElement('button'); button.type = 'button'; button.textContent = symbol; button.setAttribute('aria-label', 'Move ' + c.label + ' ' + direction);
        button.disabled = delta < 0 ? order.indexOf(id) === 1 : order.indexOf(id) === order.length - 1;
        button.addEventListener('click', () => { move(id, order.indexOf(id) + delta); list.querySelector('[data-field="' + id + '"] button')?.focus(); });
        item.append(button);
      }
      list.append(item);
    }
  }
  function move(id, index) {
    if (id === 'record') return;
    order.splice(order.indexOf(id), 1); order.splice(Math.max(1, Math.min(order.length, index)), 0, id);
    render(); persist(); announce(known.get(id).label + ' moved to column ' + (order.indexOf(id) + 1));
  }
  function action(label, fn) { const button = document.createElement('button'); button.type = 'button'; button.className = 'button'; button.textContent = label; button.addEventListener('click', fn); actions.append(button); }
  action('Show all', () => { hidden.clear(); render(); persist(); });
  action('Reset layout', () => { order = [...defaults]; hidden = new Set(optional); for (const c of columns) widths[c.id] = c.width; render(); persist(); announce('Default column layout restored.'); });
  for (const c of columns) {
    const th = c.cell;
    th.dataset.column = c.id;
    const link = th.querySelector('a'); if (link) link.draggable = false;
    if (c.id !== 'record') {
      th.dataset.reorderable = 'true';
      th.draggable = false;
      let ignoreClick = false;
      th.addEventListener('click', event => {
        if (ignoreClick) { event.preventDefault(); event.stopPropagation(); }
      }, true);
      th.addEventListener('pointerdown', event => {
        if (event.button !== 0 || event.target.closest('.column-resize')) return;
        const startX = event.clientX, startY = event.clientY, pointerId = event.pointerId;
        let moving = false, target = null;
        const wrap = table.closest('.table-wrap');
        function clearMarks() { columns.forEach(c => c.cell.classList.remove('drag-over')); }
        function track(event) {
          if (event.pointerId !== pointerId) return;
          if (!moving && Math.hypot(event.clientX - startX, event.clientY - startY) < 8) return;
          if (!moving) { moving = true; th.setPointerCapture(pointerId); th.classList.add('dragging'); }
          event.preventDefault();
          const bounds = wrap.getBoundingClientRect();
          if (event.clientX > bounds.right - 25) wrap.scrollLeft += 14;
          if (event.clientX < bounds.left + 25) wrap.scrollLeft -= 14;
          const hit = document.elementFromPoint(event.clientX, event.clientY)?.closest('th[data-reorderable]');
          clearMarks();
          target = hit && header.contains(hit) && hit !== th ? hit.dataset.column : null;
          if (target) known.get(target).cell.classList.add('drag-over');
        }
        function finish(event) {
          if (event.pointerId !== pointerId) return;
          document.removeEventListener('pointermove', track);
          document.removeEventListener('pointerup', finish);
          document.removeEventListener('pointercancel', finish);
          th.classList.remove('dragging'); clearMarks();
          if (moving) {
            ignoreClick = true;
            setTimeout(() => { ignoreClick = false; }, 300);
            if (event.type !== 'pointercancel' && target) move(c.id, order.indexOf(target));
          }
        }
        document.addEventListener('pointermove', track, {passive:false});
        document.addEventListener('pointerup', finish);
        document.addEventListener('pointercancel', finish);
      });
      th.addEventListener('keydown', event => {
        if (event.altKey && ['ArrowLeft','ArrowRight'].includes(event.key) && !event.target.closest('.column-resize')) { event.preventDefault(); move(c.id, order.indexOf(c.id) + (event.key === 'ArrowLeft' ? -1 : 1)); link?.focus(); }
      });
    }
    const handle = document.createElement('span'); c.handle = handle; handle.className = 'column-resize'; handle.tabIndex = 0;
    handle.setAttribute('role', 'separator'); handle.setAttribute('aria-orientation', 'vertical'); handle.setAttribute('aria-label', 'Resize ' + c.label); handle.setAttribute('aria-valuemin', '64'); handle.setAttribute('aria-valuemax', '600');
    handle.title = 'Drag to resize; use left/right arrows for 10 px steps';
    handle.addEventListener('click', event => { event.preventDefault(); event.stopPropagation(); });
    handle.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      event.preventDefault(); event.stopPropagation();
      const start = event.clientX, width = widths[c.id];
      th.draggable = false; handle.setPointerCapture(event.pointerId); document.body.classList.add('resizing');
      function resize(event) { widths[c.id] = Math.max(64, Math.min(600, Math.round(width + event.clientX - start))); applyWidths(); }
      function done() { handle.removeEventListener('pointermove', resize); handle.removeEventListener('pointerup', done); handle.removeEventListener('pointercancel', done); document.body.classList.remove('resizing'); th.draggable = false; persist(); }
      handle.addEventListener('pointermove', resize); handle.addEventListener('pointerup', done); handle.addEventListener('pointercancel', done);
    });
    handle.addEventListener('keydown', event => {
      if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
      event.preventDefault(); event.stopPropagation(); widths[c.id] = Math.max(64, Math.min(600, widths[c.id] + (event.key === 'ArrowLeft' ? -10 : 10))); applyWidths(); persist();
    });
    th.append(handle);
  }
  document.addEventListener('click', event => { if (!chooser.contains(event.target)) chooser.open = false; });
  chooser.addEventListener('keydown', event => { if (event.key === 'Escape') { chooser.open = false; summary.focus(); } });
  render();
});
