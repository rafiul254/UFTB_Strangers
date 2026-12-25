/* Classic script, loaded in <head>: sets the theme before first paint (no flash). */
(function () {
  var KEY = 'uftbTheme', root = document.documentElement;
  var mq = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)');
  function saved() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function apply(t) {
    root.setAttribute('data-theme', t);
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', t === 'dark' ? '#08111f' : '#f5f8fc');
  }
  var s = saved();
  apply(s === 'dark' || s === 'light' ? s : (mq && mq.matches ? 'dark' : 'light'));
  window.UFTBTheme = {
    get: function () { return root.getAttribute('data-theme'); },
    set: function (t) { try { localStorage.setItem(KEY, t); } catch (e) { /* ignore */ } apply(t); document.dispatchEvent(new CustomEvent('themechange', { detail: t })); },
    toggle: function () { this.set(this.get() === 'dark' ? 'light' : 'dark'); }
  };
  if (mq && mq.addEventListener) mq.addEventListener('change', function (e) { if (!saved()) apply(e.matches ? 'dark' : 'light'); });
})();
