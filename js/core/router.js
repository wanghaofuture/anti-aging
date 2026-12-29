/* router.js — 轻量无闪烁 Hash 路由器（支持路径参数与查询参数） */
import { Actions } from './store.js';

const routes = [];
let onRouteRender = null;

export function registerRoute(pattern, handler) {
  const keys = [];
  const regexStr = pattern
    .replace(/\//g, '\\/')
    .replace(/:([a-zA-Z0-9_]+)/g, (_, k) => {
      keys.push(k);
      return '([^\\/]+)';
    });
  routes.push({ pattern, regex: new RegExp(`^${regexStr}$`), keys, handler });
}

export function setRenderer(fn) {
  onRouteRender = fn;
}

export function parseHash() {
  const raw = (location.hash || '#/').replace(/^#/, '') || '/';
  const [pathPart, queryPart = ''] = raw.split('?');
  const path = pathPart.startsWith('/') ? pathPart : `/${pathPart}`;
  const query = {};
  if (queryPart) {
    new URLSearchParams(queryPart).forEach((v, k) => { query[k] = v; });
  }
  return { path: path === '' ? '/' : path, query };
}

export function navigate(target) {
  const h = target.startsWith('#') ? target : `#${target.startsWith('/') ? target : '/' + target}`;
  if (location.hash === h) {
    resolveCurrent();
  } else {
    location.hash = h;
  }
}

export function resolveCurrent() {
  const { path, query } = parseHash();
  for (const r of routes) {
    const m = path.match(r.regex);
    if (m) {
      const params = {};
      r.keys.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1] || ''); });
      const routeObj = { path, params, query };
      Actions.setRoute(routeObj);
      if (onRouteRender) onRouteRender(r.handler, routeObj);
      return;
    }
  }
  // Fallback to home
  const routeObj = { path: '/', params: {}, query: {} };
  Actions.setRoute(routeObj);
  if (routes[0] && onRouteRender) onRouteRender(routes[0].handler, routeObj);
}

export function startRouter() {
  window.addEventListener('hashchange', () => {
    resolveCurrent();
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
  resolveCurrent();
}
