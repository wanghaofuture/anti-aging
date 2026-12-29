/* app.js — 循证肌研所 v3 零构建 SPA 主入口 */
import { renderShell } from './components/shell.js';
import { registerRoute, setRenderer, startRouter } from './core/router.js';
import { initFx } from './core/fx.js';

import { renderHome } from './views/view-home.js';
import { renderBrands } from './views/view-brands.js';
import { renderBrandDossier } from './views/view-brand.js';
import { renderTools } from './views/view-tools.js';
import { renderIngredients } from './views/view-ingredients.js';
import { renderDupes } from './views/view-dupes.js';
import { renderShelf } from './views/view-shelf.js';
import { renderSkinAi } from './views/view-skin-ai.js';
import { renderEvidence, renderEvidenceExcluded } from './views/view-evidence.js';
import { renderPrivacy } from './views/view-privacy.js';

registerRoute('/', renderHome);
registerRoute('/brands', renderBrands);
registerRoute('/brand/:slug', renderBrandDossier);
registerRoute('/tools', renderTools);
registerRoute('/ingredients', renderIngredients);
registerRoute('/dupes', renderDupes);
registerRoute('/shelf', renderShelf);
registerRoute('/skin-ai', renderSkinAi);
registerRoute('/evidence', renderEvidence);
registerRoute('/evidence-excluded', renderEvidenceExcluded);
registerRoute('/privacy', renderPrivacy);

const outlet = document.getElementById('main-view');

setRenderer(async (handler, route) => {
  try {
    await handler(outlet, route);
  } catch (err) {
    console.error('[Router Render Error]', err);
    outlet.innerHTML = `<section class="band"><div class="container"><div class="empty-state">页面渲染异常，请刷新重试。<a href="#/" class="btn btn-primary">返回首页</a></div></div></section>`;
  }
});

renderShell();
startRouter();
initFx().catch(() => {});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
