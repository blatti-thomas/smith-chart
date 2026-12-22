  /* --- Math traces -------------------------------------------------------------------------- */

  const mathsOf = (p = state.project) => p.maths || [];
  const mathName = (k) => tr('Math {0}', k + 1);
  const mathMessage = ({ code, what, at, message }) => ({
    empty: () => tr('Type an expression.'),
    long: () => tr('Expression too long ({0} characters at most).', what),
    char: () => tr('Unexpected character "{0}" at position {1}.', what, at + 1),
    token: () => tr('Unexpected "{0}" at position {1}.', what, at + 1),
    end: () => tr('The expression is incomplete.'),
    function: () => tr('Unknown function: {0}', what),
    name: () => tr('Unknown name: {0}', what),
    args: () => tr('Wrong number of arguments: {0}', what),
    trace: () => tr('Comparison trace {0} is not loaded.', what),
  }[code] || (() => message))();
  /** Math traces that can be drawn, in the form of the comparison traces of drawPlots. */
  const mathLines = () => (model.maths || []).flatMap((r, k) => {
    const m = mathsOf()[k];
    return r && r.ys && !m.hidden ? [{ k, ms: model.sweep, vals: r.ys, color: m.color, stroke: `stroke:${m.color}`, name: m.expr }] : [];
  });

  let mathShape = '';
  const drawMathBox = () => {
    const list = mathsOf();
    const box = $('math-box');
    const shape = `${list.length} ${SmithI18n.lang}`;
    if (shape !== mathShape || !box.firstChild) {
      mathShape = shape;
      box.innerHTML = list.map((_, k) => `<div class="row band-row"><label for="mx-${k}" id="mx-tag-${k}">${k + 1}</label><input class="vf" id="mx-${k}" maxlength="200" autocomplete="off" spellcheck="false" aria-label="${esc(tr('Expression of math trace {0}', k + 1))}">`
          + `<button type="button" class="btn sm" data-del="${k}" aria-label="${esc(tr('Remove math trace {0}', k + 1))}">×</button></div>`
          + `<div class="row band-row band-style"><label></label><input type="color" id="mx-color-${k}" aria-label="${esc(tr('Color of math trace {0}', k + 1))}">`
          + `<button type="button" class="btn sm" data-show="${k}" title="${esc(tr('Shown'))}" aria-label="${esc(tr('Shown'))}">${ICON_EYE}</button></div>`
          + `<p class="info" id="mx-note-${k}" role="status"></p>`).join('')
        + `<p class="info">${esc(tr('Drawn on the plots set to the Math format. Names: S11, Z, Y, f, Z0, T1, T2… (comparison traces), pi, j.'))}<br>${esc(tr('Functions: abs, re, im, phase (degrees, unwrapped), db, conj, sqrt, log, log10, exp, min, max, deriv (per hertz).'))}</p>`;
    }
    list.forEach((m, k) => {
      const input = $(`mx-${k}`);
      if (!(document.activeElement === input && input.dataset.dirty === '1')) input.value = m.expr;
      $(`mx-tag-${k}`).style.color = m.color;
      $(`mx-color-${k}`).value = m.color;
      box.querySelector(`[data-show="${k}"]`).setAttribute('aria-pressed', String(!m.hidden));
      const r = model.maths && model.maths[k];
      const note = $(`mx-note-${k}`);
      input.setAttribute('aria-invalid', String(Boolean(r && r.error)));
      note.textContent = !r ? '' : r.error ? mathMessage(r.error)
        : !r.ys.some(Number.isFinite) ? tr('No value on this sweep.')
          : r.complex ? tr('Complex result: its real part is drawn. Use abs, re, im, db or phase.') : '';
      note.hidden = !note.textContent;
    });
    $('math-add').disabled = list.length >= math.MAX_MATHS;
  };
  /** Give the math traces a plot: the third one when none has the Math format. */
  const showMathPlot = () => {
    if (prefs.plots.includes('math')) return;
    prefs.plots[2] = 'math';
    plotVertical[2] = null;
    savePrefs();
    drawPlots();
    drawMeasureBox();
  };
  $('math-add').addEventListener('click', () => {
    if (mathsOf().length >= math.MAX_MATHS) return;
    change((p) => {
      const used = mathsOf(p).map((m) => m.color);
      p.maths = [...mathsOf(p), { expr: p.overlays?.length ? 'db(S11) - db(T1)' : 'abs(Z)', color: math.COLORS.find((c) => !used.includes(c)) || math.COLORS[0] }];
    });
    showMathPlot();
    $(`mx-${mathsOf().length - 1}`).select();
  });
  $('math-box').addEventListener('input', (ev) => { if (ev.target.classList.contains('vf')) ev.target.dataset.dirty = '1'; });
  $('math-box').addEventListener('change', (ev) => {
    const t = ev.target;
    let m = /^mx-(\d+)$/.exec(t.id);
    if (m) { t.dataset.dirty = ''; change((p) => { p.maths[Number(m[1])].expr = t.value.trim(); }); return; }
    m = /^mx-color-(\d+)$/.exec(t.id);
    if (m && /^#[0-9a-f]{6}$/i.test(t.value)) change((p) => { p.maths[Number(m[1])].color = t.value.toLowerCase(); });
  });
  $('math-box').addEventListener('click', (ev) => {
    const t = ev.target.closest('button');
    if (!t) return;
    if (t.dataset.del != null) {
      const k = Number(t.dataset.del);
      change((p) => {
        p.maths.splice(k, 1);
        if (!p.maths.length) delete p.maths;
        // the cursors stay on the same expression
        const at = /^math:(\d)$/.exec(p.cursors?.trace || '');
        if (at && Number(at[1]) >= k) p.cursors.trace = Number(at[1]) === k ? 'sweep' : `math:${Number(at[1]) - 1}`;
      });
    } else if (t.dataset.show != null) change((p) => { const m = p.maths[Number(t.dataset.show)]; if (m.hidden) delete m.hidden; else m.hidden = true; });
  });

