/**
 * Timeline visualization: SVG time axis, lanes per Bob, event dots, tooltips.
 */

const BobiverseTimeline = (function () {
  const LANE_HEIGHT = 36;
  const AXIS_HEIGHT = 44;
  const MARGIN_LEFT = 120;
  const MARGIN_RIGHT = 24;
  const DOT_R = 5;
  const BRANCH_STROKE = 'rgba(248, 81, 73, 0.5)';
  const PALETTE = [
    '#79c0ff', '#d2a8ff', '#7ee787', '#ffa657', '#a371f7',
    '#ff7b72', '#bc8cff', '#79d2a8', '#e0b87a', '#6eb5ff',
    '#f0883e', '#56d364', '#db61a2', '#9be9a8', '#f9c74f',
    '#83b6ff', '#c297ff', '#8b949e',
  ];
  const BIRTH_PALETTE = ['#ffd700', '#00ff9f', '#ff69b4', '#00bfff', '#ff8c00'];
  const SPOILER_GRAY = '#8b949e';

  function getBobColor(bob, bobToColor) {
    return (bobToColor && bobToColor[bob]) || PALETTE[PALETTE.length - 1];
  }

  function render(opts) {
    const { container, events, onEventHover, highlightEventId, zoomLevel } = opts || {};
    container.innerHTML = '';
    container.style.width = '';
    container.style.minHeight = '';

    if (!events || events.length === 0) {
      return;
    }

    const zoom = Math.max(0.25, Math.min(3, Number(zoomLevel) || 1));
    const years = events.map((e) => Number(e.year)).filter((n) => !isNaN(n));
    const minYear = Math.min(...years);
    const maxYear = Math.max(...years);
    const yearRange = maxYear - minYear || 1;

    const bobs = [];
    const seen = new Set();
    events.forEach((e) => {
      const b = e.bob || 'Other';
      if (!seen.has(b)) {
        seen.add(b);
        bobs.push(b);
      }
    });
    const minTimeOrder = new Map();
    events.forEach((e, idx) => {
      const b = e.bob || 'Other';
      const t = e.timeOrder != null ? e.timeOrder : idx;
      if (!minTimeOrder.has(b) || minTimeOrder.get(b) > t) minTimeOrder.set(b, t);
    });
    bobs.sort((a, b) => (minTimeOrder.get(a) ?? Infinity) - (minTimeOrder.get(b) ?? Infinity));

    const bobToColor = {};
    bobs.forEach((b, i) => {
      bobToColor[b] = PALETTE[i % PALETTE.length];
    });

    const laneCount = Math.max(bobs.length, 1);
    const minChartWidth = 600;
    const containerWidth = (container.clientWidth || 800) - MARGIN_LEFT - MARGIN_RIGHT;
    const chartWidth = Math.max(minChartWidth, containerWidth, yearRange * 20);
    const chartTotalWidth = chartWidth + MARGIN_RIGHT;
    const height = AXIS_HEIGHT + laneCount * LANE_HEIGHT + 24;
    const chartHeight = height - AXIS_HEIGHT - 24;

    const chartXScale = (year) => ((year - minYear) / yearRange) * chartWidth;
    const bobToLane = {};
    bobs.forEach((b, i) => {
      bobToLane[b] = i;
    });
    const laneCenterY = (laneIndex) => AXIS_HEIGHT + laneIndex * LANE_HEIGHT + LANE_HEIGHT / 2;

    const labelsWrap = document.createElement('div');
    labelsWrap.className = 'timeline-labels';
    const labelsSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    labelsSvg.setAttribute('width', MARGIN_LEFT);
    labelsSvg.setAttribute('height', height);
    labelsSvg.setAttribute('viewBox', '0 0 ' + MARGIN_LEFT + ' ' + height);
    labelsSvg.setAttribute('class', 'timeline-labels-svg');
    labelsSvg.style.transformOrigin = '0 0';
    labelsSvg.style.transform = 'scale(' + zoom + ')';
    bobs.forEach((bob, i) => {
      const laneY = laneCenterY(i);
      const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      label.setAttribute('x', MARGIN_LEFT - 8);
      label.setAttribute('y', laneY + 4);
      label.setAttribute('text-anchor', 'end');
      label.setAttribute('fill', getBobColor(bob, bobToColor));
      label.setAttribute('font-size', '11');
      label.textContent = bob;
      labelsSvg.appendChild(label);
    });
    labelsWrap.appendChild(labelsSvg);
    labelsWrap.style.width = (MARGIN_LEFT * zoom) + 'px';

    const chartWrap = document.createElement('div');
    chartWrap.className = 'timeline-chart-wrap';
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', chartTotalWidth);
    svg.setAttribute('height', height);
    svg.setAttribute('viewBox', '0 0 ' + chartTotalWidth + ' ' + height);
    svg.setAttribute('class', 'timeline-svg');
    svg.style.transformOrigin = '0 0';
    svg.style.transform = 'scale(' + zoom + ')';

    let tooltip = document.getElementById('bobiverse-tooltip');
    if (!tooltip) {
      tooltip = document.createElement('div');
      tooltip.id = 'bobiverse-tooltip';
      tooltip.className = 'tooltip hidden';
      tooltip.setAttribute('aria-hidden', 'true');
      document.body.appendChild(tooltip);
    }
    tooltip.classList.add('hidden');

    function showTooltip(ev, x, y) {
      if (ev.spoilerMasked) {
        tooltip.innerHTML = '<div class="tooltip-line"><strong>Event:</strong> ???</div>';
        tooltip.classList.remove('hidden');
        positionTooltip(x, y);
        if (onEventHover) onEventHover(ev, true);
        return;
      }
      const lines = [];
      if (ev.description) lines.push('<div class="tooltip-line"><strong>Event:</strong> ' + escapeHtml(ev.description) + (ev.death ? ' (death)' : '') + '</div>');
      if (ev.bob) lines.push('<div class="tooltip-line"><strong>Bob:</strong> ' + escapeHtml(ev.bob) + '</div>');
      const timeStr = ev.year != null ? (ev.month ? ev.year + ', Month ' + ev.month : String(ev.year)) : '';
      if (timeStr) lines.push('<div class="tooltip-line"><strong>Time:</strong> ' + escapeHtml(timeStr) + '</div>');
      if (ev.system) lines.push('<div class="tooltip-line"><strong>Star system:</strong> ' + escapeHtml(ev.system) + '</div>');
      tooltip.innerHTML = lines.length ? lines.join('') : '<div class="tooltip-line">—</div>';
      tooltip.classList.remove('hidden');
      positionTooltip(x, y);
      if (onEventHover) onEventHover(ev, true);
    }

    function positionTooltip(x, y) {
      const pad = 12;
      const margin = 8;
      const spaceFromRight = window.innerWidth - x;
      let left = x + pad;
      let top = y + pad;
      tooltip.style.left = left + 'px';
      tooltip.style.top = top + 'px';
      requestAnimationFrame(function () {
        const rect = tooltip.getBoundingClientRect();
        if (spaceFromRight <= 250) {
          left = Math.max(margin, x - rect.width - pad);
        } else if (rect.right > window.innerWidth - margin) {
          left = Math.max(margin, window.innerWidth - rect.width - margin);
        }
        if (rect.bottom > window.innerHeight - margin) top = window.innerHeight - rect.height - margin;
        if (rect.left < margin) left = margin;
        if (rect.top < margin) top = margin;
        tooltip.style.left = left + 'px';
        tooltip.style.top = top + 'px';
      });
    }

    function hideTooltip() {
      tooltip.classList.add('hidden');
      if (onEventHover) onEventHover(null, false);
    }

    function escapeHtml(s) {
      const div = document.createElement('div');
      div.textContent = s;
      return div.innerHTML;
    }

    const axisG = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    const axisY = AXIS_HEIGHT - 8;
    const axisLine = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    axisLine.setAttribute('x1', 0);
    axisLine.setAttribute('y1', axisY);
    axisLine.setAttribute('x2', chartWidth);
    axisLine.setAttribute('y2', axisY);
    axisLine.setAttribute('stroke', '#f0c674');
    axisLine.setAttribute('stroke-width', '2');
    axisG.appendChild(axisLine);

    const step = yearRange <= 20 ? 1 : yearRange <= 50 ? 5 : yearRange <= 100 ? 10 : 20;
    for (let y = minYear; y <= maxYear; y += step) {
      const x = chartXScale(y);
      const tick = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      tick.setAttribute('x1', x);
      tick.setAttribute('y1', axisY);
      tick.setAttribute('x2', x);
      tick.setAttribute('y2', axisY + 6);
      tick.setAttribute('stroke', '#f0c674');
      tick.setAttribute('stroke-width', '1');
      axisG.appendChild(tick);
      const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      label.setAttribute('x', x);
      label.setAttribute('y', axisY - 4);
      label.setAttribute('text-anchor', 'middle');
      label.setAttribute('fill', '#e6edf3');
      label.setAttribute('font-size', '11');
      label.textContent = y;
      axisG.appendChild(label);
    }
    svg.appendChild(axisG);

    bobs.forEach((bob, i) => {
      const laneY = laneCenterY(i);
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', 0);
      line.setAttribute('y1', laneY);
      line.setAttribute('x2', chartWidth);
      line.setAttribute('y2', laneY);
      line.setAttribute('stroke', '#30363d');
      line.setAttribute('stroke-width', '1');
      line.setAttribute('stroke-dasharray', '4 2');
      svg.appendChild(line);
    });

    const polylineG = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    polylineG.setAttribute('class', 'bob-polylines');
    bobs.forEach((bob) => {
      const bobEvents = events.filter((e) => (e.bob || 'Other') === bob).sort((a, b) => (a.timeOrder != null ? a.timeOrder : 0) - (b.timeOrder != null ? b.timeOrder : 0));
      if (bobEvents.length === 0) return;
      const laneY = laneCenterY(bobToLane[bob]);
      let runMasked = bobEvents[0].spoilerMasked;
      let runPoints = [];
      function flushRun() {
        if (runPoints.length < 2) return;
        const poly = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
        poly.setAttribute('points', runPoints.join(' '));
        poly.setAttribute('fill', 'none');
        poly.setAttribute('stroke', runMasked ? SPOILER_GRAY : getBobColor(bob, bobToColor));
        poly.setAttribute('stroke-width', '2');
        poly.setAttribute('stroke-linecap', 'round');
        poly.setAttribute('stroke-linejoin', 'round');
        if (runMasked) poly.setAttribute('stroke-dasharray', '4 3');
        polylineG.appendChild(poly);
      }
      bobEvents.forEach((e) => {
        const pt = `${chartXScale(e.year)},${laneY}`;
        if (e.spoilerMasked === runMasked) {
          runPoints.push(pt);
        } else {
          flushRun();
          runMasked = e.spoilerMasked;
          const lastPt = runPoints[runPoints.length - 1];
          runPoints = lastPt ? [lastPt, pt] : [pt];
        }
      });
      flushRun();
    });
    svg.appendChild(polylineG);

    const birthEventToIndex = new Map();
    let birthIndex = 0;
    events.forEach((ev) => {
      if (ev.replicants && ev.replicants.length > 1) birthEventToIndex.set(ev.id, birthIndex++);
    });

    const branchG = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    branchG.setAttribute('class', 'branch-lines');
    events.forEach((ev) => {
      const reps = ev.replicants || [];
      if (reps.length <= 1) return;
      const sourceLane = bobToLane[ev.bob || 'Other'];
      if (sourceLane == null) return;
      const x1 = chartXScale(ev.year);
      const y1 = laneCenterY(sourceLane);
      const evTimeOrder = ev.timeOrder != null ? ev.timeOrder : 0;
      reps.forEach((name) => {
        if (name === (ev.bob || 'Other')) return;
        const nextEv = events.find((e) => e.bob === name && (e.timeOrder != null ? e.timeOrder : 0) > evTimeOrder);
        if (!nextEv) return;
        const toLane = bobToLane[nextEv.bob];
        if (toLane == null) return;
        const x2 = chartXScale(nextEv.year);
        const y2 = laneCenterY(toLane);
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        line.setAttribute('x1', x1);
        line.setAttribute('y1', y1);
        line.setAttribute('x2', x2);
        line.setAttribute('y2', y2);
        const masked = ev.spoilerMasked || nextEv.spoilerMasked;
        line.setAttribute('stroke', masked ? SPOILER_GRAY : BRANCH_STROKE);
        line.setAttribute('stroke-width', '1.5');
        if (masked) line.setAttribute('stroke-dasharray', '4 3');
        branchG.appendChild(line);
      });
    });
    svg.appendChild(branchG);

    function addDeathMarker(parent, cx, cy, r) {
      const n = 12;
      const pts = [];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 - Math.PI / 2;
        const radius = i % 2 === 0 ? r : r * 0.45;
        pts.push(cx + radius * Math.cos(a) + ',' + (cy + radius * Math.sin(a)));
      }
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', 'M' + pts.join(' L') + ' Z');
      path.setAttribute('fill', '#e53935');
      path.setAttribute('stroke', '#b71c1c');
      path.setAttribute('stroke-width', '1');
      path.setAttribute('class', 'event-dot event-death');
      return path;
    }

    events.forEach((ev) => {
      const laneIndex = bobToLane[ev.bob || 'Other'];
      if (laneIndex == null) return;
      const x = chartXScale(ev.year);
      const y = laneCenterY(laneIndex);
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.setAttribute('class', 'event-marker');
      g.dataset.eventId = ev.id;

      let shape;
      if (ev.spoilerMasked) {
        const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        circle.setAttribute('cx', x);
        circle.setAttribute('cy', y);
        circle.setAttribute('r', DOT_R);
        circle.setAttribute('fill', SPOILER_GRAY);
        circle.setAttribute('class', 'event-dot event-dot-spoiler');
        shape = circle;
      } else if (ev.death === true || ev.death === 'true') {
        shape = addDeathMarker(g, x, y, DOT_R);
      } else {
        const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        circle.setAttribute('cx', x);
        circle.setAttribute('cy', y);
        circle.setAttribute('r', DOT_R);
        const fillColor = birthEventToIndex.has(ev.id)
          ? BIRTH_PALETTE[birthEventToIndex.get(ev.id) % BIRTH_PALETTE.length]
          : getBobColor(ev.bob, bobToColor);
        circle.setAttribute('fill', fillColor);
        circle.setAttribute('class', 'event-dot');
        shape = circle;
      }
      if (highlightEventId != null && ev.id === highlightEventId) {
        shape.classList.add('highlight');
      }

      shape.addEventListener('mouseenter', (e) => {
        showTooltip(ev, e.clientX, e.clientY);
        shape.classList.add('highlight');
      });
      shape.addEventListener('mousemove', (e) => {
        positionTooltip(e.clientX, e.clientY);
      });
      shape.addEventListener('mouseleave', () => {
        if (ev.id !== highlightEventId) {
          hideTooltip();
          shape.classList.remove('highlight');
        }
      });

      g.appendChild(shape);
      svg.appendChild(g);
    });

    container.appendChild(labelsWrap);
    chartWrap.appendChild(svg);
    container.appendChild(chartWrap);
    chartWrap.style.width = (chartTotalWidth * zoom) + 'px';
    chartWrap.style.minHeight = (height * zoom) + 'px';

    if (highlightEventId != null) {
      const ev = events.find((e) => e.id === highlightEventId);
      if (ev) {
        const x = chartXScale(ev.year);
        chartWrap.scrollLeft = Math.max(0, x * zoom - chartWrap.clientWidth / 2);
        const markerEl = chartWrap.querySelector('.event-marker[data-event-id="' + String(highlightEventId) + '"]');
        if (markerEl) {
          const rect = markerEl.getBoundingClientRect();
          showTooltip(ev, rect.left + rect.width / 2, rect.top);
        }
      }
    }

    return { bobToColor };
  }

  return { render };
})();
