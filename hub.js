// 이 파일은 jikeho.com 게임들이 같은 내용으로 복사해 쓴다. 고칠 때는 모든 게임에 똑같이 반영한다.
(function () {
  var GAMES = [
    { id: 'appleapple', name: '사과사과게임', path: '/appleapple/', blurb: '합이 10이 되게 사과를 묶어 지우기' },
    { id: 'sudoku', name: '스도쿠', path: '/sudoku/', blurb: '혼자 풀거나 친구와 겨루기' },
    { id: 'nonogram', name: '노노그램', path: '/nonogram/', blurb: '숫자 단서로 칸 칠하기' },
    { id: 'slitherlink', name: '슬리더링크', path: '/slitherlink/', blurb: '선을 이어 하나의 고리 만들기' },
    { id: 'gaterun', name: '숫자 게이트 달리기', path: '/gaterun/', blurb: '게이트를 골라 무리 불리기' },
    { id: 'pixelclear', name: '픽셀 치우기', path: '/pixelclear/', blurb: '색 큐브 그림 치우기' },
    { id: 'colorstop', name: '색깔 정류장', path: '/colorstop/', blurb: '색이 맞는 마차에 태우기' },
    { id: 'mergedrop', name: '행성 합치기', path: '/mergedrop/', blurb: '떨어뜨려 같은 것끼리 합치기' },
    { id: 'merge2048', name: '숫자 합치기', path: '/merge2048/', blurb: '같은 숫자를 밀어 합치기' },
    { id: 'solitaire', name: '솔리테어', path: '/solitaire/', blurb: '모든 판이 풀리는 카드 놀이' },
    { id: 'sports', name: '마법 학교 운동회', path: '/sports/', blurb: '골프·승부차기·농구·야구 네 종목' },
    { id: 'digdeep', name: '지하 수정 캐기', path: '/digdeep/', blurb: '지하를 파 내려가 수정 캐기' },
  ];

  // 색과 모양은 페이지 :root 의 --hub-* 변수를 따른다. 정의하지 않은 변수는 아래 중립 값을 쓴다.
  var THEME = {
    backdrop: 'rgba(18,18,24,.55)', surface: '#ffffff', 'surface-alt': '#f3f3f6', text: '#1c1c22', 'text-mute': '#6a6a75',
    line: '#e4e4ea', accent: '#2f63d6', 'accent-text': '#fff', 'button-bg': '#f3f3f6', 'button-text': '#1c1c22', radius: '12px',
    font: 'system-ui,-apple-system,"Segoe UI","Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif',
  };
  function v(k) { return 'var(--hub-' + k + ',' + THEME[k] + ')'; }
  var SWALLOW = ['pointerdown', 'pointerup', 'pointermove', 'pointercancel', 'mousedown', 'mouseup', 'mousemove',
    'touchstart', 'touchmove', 'touchend', 'click', 'dblclick', 'contextmenu', 'wheel'];
  var ROW = 'display:flex;flex-direction:column;justify-content:center;gap:2px;min-height:52px;box-sizing:border-box;padding:8px 16px;' +
    'border-top:1px solid ' + v('line') + ';color:' + v('text') + ';text-decoration:none;';

  var state = null;

  function current() {
    var p = (window.location && window.location.pathname) || '';
    for (var i = 0; i < GAMES.length; i++) if ((p + '/').indexOf(GAMES[i].path) === 0) return GAMES[i].id;
    return null;
  }

  function el(tag, css, text) {
    var n = document.createElement(tag);
    if (css) n.style.cssText = css;
    if (text != null) n.textContent = text;
    return n;
  }

  function row(name, blurb, href, tag, dim) {
    var r = el(href ? 'a' : 'div', ROW + (dim ? 'opacity:.5;' : ''));
    if (href) r.setAttribute('href', href);
    var top = el('span', 'display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:16px;font-weight:700;');
    top.appendChild(el('span', '', name));
    if (tag) top.appendChild(el('span', 'flex-shrink:0;font-size:12px;font-weight:600;padding:2px 8px;border-radius:999px;' +
      (dim ? 'background:' + v('surface-alt') + ';color:' + v('text-mute') + ';' : 'background:' + v('accent') + ';color:' + v('accent-text') + ';'), tag));
    r.appendChild(top);
    if (blurb) r.appendChild(el('span', 'font-size:14px;color:' + v('text-mute') + ';', blurb));
    return r;
  }

  function onKey(e) {
    if (!state) return;
    e.stopPropagation();
    if (e.type !== 'keydown') return;
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key !== 'Tab') return;
    var f = state.dialog.querySelectorAll('a[href], button');
    var first = f[0], last = f[f.length - 1], at = document.activeElement;
    if (!state.root.contains(at) || (e.shiftKey ? at === first || at === state.dialog : at === last)) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    }
  }

  function open() {
    if (state) { state.dialog.focus(); return; }
    var here = current();
    var root = el('div', 'position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;' +
      'padding:16px;box-sizing:border-box;background:' + v('backdrop') + ';font:16px/1.4 ' + v('font') + ';color:' + v('text') + ';');
    root.setAttribute('data-hub', '');
    root.setAttribute('data-nodrag', '');
    var dialog = el('div', 'display:flex;flex-direction:column;width:420px;max-width:100%;max-height:calc(100vh - 32px);' +
      'max-height:calc(100dvh - 32px);overflow:hidden;box-sizing:border-box;background:' + v('surface') + ';border-radius:' + v('radius') + ';' +
      'box-shadow:0 0 0 1px var(--hub-line,transparent),0 8px 24px rgba(0,0,0,.18);outline:none;text-align:left;');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-labelledby', 'hub-title');
    dialog.setAttribute('tabindex', '-1');

    var head = el('div', 'padding:16px 16px 12px;');
    var title = el('h2', 'margin:0;font-size:20px;font-weight:700;', '다른 게임');
    title.id = 'hub-title';
    head.appendChild(title);
    var unsubscribe = null;
    var C = window.Coins;
    if (C) {
      var coins = el('p', 'margin:6px 0 0;font-size:14px;font-weight:600;font-variant-numeric:tabular-nums;');
      coins.setAttribute('data-hub-coins', '');
      var show = function (n) { coins.textContent = '코인 ' + n; };
      show(C.balance());
      head.appendChild(coins);
      if (C.subscribe) unsubscribe = C.subscribe(show);
      if (C.persistent && !C.persistent()) head.appendChild(el('p', 'margin:2px 0 0;font-size:13px;color:' + v('text-mute') + ';', '로그인하면 코인이 저장됩니다'));
    }
    dialog.appendChild(head);

    var list = el('div', 'flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;');
    list.setAttribute('data-hub-list', '');
    GAMES.forEach(function (g) {
      var r = g.id === here ? row(g.name, g.blurb, null, '지금 하는 게임', false)
        : g.soon ? row(g.name, g.blurb, null, '준비 중', true)
        : row(g.name, g.blurb, g.path);
      r.setAttribute('data-game', g.id);
      if (g.id === here) r.setAttribute('aria-current', 'page');
      list.appendChild(r);
    });
    var home = row('jikeho.com 홈', null, '/');
    home.setAttribute('data-game', 'home');
    list.appendChild(home);
    dialog.appendChild(list);

    var foot = el('div', 'padding:12px 16px 16px;border-top:1px solid ' + v('line') + ';');
    var shut = el('button', 'display:block;width:100%;min-height:48px;border-radius:' + v('radius') + ';border:1px solid ' + v('line') + ';' +
      'background:' + v('button-bg') + ';color:' + v('button-text') + ';font:inherit;font-weight:600;cursor:pointer;', '닫기');
    shut.setAttribute('type', 'button');
    shut.setAttribute('data-hub-close', '');
    shut.addEventListener('click', close);
    foot.appendChild(shut);
    dialog.appendChild(foot);
    root.appendChild(dialog);

    SWALLOW.forEach(function (t) { root.addEventListener(t, function (e) { e.stopPropagation(); }); });
    root.addEventListener('click', function (e) { if (e.target === root) close(); });
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('keyup', onKey, true);

    var body = document.body;
    state = { root: root, dialog: dialog, unsubscribe: unsubscribe, opener: document.activeElement, overflow: body.style.overflow };
    body.style.overflow = 'hidden';
    body.appendChild(root);
    dialog.focus();
  }

  function close() {
    if (!state) return;
    var s = state;
    state = null;
    if (typeof s.unsubscribe === 'function') s.unsubscribe();
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('keyup', onKey, true);
    if (s.root.parentNode) s.root.parentNode.removeChild(s.root);
    document.body.style.overflow = s.overflow;
    if (s.opener && s.opener.focus) s.opener.focus();
  }

  window.GameHub = { GAMES: GAMES, current: current, open: open, close: close };
})();
