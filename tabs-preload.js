'use strict';
const { ipcRenderer } = require('electron');

window.addEventListener('DOMContentLoaded', () => {
  const list = document.getElementById('tabs');
  const add = document.getElementById('add');
  add.addEventListener('click', () => ipcRenderer.invoke('window:new'));

  ipcRenderer.on('tabs:state', (_event, state) => {
    const { tabs, active, full, lang, theme } = state;
    document.documentElement.dataset.theme = theme;
    const language = lang.split('-')[0];
    const labels = {
      en: ['Projects', 'New tab', 'Close tab', 'Untitled'],
      fr: ['Projets', 'Nouvel onglet', 'Fermer l’onglet', 'Sans titre'],
      de: ['Projekte', 'Neuer Tab', 'Tab schließen', 'Unbenannt'],
      it: ['Progetti', 'Nuova scheda', 'Chiudi scheda', 'Senza titolo'],
      es: ['Proyectos', 'Nueva pestaña', 'Cerrar pestaña', 'Sin título'],
    };
    const [projects, create, close, untitled] = labels[language] || labels.en;
    document.documentElement.lang = language;
    list.setAttribute('aria-label', projects);
    add.title = create;
    add.setAttribute('aria-label', create);
    add.disabled = full;
    list.replaceChildren();
    for (const tab of tabs) {
      const group = document.createElement('div');
      group.className = 'tab';
      const button = document.createElement('button');
      const name = tab.name || untitled;
      button.textContent = name;
      button.title = name;
      if (tab.dirty) button.classList.add('dirty');
      button.setAttribute('aria-pressed', String(tab.id === active));
      button.addEventListener('click', () => ipcRenderer.send('tabs:activate', tab.id));
      const dismiss = document.createElement('button');
      dismiss.className = 'close';
      dismiss.innerHTML = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="m3 3 6 6m0-6L3 9" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round"/></svg>';
      dismiss.title = close;
      dismiss.setAttribute('aria-label', `${close} · ${button.textContent}`);
      dismiss.addEventListener('click', () => ipcRenderer.send('tabs:close', tab.id));
      group.append(button, dismiss);
      list.append(group);
      if (tab.id === active) group.classList.add('active');
    }
    list.querySelector('.active')?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  });
});
