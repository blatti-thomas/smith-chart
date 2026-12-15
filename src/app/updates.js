  /* --- Updates (desktop application only, see updater.js) ------------------------------------ */

  const updateBar = $('update-bar');
  let update = null;                // last state sent by the main process
  let dismissed = null;             // version whose notice was closed with "Later"
  const renderUpdate = () => {
    if (update && update.current) {
      $('about-version').textContent = tr('Version {0}', update.current);
      $('about-version').hidden = false;
    }
    if (!update || updateBar.hidden) return;
    const v = update.version;
    const view = {
      checking: [tr('Checking for updates…'), []],
      none: [tr('The application is up to date (version {0}).', update.current), ['close']],
      available: [tr('Version {0} is available. You have version {1}.', v, update.current), [update.canInstall ? 'install' : 'download', 'later']],
      downloading: [tr('Downloading version {0}: {1} %', v, update.percent || 0), []],
      ready: [tr('Version {0} is ready. Restart the application to install it.', v), ['restart', 'later']],
      error: [tr('Update error: {0}', update.message || ''), ['close']],
      dev: [tr('Updates are only available in the installed application.'), ['close']],
    }[update.state];
    if (!view) { updateBar.hidden = true; return; }
    const LABEL = { install: tr('Install'), download: tr('Download'), restart: tr('Restart now'), later: tr('Later'), close: tr('Close') };
    $('update-text').textContent = view[0];
    $('update-actions').innerHTML = view[1].map((a) => `<button type="button" class="btn sm" data-update="${a}">${esc(LABEL[a])}</button>`).join('');
  };
  const onUpdate = (next) => {
    update = next;
    // automatic checks stay silent unless there is something to install
    const shown = next.manual || ['available', 'downloading', 'ready'].includes(next.state);
    updateBar.hidden = !shown || (next.state === 'available' && !next.manual && dismissed === next.version);
    renderUpdate();
  };
  if (desktop) {
    desktop.onUpdateState(onUpdate);
    desktop.getUpdateState().then((s) => { if (s && !update) onUpdate(s); });   // a pushed state may already be newer
    langHooks.push(renderUpdate);
    updateBar.addEventListener('click', (ev) => {
      const b = ev.target.closest('button[data-update]');
      if (!b) return;
      const action = b.dataset.update;
      if (action === 'later' || action === 'close') {
        if (update && update.state === 'available') dismissed = update.version;
        updateBar.hidden = true;
        return;
      }
      if (action === 'download') updateBar.hidden = true;   // the download page opens in the browser
      desktop.installUpdate();
    });
  }

  /* --- What's new: CHANGELOG.md, embedded by build.mjs --------------------------------------- */

  const CHANGELOG = SMITH_CHANGELOG;   // block smith-changelog
  const SEEN_KEY = 'smith.seen-version';
  const verNum = (v) => String(v).split('.').reduce((n, x) => n * 1000 + (Number(x) || 0), 0);
  let seenVersion = null;            // last version whose notes were shown, kept for the "New" badges
  const renderNews = () => {
    $('news-body').innerHTML = CHANGELOG.map((e) => {
      const fresh = seenVersion && verNum(e.v) > verNum(seenVersion) && (!update || verNum(e.v) <= verNum(update.current));
      return `<h3>${esc(tr('Version {0}', e.v))}<small>${esc(e.date)}</small>${fresh ? `<span class="new">${esc(tr('New'))}</span>` : ''}</h3>`
        + `<ul>${e.items.map((i, n) => `<li>${esc((e.tr && e.tr[SmithI18n.lang] && e.tr[SmithI18n.lang][n]) || i)}</li>`).join('')}</ul>`;
    }).join('');
  };
  langHooks.push(renderNews);
  document.querySelector('[data-file="f-news"]');
  // After an update (desktop application): show the notes once, the first time a newer version starts.
  const announce = (current) => {
    let seen = null;
    try { seen = localStorage.getItem(SEEN_KEY); } catch (err) { /* storage unavailable */ }
    try { localStorage.setItem(SEEN_KEY, current); } catch (err) { /* storage unavailable */ }
    if (!seen || verNum(seen) >= verNum(current)) return;
    seenVersion = seen;
    renderNews();
    $('dlg-news').showModal();
    $('news-body').scrollTop = 0;
  };
  if (desktop) {
    desktop.getUpdateState().then((s) => { if (s && s.current) announce(s.current); });
  }
  renderNews();

  $('help-toc').addEventListener('click', (ev) => { const b = ev.target.closest('button[data-goto]'); if (b) goToHelp(b.dataset.goto); });
  for (const dlg of document.querySelectorAll('dialog.sheet')) {
    dlg.addEventListener('click', (ev) => { if (ev.target === dlg || ev.target.closest('[data-close]')) dlg.close(); });
  }

  window.SmithApp = { state, history, refresh, change, select, undo, redo, fitView, zoomAt, drawAll, drawSide, addElement, emptyProject, chartSvg, svgToPng, pointsCsv, linkOf, get model() { return model; } };
})();
