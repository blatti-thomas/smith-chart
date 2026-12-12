  /* --- Course mode ------------------------------------------------------------------------ */

  const fmtJn = (x) => `${x < 0 ? '−' : '+'}j${sig(Math.abs(x))}`;
  const courseLabel = (i) => {
    const m = model.nodes[i];
    const asY = i > 0 ? model.steps[i - 1].shunt : (model.steps[0] && model.steps[0].shunt);
    return asY ? tr('{0}: y = {1}', nodeName(i), fmtCx(m.yn, 3)) : tr('{0}: z = {1}', nodeName(i), fmtCx(m.zn, 3));
  };
  const drawCourse = () => {
    const layer = $('l-course');
    if (!state.course) { layer.innerHTML = ''; return; }
    const v = state.view;
    const p = state.project;
    let out = '';
    const only = state.selected > 0 ? state.selected - 1 : -1;
    model.steps.forEach((info, i) => {
      if (p.elements[i].off || (only >= 0 && i !== only) || !info.locus) return;
      const { type, value, delta } = info.locus;
      let circle;
      let cls;
      let text;
      if (type === 'r') { circle = rf.rCircle(value); cls = 'course-z'; text = `Δx = ${fmtJn(delta)}`; }
      else if (type === 'g') { circle = rf.gCircle(value); cls = 'course-y'; text = `Δb = ${fmtJn(delta)}`; }
      else if (type === 'gamma') { circle = { cx: 0, cy: 0, rad: value }; cls = 'course-n'; text = tr('rotation of {0}°', sig(delta)); }
      else return;
      out += `<path class="${cls}" d="${CR.circleD(v, circle)}"/>`;
      const at = CR.pointAlong(v, model.paths[i].map((s) => s.gamma), 0.5);
      if (at) out += `<text class="course-label" x="${(at.x - at.dy * 16).toFixed(1)}" y="${(at.y + at.dx * 16 + 4).toFixed(1)}" text-anchor="middle">${esc(text)}</text>`;
    });
    // an impedance and its admittance are symmetric about the centre 
    const node = state.selected;
    if (node >= 0 && model.nodes[node] && K.isFinite(model.nodes[node].gamma) && model.nodes[node].mag > 1e-6) {
      const a = CR.toPx(v, model.nodes[node].gamma);
      const b = CR.toPx(v, K.neg(model.nodes[node].gamma));
      out += `<line class="course-sym" x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}"/><circle class="pt-mark" cx="${b.x.toFixed(1)}" cy="${b.y.toFixed(1)}" r="4"/>`;
      out += `<text class="course-label" x="${(b.x + 8).toFixed(1)}" y="${(b.y + 14).toFixed(1)}">${esc(tr('symmetric: y = {0}', fmtCx(model.nodes[node].yn, 3)))}</text>`;
    }
    layer.innerHTML = out;
  };
  $('btn-course').addEventListener('click', () => { state.course = !state.course; $('btn-course').setAttribute('aria-pressed', String(state.course)); drawData(); });

