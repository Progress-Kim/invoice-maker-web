/* Minimal DOM + storage stub for running the invoice page under QuickJS. */
var VOID_TAGS = { input: 1, br: 1, img: 1, hr: 1, meta: 1, link: 1, path: 1, circle: 1, rect: 1, line: 1, polyline: 1, polygon: 1, stop: 1, use: 1, ellipse: 1, source: 1, text: 0 };
var docRoot = null;
var __docListeners = {};

function __decode(s){
  return String(s)
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');
}

function __El(tag){
  this.tagName = String(tag).toUpperCase();
  this.nodeType = 1;
  this.attrs = {};
  this.children = [];
  this.parentNode = null;
  this._text = '';
  this._classes = [];
  this._listeners = {};
  this.style = {};
  this.value = '';
  this.hidden = false;
  this.disabled = false;
  this.id = '';
  this.className = '';
  this._html = '';
}
Object.defineProperty(__El.prototype, 'className', {
  get: function(){ return this._classes.join(' '); },
  set: function(v){ this._classes = String(v == null ? '' : v).split(/\s+/).filter(Boolean); },
  configurable: true
});
Object.defineProperty(__El.prototype, 'classList', {
  get: function(){
    var self = this;
    if (!this._cl){
      this._cl = {
        add: function(){ for (var i = 0; i < arguments.length; i++){ if (self._classes.indexOf(arguments[i]) < 0) self._classes.push(arguments[i]); } },
        remove: function(){ for (var i = 0; i < arguments.length; i++){ var k = self._classes.indexOf(arguments[i]); if (k >= 0) self._classes.splice(k, 1); } },
        contains: function(c){ return self._classes.indexOf(c) >= 0; },
        toggle: function(c, force){
          var has = self._classes.indexOf(c) >= 0;
          var on = force === undefined ? !has : !!force;
          if (on && !has) self._classes.push(c);
          if (!on && has) self._classes.splice(self._classes.indexOf(c), 1);
          return on;
        }
      };
    }
    return this._cl;
  },
  configurable: true
});
Object.defineProperty(__El.prototype, 'firstChild', {
  get: function(){ return this.children.length ? this.children[0] : null; },
  configurable: true
});
Object.defineProperty(__El.prototype, 'childrenCount', {
  get: function(){ return this.children.length; },
  configurable: true
});
Object.defineProperty(__El.prototype, 'textContent', {
  get: function(){
    if (this._text) return this._text;
    var out = '';
    for (var i = 0; i < this.children.length; i++){
      var c = this.children[i];
      out += c.nodeType === 3 ? c.data : c.textContent;
    }
    return out;
  },
  set: function(v){ this.children = []; this._text = String(v); },
  configurable: true
});
Object.defineProperty(__El.prototype, 'innerHTML', {
  get: function(){ return this._html; },
  set: function(v){
    this.children = [];
    this._text = '';
    this._html = String(v == null ? '' : v);
    __parse(this._html, this);
  },
  configurable: true
});
__El.prototype.appendChild = function(node){
  if (node.parentNode) node.parentNode.removeChild(node);
  node.parentNode = this;
  this.children.push(node);
  return node;
};
__El.prototype.insertBefore = function(node, ref){
  var i = ref ? this.children.indexOf(ref) : -1;
  if (node.parentNode) node.parentNode.removeChild(node);
  node.parentNode = this;
  if (i < 0) this.children.push(node); else this.children.splice(i, 0, node);
  return node;
};
__El.prototype.removeChild = function(node){
  var i = this.children.indexOf(node);
  if (i >= 0) this.children.splice(i, 1);
  node.parentNode = null;
  return node;
};
__El.prototype.remove = function(){ if (this.parentNode) this.parentNode.removeChild(this); };
__El.prototype.setAttribute = function(k, v){ __applyAttr(this, String(k).toLowerCase(), String(v)); };
__El.prototype.getAttribute = function(k){
  var v = this.attrs[String(k).toLowerCase()];
  return v === undefined ? null : v;
};
__El.prototype.removeAttribute = function(k){ delete this.attrs[String(k).toLowerCase()]; };
__El.prototype.addEventListener = function(t, fn){ (this._listeners[t] = this._listeners[t] || []).push(fn); };
__El.prototype.removeEventListener = function(){};
__El.prototype.focus = function(){ document.activeElement = this; __fire(this, 'focus'); };
__El.prototype.blur = function(){ if (document.activeElement === this) document.activeElement = null; __fire(this, 'blur'); };
__El.prototype.click = function(){ __fire(this, 'click'); };
__El.prototype.querySelectorAll = function(sel){ return __walkAll(this, sel); };
__El.prototype.querySelector = function(sel){ return __walkFirst(this, sel); };
__El.prototype.closest = function(sel){
  var n = this;
  while (n){ if (n.nodeType === 1 && __matches(n, sel)) return n; n = n.parentNode; }
  return null;
};
__El.prototype.contains = function(node){
  var n = node;
  while (n){ if (n === this) return true; n = n.parentNode; }
  return false;
};

function __applyAttr(el, k, v){
  el.attrs[k] = v;
  if (k === 'id') el.id = v;
  else if (k === 'class') el.className = v;
  else if (k === 'hidden') el.hidden = true;
  else if (k === 'disabled') el.disabled = true;
  else if (k === 'value') el.value = v;
}

function __matches(el, sel){
  if (!el || el.nodeType !== 1 || !sel) return false;
  var parts = String(sel).trim().match(/(^[a-zA-Z][a-zA-Z0-9-]*)|(\.[a-zA-Z0-9_-]+)|(\[[^\]]+\])/g);
  if (!parts) return false;
  for (var i = 0; i < parts.length; i++){
    var p = parts[i];
    if (p.charAt(0) === '.'){
      if (el._classes.indexOf(p.slice(1)) < 0) return false;
    } else if (p.charAt(0) === '['){
      var body = p.slice(1, -1);
      var eq = body.indexOf('=');
      if (eq < 0){
        if (el.getAttribute(body.trim()) === null) return false;
      } else {
        var k = body.slice(0, eq).trim();
        var v = body.slice(eq + 1).trim().replace(/^["']/, '').replace(/["']$/, '');
        if (el.getAttribute(k) !== v) return false;
      }
    } else if (p.charAt(0) !== '_'){
      if (el.tagName !== p.toUpperCase()) return false;
    }
  }
  return true;
}

function __walkAll(root, sel){
  var out = [];
  (function walk(node){
    for (var i = 0; i < node.children.length; i++){
      var c = node.children[i];
      if (c.nodeType !== 1) continue;
      if (__matches(c, sel)) out.push(c);
      walk(c);
    }
  })(root);
  return out;
}
function __walkFirst(root, sel){
  var all = __walkAll(root, sel);
  return all.length ? all[0] : null;
}

function __parse(html, parent){
  var i = 0;
  var stack = [parent];
  function addText(s){
    if (!s) return;
    var p = stack[stack.length - 1];
    p.children.push({ nodeType: 3, data: __decode(s), parentNode: p });
  }
  while (i < html.length){
    var lt = html.indexOf('<', i);
    if (lt < 0){ addText(html.slice(i)); break; }
    if (lt > i) addText(html.slice(i, lt));
    if (html.substr(lt, 4) === '<!--'){
      var ce = html.indexOf('-->', lt);
      i = ce < 0 ? html.length : ce + 3;
      continue;
    }
    var gt = html.indexOf('>', lt);
    if (gt < 0){ addText(html.slice(lt)); break; }
    var raw = html.slice(lt + 1, gt);
    i = gt + 1;
    if (raw.charAt(0) === '/'){
      var nm = raw.slice(1).trim().toLowerCase();
      for (var s2 = stack.length - 1; s2 > 0; s2--){
        if (stack[s2].tagName.toLowerCase() === nm){ stack.length = s2; break; }
      }
      continue;
    }
    var selfClose = /\/\s*$/.test(raw);
    if (selfClose) raw = raw.replace(/\/\s*$/, '');
    var m = raw.match(/^([a-zA-Z][a-zA-Z0-9:-]*)/);
    if (!m) continue;
    var tag = m[1].toLowerCase();
    var el = new __El(tag);
    var rest = raw.slice(m[1].length);
    var re = /([^\s=\/]+)(?:\s*=\s*"([^"]*)"|\s*=\s*'([^']*)'|\s*=\s*([^\s"'>]+))?/g;
    var am;
    while ((am = re.exec(rest))){
      var val = am[2] !== undefined ? am[2] : (am[3] !== undefined ? am[3] : (am[4] !== undefined ? am[4] : ''));
      __applyAttr(el, am[1].toLowerCase(), __decode(val));
    }
    var top = stack[stack.length - 1];
    el.parentNode = top;
    top.children.push(el);
    if (!selfClose && !VOID_TAGS[tag]) stack.push(el);
  }
}

function __load(attrStr, html){
  var body = new __El('body');
  var re = /([^\s=]+)(?:\s*=\s*"([^"]*)")?/g, m;
  while ((m = re.exec(attrStr))) if (m[1]) __applyAttr(body, m[1].toLowerCase(), __decode(m[2] || ''));
  __parse(html, body);
  docRoot = new __El('html');
  docRoot.appendChild(body);
  document.body = body;
  document.documentElement = docRoot;
}

var document = {
  readyState: 'complete',
  activeElement: null,
  _listeners: __docListeners,
  body: null,
  documentElement: null,
  createElement: function(tag){ return new __El(tag); },
  getElementById: function(id){
    var hit = null;
    (function walk(node){
      if (hit) return;
      for (var i = 0; i < node.children.length; i++){
        var c = node.children[i];
        if (c.nodeType !== 1) continue;
        if (c.id === id){ hit = c; return; }
        walk(c);
        if (hit) return;
      }
    })(docRoot);
    return hit;
  },
  querySelector: function(sel){ return __walkFirst(docRoot, sel); },
  querySelectorAll: function(sel){ return __walkAll(docRoot, sel); },
  addEventListener: function(t, fn){ (__docListeners[t] = __docListeners[t] || []).push(fn); },
  removeEventListener: function(){}
};

function __fire(el, type, extra){
  var e = { type: type, target: el, preventDefault: function(){}, stopPropagation: function(){} };
  if (extra) for (var k in extra) e[k] = extra[k];
  var node = el;
  while (node){
    var hs = node._listeners && node._listeners[type];
    if (hs) for (var i = 0; i < hs.length; i++) hs[i].call(node, e);
    node = node.parentNode;
  }
  var dh = __docListeners[type];
  if (dh) for (var j = 0; j < dh.length; j++) dh[j].call(document, e);
}

var __store = {};
var localStorage = {
  get length(){ return Object.keys(__store).length; },
  key: function(i){ return Object.keys(__store)[i]; },
  getItem: function(k){ return Object.prototype.hasOwnProperty.call(__store, k) ? __store[k] : null; },
  setItem: function(k, v){ __store[k] = String(v); },
  removeItem: function(k){ delete __store[k]; },
  clear: function(){ __store = {}; }
};
var __sstore = {};
var sessionStorage = {
  getItem: function(k){ return Object.prototype.hasOwnProperty.call(__sstore, k) ? __sstore[k] : null; },
  setItem: function(k, v){ __sstore[k] = String(v); },
  removeItem: function(k){ delete __sstore[k]; }
};
function setTimeout(){ return 0; }
function clearTimeout(){}
var window = { scrollTo: function(){}, location: { href: '' } };
