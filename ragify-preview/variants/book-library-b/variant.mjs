import { applyI18n, getLang, mountLangSwitch, addStrings, t } from '../../js/i18n.mjs';
import { mountLogo } from '../../js/logo.mjs';
import { initStory } from '../../js/story.mjs';
import { createCatalogue } from './catalogue.mjs';

addStrings({
  en: {
    'library.edition': 'A different way to read your library',
    'library.searchLabel': 'Find a document in this sample shelf',
    'library.searchPlaceholder': 'Search the sample covers',
    'library.categoryLabel': 'Filter sample covers by format',
    'library.all': 'All',
    'library.results': '{count} sample covers shown',
    'library.closingEyebrow': 'The next chapter starts here',
    'library.top': 'Back to top ↑',
  },
  fr: {
    'library.edition': 'Une autre façon de lire votre bibliothèque',
    'library.searchLabel': 'Trouver un document dans cet exemple',
    'library.searchPlaceholder': 'Rechercher dans les couvertures',
    'library.categoryLabel': 'Filtrer les exemples par format',
    'library.all': 'Tous',
    'library.results': '{count} couvertures affichées',
    'library.closingEyebrow': 'Le prochain chapitre commence ici',
    'library.top': 'Retour en haut ↑',
  },
});

document.documentElement.lang = getLang();
applyI18n();
document.querySelectorAll('[data-lang-switch]').forEach(mountLangSwitch);
document.querySelector('.present-bar').addEventListener('keydown', event => {
  if (event.target.closest('button') && (event.key === 'Enter' || event.key === ' ')) event.stopPropagation();
});
mountLogo(document.querySelector('[data-logo]'));
initStory(document.getElementById('story-stage'), { render: createCatalogue(document.getElementById('story-stage')) });

const search = document.getElementById('library-search');
const filters = [...document.querySelectorAll('[data-filter]')];
const covers = [...document.querySelectorAll('.book')];
const status = document.querySelector('[data-filter-status]');
let format = 'all';

function updateShelf() {
  const query = search.value.trim().toLocaleLowerCase(getLang());
  let shown = 0;
  for (const cover of covers) {
    const title = cover.querySelector('.book-title').textContent.toLocaleLowerCase(getLang());
    cover.hidden = (format !== 'all' && cover.dataset.format !== format) || !title.includes(query);
    if (!cover.hidden) shown++;
  }
  status.textContent = t('library.results', { count: shown });
}

search.addEventListener('input', updateShelf);
filters.forEach(button => button.addEventListener('click', () => {
  format = button.dataset.filter;
  filters.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
  updateShelf();
}));
document.addEventListener('langchange', updateShelf);
updateShelf();
