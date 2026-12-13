const staticRoot = document.body.dataset.staticRoot;

export const isStaticSite = staticRoot !== undefined;
export const pageLink = (path = '') => `${staticRoot ?? '/'}${path}`;
