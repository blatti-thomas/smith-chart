'use strict';
const { ipcRenderer } = require('electron');

window.addEventListener('DOMContentLoaded', () => {
  const list = document.getElementById('tabs');
  const add = document.getElementById('add');
  add.addEventListener('click', () => ipcRenderer.invoke('window:new'));

  ipcRenderer.on('tabs:state', (_event, state) => {
    const { tabs, active, full, lang } = state;
    const language = lang.split('-')[0];
    const labels = {
      en: ['Projects', 'New tab', 'Close tab'],
      fr: ['Projets', 'Nouvel onglet', 'Fermer l’onglet'],
      de: ['Projekte', 'Neuer Tab', 'Tab schließen'],
      it: ['Progetti', 'Nuova scheda', 'Chiudi scheda'],
      es: ['Proyectos', 'Nueva pestaña', 'Cerrar pestaña'],
    };
    const [projects, create, close] = labels[language] || labels.en;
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
      button.textContent = tab.title.replace(/ - Smith Chart$/, '');
      button.title = tab.title;
      button.setAttribute('aria-pressed', String(tab.id === active));
      button.addEventListener('click', () => ipcRenderer.send('tabs:activate', tab.id));
      const dismiss = document.createElement('button');
      dismiss.className = 'close';
      dismiss.textContent = '×';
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
