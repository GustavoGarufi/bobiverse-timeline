/**
 * Load events.json and expose filtered data + option lists for controls.
 */

const BobiverseData = (function () {
  let raw = { meta: {}, events: [] };

  function dataUrl() {
    var path = window.location.pathname;
    var base;
    if (path.endsWith('/')) base = path;
    else if (path.split('/').pop().indexOf('.') !== -1) base = path.replace(/\/[^/]*$/, '/');
    else base = path + '/';
    return window.location.origin + base + 'data/events.json';
  }

  async function load() {
    const url = dataUrl();
    const res = await fetch(url);
    if (!res.ok) throw new Error('Failed to load events.json');
    raw = await res.json();
    return raw;
  }

  /**
   * Get events for the timeline: within selected book(s) and up to (and including) the given chapter by bookOrder.
   * @param {Object} opts
   * @param {number|number[]|'all'} opts.book - 1-5 or [1,2] or 'all'
   * @param {number} opts.upToBookOrder - max bookOrder (inclusive)
   * @returns {Array} events sorted by timeOrder
   */
  function getEventsForTimeline(opts) {
    const { book, upToBookOrder } = opts;
    let list = raw.events || [];

    if (book !== undefined && book !== 'all') {
      const books = Array.isArray(book) ? book : [book];
      list = list.filter((e) => books.includes(e.book));
    }

    if (upToBookOrder != null) {
      list = list.filter((e) => e.bookOrder <= upToBookOrder);
    }

    return [...list].sort((a, b) => (a.timeOrder || 0) - (b.timeOrder || 0));
  }

  /**
   * Get unique chapters (for dropdown) from events in scope, optionally filtered by bob/year/system.
   * For each distinct bookOrder keeps one representative event (first by timeOrder).
   * Returns array of { bookOrder, chapter, book, bob, year, system } sorted by bookOrder.
   */
  function getChapterOptions(opts) {
    const { book, filterBob, filterYear, filterSystem } = opts || {};
    let list = raw.events || [];

    if (book !== undefined && book !== 'all') {
      const books = Array.isArray(book) ? book : [book];
      list = list.filter((e) => books.includes(e.book));
    }
    if (filterBob) list = list.filter((e) => e.bob === filterBob || (e.replicants && e.replicants.includes(filterBob)));
    if (filterYear) list = list.filter((e) => Number(e.year) === Number(filterYear));
    if (filterSystem) list = list.filter((e) => e.system === filterSystem);

    const byBookOrder = new Map();
    list.forEach((e) => {
      const key = e.bookOrder;
      const existing = byBookOrder.get(key);
      const timeOrder = e.timeOrder != null ? e.timeOrder : 0;
      if (!existing || timeOrder < (existing._timeOrder != null ? existing._timeOrder : Infinity)) {
        byBookOrder.set(key, {
          chapter: e.chapter,
          bookOrder: e.bookOrder,
          book: e.book,
          bob: e.bob,
          year: e.year,
          system: e.system || '',
          _timeOrder: timeOrder,
        });
      }
    });
    const result = Array.from(byBookOrder.values()).sort((a, b) => a.bookOrder - b.bookOrder);
    result.forEach((r) => delete r._timeOrder);
    return result;
  }

  /**
   * Base list: events for book and upToBookOrder (for filter-consistent options).
   */
  function baseList(book, upToBookOrder) {
    let list = raw.events || [];
    if (book !== undefined && book !== 'all') {
      const books = Array.isArray(book) ? book : [book];
      list = list.filter((e) => books.includes(e.book));
    }
    if (upToBookOrder != null) {
      list = list.filter((e) => e.bookOrder <= upToBookOrder);
    }
    return list;
  }

  /**
   * Get unique Bobs from events in scope, optionally constrained by year and system.
   * @param {number|'all'} book
   * @param {number|null} upToBookOrder
   * @param {{ year?: string|number, system?: string }} filters - optional year, system
   */
  function getBobOptions(book, upToBookOrder, filters) {
    let list = baseList(book, upToBookOrder);
    if (filters && filters.year != null) list = list.filter((e) => Number(e.year) === Number(filters.year));
    if (filters && filters.system) list = list.filter((e) => e.system === filters.system);
    const set = new Set();
    list.forEach((e) => {
      if (e.bob) set.add(e.bob);
      (e.replicants || []).forEach((r) => set.add(r));
    });
    return Array.from(set).sort();
  }

  /**
   * Get unique years from events in scope, optionally constrained by bob and system.
   */
  function getYearOptions(book, upToBookOrder, filters) {
    let list = baseList(book, upToBookOrder);
    if (filters && filters.bob) list = list.filter((e) => e.bob === filters.bob || (e.replicants && e.replicants.includes(filters.bob)));
    if (filters && filters.system) list = list.filter((e) => e.system === filters.system);
    const set = new Set(list.map((e) => Number(e.year)).filter(Boolean));
    return Array.from(set).sort((a, b) => a - b);
  }

  /**
   * Get unique systems from events in scope, optionally constrained by bob and year.
   */
  function getSystemOptions(book, upToBookOrder, filters) {
    let list = baseList(book, upToBookOrder);
    if (filters && filters.bob) list = list.filter((e) => e.bob === filters.bob || (e.replicants && e.replicants.includes(filters.bob)));
    if (filters && filters.year != null) list = list.filter((e) => Number(e.year) === Number(filters.year));
    const set = new Set(list.map((e) => e.system).filter(Boolean));
    return Array.from(set).sort();
  }

  /**
   * Get list of books that have at least one event (for "view by book" dropdown).
   */
  function getBooksWithData() {
    const set = new Set((raw.events || []).map((e) => e.book));
    return Array.from(set).sort((a, b) => a - b);
  }

  function getMeta() {
    return raw.meta || {};
  }

  return {
    load,
    getEventsForTimeline,
    getChapterOptions,
    getBobOptions,
    getYearOptions,
    getSystemOptions,
    getBooksWithData,
    getMeta,
  };
})();
