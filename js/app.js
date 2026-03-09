/**
 * Init: load data, wire controls, render timeline and event list.
 */

(function () {
  const bookCheckboxes = document.getElementById('book-checkboxes');
  const filterToggle = document.getElementById('filter-toggle');
  const controlsPanel = document.getElementById('controls-panel');
  const filterBob = document.getElementById('filter-bob');
  const filterYear = document.getElementById('filter-year');
  const filterSystem = document.getElementById('filter-system');
  const chapterSelect = document.getElementById('chapter-select');
  const eventList = document.getElementById('event-list');
  const noEventsMsg = document.getElementById('no-events-msg');
  const noTimelineMsg = document.getElementById('no-timeline-msg');
  const timelineViz = document.getElementById('timeline-viz');
  const zoomControls = document.getElementById('zoom-controls');
  const zoomInBtn = document.getElementById('zoom-in');
  const zoomOutBtn = document.getElementById('zoom-out');
  const zoomLabel = document.getElementById('zoom-label');
  const eventListPane = document.getElementById('event-list-pane');
  const eventsToggle = document.getElementById('events-toggle');

  let selectedEventId = null;
  let zoomLevel = 1;

  function getScrollTarget() {
    return timelineViz && timelineViz.querySelector('.timeline-chart-wrap') || (timelineViz && timelineViz.parentElement);
  }

  function getBookParam() {
    if (!bookCheckboxes) return [1];
    const inputs = bookCheckboxes.querySelectorAll('input[data-book]:checked');
    const books = Array.from(inputs).map((el) => parseInt(el.dataset.book, 10)).filter((n) => !isNaN(n));
    return books.length ? books : [1];
  }

  function getSelectedBooksArray() {
    const param = getBookParam();
    if (param === 'all') return [1, 2, 3, 4, 5];
    const arr = Array.isArray(param) ? param : [param];
    return [...new Set(arr)].filter((n) => typeof n === 'number' && n >= 1).sort((a, b) => a - b);
  }

  function getLatestSelectedBook() {
    const arr = getSelectedBooksArray();
    return arr.length ? Math.max(...arr) : 1;
  }

  function getSelectedChapterBookOrder() {
    const opt = chapterSelect.options[chapterSelect.selectedIndex];
    return opt ? parseInt(opt.value, 10) : null;
  }

  function getFilterBob() {
    const v = filterBob.value;
    return v || null;
  }

  function getFilterYear() {
    const v = filterYear.value;
    return v || null;
  }

  function getFilterSystem() {
    const v = filterSystem.value;
    return v || null;
  }

  function refreshChapterOptions() {
    const latestBook = getLatestSelectedBook();
    const chapters = BobiverseData.getChapterOptions({
      book: latestBook,
      filterBob: getFilterBob(),
      filterYear: getFilterYear(),
      filterSystem: getFilterSystem(),
    });

    const currentValue = chapterSelect.value;
    const validBookOrders = new Set(chapters.map((ch) => String(ch.bookOrder)));
    if (currentValue && !validBookOrders.has(currentValue)) {
      chapterSelect.value = '';
    }

    chapterSelect.innerHTML = '';
    chapters.forEach((ch) => {
      const opt = document.createElement('option');
      opt.value = ch.bookOrder;
      opt.textContent = `Ch. ${ch.chapter ?? ch.bookOrder} - ${ch.bob || ''} - ${ch.year ?? ''} - ${ch.system || ''}`.trim();
      if (String(ch.bookOrder) === String(currentValue)) opt.selected = true;
      chapterSelect.appendChild(opt);
    });
    if (chapters.length && !chapterSelect.value) {
      chapterSelect.selectedIndex = chapterSelect.options.length - 1;
    }
  }

  function setFilterOptions(sel, options, labelAny, clearIfInvalid) {
    const current = sel.value;
    const validSet = new Set(options.map(String));
    if (clearIfInvalid && current && !validSet.has(current)) {
      sel.value = '';
    }
    const valueToSelect = clearIfInvalid ? (validSet.has(current) ? current : '') : current;
    sel.innerHTML = '';
    const any = document.createElement('option');
    any.value = '';
    any.textContent = labelAny;
    sel.appendChild(any);
    options.forEach((o) => {
      const opt = document.createElement('option');
      opt.value = o;
      opt.textContent = o;
      if (String(o) === String(valueToSelect)) opt.selected = true;
      sel.appendChild(opt);
    });
  }

  function refreshFilterOptions(clearInvalid) {
    if (clearInvalid === undefined) clearInvalid = false;
    const bookParam = getBookParam();
    const upToBookOrder = getSelectedChapterBookOrder();
    const filters = {
      bob: getFilterBob(),
      year: getFilterYear(),
      system: getFilterSystem(),
    };
    const bobs = BobiverseData.getBobOptions(bookParam, upToBookOrder, { year: filters.year, system: filters.system });
    const years = BobiverseData.getYearOptions(bookParam, upToBookOrder, { bob: filters.bob, system: filters.system });
    const systems = BobiverseData.getSystemOptions(bookParam, upToBookOrder, { bob: filters.bob, year: filters.year });

    setFilterOptions(filterBob, bobs, 'Any Bob', clearInvalid);
    setFilterOptions(filterYear, years, 'Any year', clearInvalid);
    setFilterOptions(filterSystem, systems, 'Any system', clearInvalid);
  }

  function buildBookCheckboxes() {
    if (!bookCheckboxes) return;
    const meta = BobiverseData.getMeta();
    const titles = meta.bookTitles || {};
    bookCheckboxes.innerHTML = '';
    for (let b = 1; b <= 5; b++) {
      const label = document.createElement('label');
      label.className = 'checkbox-label';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.dataset.book = String(b);
      input.setAttribute('aria-label', 'Include Book ' + b);
      input.checked = b === 1;
      const text = titles[b] ? `${titles[b]} (Book ${b})` : `Book ${b}`;
      label.appendChild(input);
      label.appendChild(document.createTextNode(' ' + text));
      bookCheckboxes.appendChild(label);
    }
  }

  function render() {
    const selectedBooks = getSelectedBooksArray();
    const minBook = selectedBooks.length ? Math.min(...selectedBooks) : 1;
    const maxBook = selectedBooks.length ? Math.max(...selectedBooks) : 1;
    const middleBooks = [];
    for (let b = minBook + 1; b < maxBook; b++) {
      if (!selectedBooks.includes(b)) middleBooks.push(b);
    }
    const allTimelineBooks = [...new Set([...selectedBooks, ...middleBooks])];
    const upToBookOrder = getSelectedChapterBookOrder();
    const bookParam = allTimelineBooks.length ? allTimelineBooks : [1];
    const events = BobiverseData.getEventsForTimeline({ book: bookParam, upToBookOrder });

    events.forEach((ev) => {
      ev.spoilerMasked = middleBooks.includes(ev.book);
    });

    const hasEvents = events.length > 0;
    const booksWithData = BobiverseData.getBooksWithData();
    const noDataForBook = selectedBooks.length > 0 && !selectedBooks.some((b) => booksWithData.includes(b));
    noEventsMsg.classList.toggle('hidden', hasEvents);
    noEventsMsg.textContent = noDataForBook ? 'No events added yet for this book.' : 'No events in this range.';
    noTimelineMsg.classList.toggle('hidden', hasEvents);
    noTimelineMsg.textContent = noDataForBook ? 'No events added yet for this book.' : 'No events to show. Add data or change filters.';
    timelineViz.classList.toggle('hidden', !hasEvents);
    eventList.classList.toggle('hidden', !hasEvents);

    eventList.innerHTML = '';
    events.forEach((ev) => {
      const li = document.createElement('li');
      li.dataset.id = ev.id;
      const desc = ev.spoilerMasked ? '???' : escapeHtml(ev.description);
      const metaYear = ev.spoilerMasked ? '???' : ev.year;
      const metaSystem = ev.spoilerMasked ? '???' : (ev.system || '');
      const orderLine = ev.spoilerMasked
        ? 'Book ? · Time ?'
        : `Book order ${ev.bookOrder} · Time order ${ev.timeOrder}`;
      const bobName = ev.bob || '';
      li.innerHTML = `<span class="event-desc">${desc}</span>` +
        `<span class="event-meta">` +
        `${metaYear} · <span class="event-meta-bob" data-bob="${bobName}">${bobName}</span>` +
        ` · ${metaSystem}</span>` +
        `<span class="event-order">${orderLine}</span>`;
      li.classList.toggle('selected', selectedEventId != null && ev.id === selectedEventId);
      li.addEventListener('click', () => {
        selectedEventId = selectedEventId === ev.id ? null : ev.id;
        render();
      });
      eventList.appendChild(li);
    });

    if (zoomControls) zoomControls.classList.toggle('hidden', !hasEvents);
    if (zoomLabel) zoomLabel.textContent = Math.round(zoomLevel * 100) + '%';

    const containerBefore = timelineViz && timelineViz.parentElement;
    const scrollTargetBefore = getScrollTarget();
    const savedScrollLeft = scrollTargetBefore && scrollTargetBefore.classList.contains('timeline-chart-wrap') ? scrollTargetBefore.scrollLeft : null;
    const savedScrollTop = scrollTargetBefore && scrollTargetBefore.classList.contains('timeline-chart-wrap') ? scrollTargetBefore.scrollTop : null;
    const savedContainerScrollTop = containerBefore ? containerBefore.scrollTop : null;

    const renderResult = BobiverseTimeline.render({
      container: timelineViz,
      events,
      highlightEventId: selectedEventId,
      zoomLevel,
      onEventHover: function (ev, show) {
        document.querySelectorAll('#event-list li').forEach((el) => {
          el.classList.toggle('highlight', show && el.dataset.id === String(ev.id));
        });
      },
    });

    if (renderResult && renderResult.bobToColor) {
      const map = renderResult.bobToColor;
      document.querySelectorAll('#event-list .event-meta-bob').forEach((el) => {
        const bob = el.dataset.bob;
        if (bob && map[bob]) {
          el.style.color = map[bob];
        }
      });
    }

    if (selectedEventId == null && savedScrollLeft != null && savedScrollTop != null) {
      const scrollTargetAfter = getScrollTarget();
      if (scrollTargetAfter && scrollTargetAfter.classList.contains('timeline-chart-wrap')) {
        scrollTargetAfter.scrollLeft = savedScrollLeft;
        scrollTargetAfter.scrollTop = savedScrollTop;
      }
      const containerAfter = timelineViz && timelineViz.parentElement;
      if (containerAfter && savedContainerScrollTop != null) {
        containerAfter.scrollTop = savedContainerScrollTop;
      }
    }
  }

  function escapeHtml(s) {
    const div = document.createElement('div');
    div.textContent = s;
    return div.innerHTML;
  }

  function init() {
    buildBookCheckboxes();
    refreshChapterOptions();
    refreshFilterOptions(false);
    render();

    if (bookCheckboxes) {
      bookCheckboxes.addEventListener('change', (e) => {
        if (e.target.matches('input[data-book]')) {
          refreshFilterOptions(true);
          refreshChapterOptions();
          render();
        }
      });
    }
    if (filterToggle && controlsPanel) {
      if (window.innerWidth <= 768) {
        document.body.classList.add('filters-open');
        filterToggle.setAttribute('aria-expanded', 'true');
        filterToggle.textContent = 'Filters ▴';
      }
      filterToggle.addEventListener('click', (e) => {
        e.stopPropagation();
        const open = document.body.classList.toggle('filters-open');
        filterToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        filterToggle.textContent = open ? 'Filters ▴' : 'Filters ▾';
      });

      document.addEventListener('click', (e) => {
        if (!document.body.classList.contains('filters-open')) return;
        if (e.target.closest('.controls') || e.target.closest('#filter-toggle')) return;
        document.body.classList.remove('filters-open');
        filterToggle.setAttribute('aria-expanded', 'false');
        filterToggle.textContent = 'Filters ▾';
      });
    }
    if (eventsToggle && eventListPane) {
      eventsToggle.addEventListener('click', (e) => {
        e.stopPropagation();
        const open = document.body.classList.toggle('events-open');
        eventsToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        eventsToggle.textContent = open ? '<' : '>';
        eventsToggle.setAttribute('aria-label', open ? 'Close events list' : 'Open events list');
      });

      document.addEventListener('click', (e) => {
        if (!document.body.classList.contains('events-open')) return;
        if (e.target.closest('#event-list-pane') || e.target.closest('#events-toggle')) return;
        document.body.classList.remove('events-open');
        eventsToggle.setAttribute('aria-expanded', 'false');
        eventsToggle.textContent = '>';
        eventsToggle.setAttribute('aria-label', 'Open events list');
      });
    }
    filterBob.addEventListener('change', () => {
      refreshFilterOptions(true);
      refreshChapterOptions();
      render();
    });
    filterYear.addEventListener('change', () => {
      refreshFilterOptions(true);
      refreshChapterOptions();
      render();
    });
    filterSystem.addEventListener('change', () => {
      refreshFilterOptions(true);
      refreshChapterOptions();
      render();
    });
    chapterSelect.addEventListener('change', () => {
      refreshFilterOptions(true);
      refreshChapterOptions();
      render();
    });

    if (zoomInBtn) {
      zoomInBtn.addEventListener('click', () => {
        zoomLevel = Math.min(3, zoomLevel + 0.25);
        if (zoomLabel) zoomLabel.textContent = Math.round(zoomLevel * 100) + '%';
        render();
      });
    }
    if (zoomOutBtn) {
      zoomOutBtn.addEventListener('click', () => {
        zoomLevel = Math.max(0.25, zoomLevel - 0.25);
        if (zoomLabel) zoomLabel.textContent = Math.round(zoomLevel * 100) + '%';
        render();
      });
    }

    const timelineContainer = timelineViz && timelineViz.parentElement;
    if (timelineContainer) {
      timelineContainer.addEventListener('wheel', function (e) {
        const scrollTarget = getScrollTarget();
        if (!scrollTarget) return;
        e.preventDefault();
        const rect = scrollTarget.getBoundingClientRect();
        const contentX = scrollTarget.scrollLeft + (e.clientX - rect.left);
        const cursorOffset = e.clientX - rect.left;
        const factor = e.deltaY > 0 ? 0.9 : 1.1;
        const oldZoom = zoomLevel;
        const newZoom = Math.max(0.25, Math.min(3, zoomLevel * factor));
        zoomLevel = newZoom;
        if (zoomLabel) zoomLabel.textContent = Math.round(zoomLevel * 100) + '%';
        render();
        const maxScroll = Math.max(0, scrollTarget.scrollWidth - scrollTarget.clientWidth);
        scrollTarget.scrollLeft = Math.max(0, Math.min(maxScroll, contentX * (newZoom / oldZoom) - cursorOffset));
      }, { passive: false });

      let isDragging = false;
      let startClientX = 0;
      let startClientY = 0;
      let startScrollLeft = 0;
      let startContainerScrollTop = 0;
      let dragScrollTarget = null;

      let isTouchDragging = false;
      let touchDragScrollTarget = null;
      let touchStartX = 0;
      let touchStartY = 0;
      let touchStartScrollLeft = 0;
      let touchStartContainerScrollTop = 0;
      let touchDidPan = false;
      let isPinching = false;
      let pinchInitialDistance = 0;
      let pinchInitialZoom = 1;
      let pinchScrollTarget = null;
      let pinchCenterX = 0;
      let pinchCenterY = 0;
      let pinchRectLeft = 0;
      let tapStartX = 0;
      let tapStartY = 0;
      let tapStartTime = 0;
      let tapTarget = null;
      const TAP_MAX_MS = 300;
      const TAP_MAX_PX = 10;

      function touchDistance(t0, t1) {
        return Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
      }

      timelineContainer.addEventListener('touchstart', function (e) {
        if (e.touches.length === 2) {
          if (touchDragScrollTarget) {
            touchDragScrollTarget.classList.remove('dragging');
            touchDragScrollTarget = null;
          }
          isTouchDragging = false;
          tapTarget = null;
          isPinching = true;
          pinchScrollTarget = getScrollTarget();
          pinchInitialDistance = touchDistance(e.touches[0], e.touches[1]);
          pinchInitialZoom = zoomLevel;
          pinchCenterX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
          pinchCenterY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
          if (pinchScrollTarget) {
            const rect = pinchScrollTarget.getBoundingClientRect();
            pinchRectLeft = rect.left;
          }
          return;
        }
        if (e.touches.length === 1) {
          const t = e.touches[0];
          tapStartX = t.clientX;
          tapStartY = t.clientY;
          tapStartTime = Date.now();
          tapTarget = e.target;
          touchDidPan = false;
          if (!t.target.closest('.event-marker, .event-dot, button')) {
            const scrollTarget = e.target.closest('.timeline-chart-wrap') && getScrollTarget();
            if (scrollTarget) {
              touchDragScrollTarget = scrollTarget;
              isTouchDragging = true;
              touchStartX = t.clientX;
              touchStartY = t.clientY;
              touchStartScrollLeft = scrollTarget.scrollLeft;
              touchStartContainerScrollTop = timelineContainer.scrollTop;
              scrollTarget.classList.add('dragging');
            }
          }
        }
      }, { passive: true });

      timelineContainer.addEventListener('touchmove', function (e) {
        if (e.touches.length === 2 && isPinching && pinchScrollTarget) {
          e.preventDefault();
          const dist = touchDistance(e.touches[0], e.touches[1]);
          const scale = dist / pinchInitialDistance;
          const oldZoom = zoomLevel;
          const newZoom = Math.max(0.25, Math.min(3, pinchInitialZoom * scale));
          const centerX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
          const cursorOffset = centerX - pinchRectLeft;
          const contentX = pinchScrollTarget.scrollLeft + (centerX - pinchRectLeft);
          zoomLevel = newZoom;
          if (zoomLabel) zoomLabel.textContent = Math.round(zoomLevel * 100) + '%';
          render();
          const maxScroll = Math.max(0, pinchScrollTarget.scrollWidth - pinchScrollTarget.clientWidth);
          pinchScrollTarget.scrollLeft = Math.max(0, Math.min(maxScroll, contentX * (newZoom / oldZoom) - cursorOffset));
          return;
        }
        if (e.touches.length === 1 && isTouchDragging && touchDragScrollTarget) {
          e.preventDefault();
          touchDidPan = true;
          const t = e.touches[0];
          touchDragScrollTarget.scrollLeft = touchStartScrollLeft + (touchStartX - t.clientX);
          timelineContainer.scrollTop = touchStartContainerScrollTop + (touchStartY - t.clientY);
        }
      }, { passive: false });

      function handleTouchEnd(e) {
        if (e.touches.length === 2) return;
        if (e.touches.length < 2 && isPinching) {
          isPinching = false;
          pinchScrollTarget = null;
        }
        if (e.touches.length === 0) {
          if (isTouchDragging && touchDragScrollTarget) {
            touchDragScrollTarget.classList.remove('dragging');
            touchDragScrollTarget = null;
          }
          isTouchDragging = false;
          if (!touchDidPan && !isPinching && tapStartTime) {
            const ct = e.changedTouches[0];
            if (ct) {
              const dt = Date.now() - tapStartTime;
              const dx = ct.clientX - tapStartX;
              const dy = ct.clientY - tapStartY;
              if (dt < TAP_MAX_MS && Math.hypot(dx, dy) < TAP_MAX_PX) {
                e.preventDefault();
                const marker = tapTarget && tapTarget.closest ? tapTarget.closest('.event-marker') : null;
                if (marker && marker.dataset.eventId) {
                  selectedEventId = parseInt(marker.dataset.eventId, 10);
                  render();
                } else if (!(tapTarget && tapTarget.closest && tapTarget.closest('button'))) {
                  selectedEventId = null;
                  render();
                }
              }
            }
          }
          tapStartTime = 0;
          tapTarget = null;
        }
      }
      document.addEventListener('touchend', handleTouchEnd, { passive: false });
      document.addEventListener('touchcancel', handleTouchEnd, { passive: false });

      timelineContainer.addEventListener('mousedown', function (e) {
        if (e.target.closest('.event-marker, .event-dot, button')) return;
        const scrollTarget = e.target.closest('.timeline-chart-wrap') && getScrollTarget();
        if (!scrollTarget) return;
        dragScrollTarget = scrollTarget;
        isDragging = true;
        startClientX = e.clientX;
        startClientY = e.clientY;
        startScrollLeft = scrollTarget.scrollLeft;
        startContainerScrollTop = timelineContainer.scrollTop;
        scrollTarget.classList.add('dragging');
      });
      document.addEventListener('mousemove', function (e) {
        if (!isDragging || !dragScrollTarget) return;
        e.preventDefault();
        dragScrollTarget.scrollLeft = startScrollLeft + (startClientX - e.clientX);
        timelineContainer.scrollTop = startContainerScrollTop + (startClientY - e.clientY);
      });
      document.addEventListener('mouseup', function () {
        if (isDragging && dragScrollTarget) {
          dragScrollTarget.classList.remove('dragging');
          dragScrollTarget = null;
        }
        isDragging = false;
      });

      timelineContainer.addEventListener('click', function (e) {
        const marker = e.target.closest('.event-marker');
        if (marker && marker.dataset.eventId) {
          selectedEventId = parseInt(marker.dataset.eventId, 10);
          render();
        } else if (!e.target.closest('button')) {
          selectedEventId = null;
          render();
        }
      });
    }

    if (eventListPane) {
      let paneDragging = false;
      let paneStartClientY = 0;
      let paneStartScrollTop = 0;
      const DRAG_THRESHOLD = 5;
      let paneMoved = false;
      eventListPane.addEventListener('mousedown', function (e) {
        if (e.target.closest('#event-list li')) return;
        paneDragging = true;
        paneMoved = false;
        paneStartClientY = e.clientY;
        paneStartScrollTop = eventListPane.scrollTop;
      });
      document.addEventListener('mousemove', function (e) {
        if (!paneDragging) return;
        const dy = Math.abs(e.clientY - paneStartClientY);
        if (!paneMoved && dy >= DRAG_THRESHOLD) paneMoved = true;
        if (paneMoved) {
          e.preventDefault();
          eventListPane.scrollTop = paneStartScrollTop + (paneStartClientY - e.clientY);
        }
      });
      document.addEventListener('mouseup', function () {
        paneDragging = false;
      });
    }
  }

  BobiverseData.load()
    .then(init)
    .catch((err) => {
      document.body.insertAdjacentHTML('beforeend', '<p class="error">Failed to load timeline data. Check data/events.json.</p>');
      console.error(err);
    });
})();
