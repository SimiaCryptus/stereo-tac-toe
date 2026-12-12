(() => {
  try {
    const choice = localStorage.getItem('cognotik:theme') || 'auto';
    const dark = !window.matchMedia || matchMedia('(prefers-color-scheme: dark)').matches;
    const lightSet = new Set(['newGame', 'questLog', 'powerUp', 'rainbowRoad']);
    const resolved = choice === 'auto' ? (dark ? 'mainMenu' : 'newGame') : choice;
    const root = document.documentElement;
    root.setAttribute('data-theme', resolved);
    root.dataset.themeChoice = choice;
    root.dataset.themeScheme = lightSet.has(resolved) ? 'light' : 'dark';
  } catch {
    document.documentElement.setAttribute('data-theme', 'mainMenu');
    document.documentElement.dataset.themeScheme = 'dark';
  }
})();
