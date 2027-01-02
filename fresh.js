// The host lets browsers keep a page for 10 minutes, so people could see an old version after an update.
// This asks the server when the page last changed and, if this copy is older, loads the new one.
// It runs on opening and on coming back to the tab, once per version, and not while someone is typing.
(() => {
  if (window.top !== window || !/^https?:$/.test(location.protocol)) return;
  const url = location.pathname, mine = Date.parse(document.lastModified);
  async function check(){
    try {
      const res = await fetch(url, {method:'HEAD', cache:'no-store'}), head = res.headers.get('last-modified'), now = Date.parse(head);
      if (!res.ok || !(now > mine + 1000) || sessionStorage.getItem('bbFresh') === url+head) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) return;
      sessionStorage.setItem('bbFresh', url+head);
      await fetch(url, {cache:'reload'});   // replaces the browser's stored copy
      location.reload();
    } catch {}
  }
  check();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
})();
