/* Firebase compat SDK 대역 (tests/run_auth.py 전용)
   실제 앱은 https://www.gstatic.com/firebasejs/10.14.1/ 의 compat SDK 를 쓰지만,
   여기서는 같은 호출 모양(initializeApp/auth/firestore)만 흉내 내서
   로그인·Firestore 읽기/쓰기 코드를 브라우저 없이 검사한다.

   __fbInstall() 로 globalThis.firebase 에 붙인다 (SDK 지연 로딩 순서 테스트를 위해
   자동으로 붙이지 않는다). */

var __fb = {
  docs: {},          /* 'users/{uid}/app/state' → 문서 데이터 */
  calls: [],         /* { fn, ... } 호출 기록 */
  user: null,
  authCb: null,
  nextUser: null,
  popupError: null,
  emailError: null,
  createError: null,
  signOutError: null,
  redirectResult: null
};
globalThis.__fb = __fb;

function __fbCopy(v){
  return v === undefined ? undefined : JSON.parse(JSON.stringify(v));
}

/* Firestore set(..., {merge:true}) 처럼 중첩 맵은 합치고 배열은 교체한다 */
function __fbMerge(base, patch){
  var out = __fbCopy(base || {});
  Object.keys(patch || {}).forEach(function(k){
    var v = patch[k];
    var vIsMap = v && typeof v === 'object' && Object.prototype.toString.call(v) !== '[object Array]';
    var oIsMap = out[k] && typeof out[k] === 'object' && Object.prototype.toString.call(out[k]) !== '[object Array]';
    out[k] = (vIsMap && oIsMap) ? __fbMerge(out[k], v) : __fbCopy(v);
  });
  return out;
}

function __fbDocRef(path){
  return {
    get: function(){
      __fb.calls.push({ fn: 'get', path: path });
      if (__fb.getError) return Promise.reject(__fb.getError);
      var d = __fb.docs[path];
      return Promise.resolve({
        exists: function(){ return !!d; },
        data: function(){ return __fbCopy(d); }
      });
    },
    set: function(data, opts){
      __fb.calls.push({ fn: 'set', path: path, data: __fbCopy(data), opts: opts });
      if (__fb.setError) return Promise.reject(__fb.setError);
      __fb.docs[path] = __fbMerge(__fb.docs[path] || {}, data);
      return Promise.resolve();
    }
  };
}

var __firebaseMock = { apps: [] };
__firebaseMock.initializeApp = function(cfg){
  __fb.calls.push({ fn: 'initializeApp', config: __fbCopy(cfg) });
  __firebaseMock.apps.push({ name: '[DEFAULT]' });
  return { name: '[DEFAULT]' };
};
__firebaseMock.app = function(){ return __firebaseMock.apps[0]; };
__firebaseMock.auth = function(){ return __fb.auth; };
__firebaseMock.firestore = function(){ return __fb.firestore; };

__firebaseMock.auth = function(){ return __fb.auth; };
__firebaseMock.auth.GoogleAuthProvider = function(){
  this.providerId = 'google.com';
  this.addScope = function(){ return this; };
};

function __fbDefaultUser(){
  return { uid: 'u1', email: 'seungbin@example.com', displayName: '김승빈' };
}

__fb.auth = {
  onAuthStateChanged: function(cb){
    __fb.calls.push({ fn: 'onAuthStateChanged' });
    __fb.authCb = cb;
    if (__fb.user) cb(__fb.user);
    return function(){ __fb.authCb = null; };
  },
  signInWithPopup: function(provider){
    __fb.calls.push({ fn: 'signInWithPopup', provider: provider && provider.providerId });
    if (__fb.popupError) return Promise.reject(__fb.popupError);
    __fb.user = __fb.nextUser || __fbDefaultUser();
    if (__fb.authCb) __fb.authCb(__fb.user);
    return Promise.resolve({ user: __fb.user });
  },
  signInWithRedirect: function(provider){
    __fb.calls.push({ fn: 'signInWithRedirect', provider: provider && provider.providerId });
    if (__fb.redirectError) return Promise.reject(__fb.redirectError);
    return Promise.resolve();
  },
  signInWithEmailAndPassword: function(email, pass){
    __fb.calls.push({ fn: 'signInWithEmailAndPassword', email: email, password: pass });
    if (__fb.emailError) return Promise.reject(__fb.emailError);
    __fb.user = __fb.nextUser || { uid: 'u2', email: email, displayName: '' };
    if (__fb.authCb) __fb.authCb(__fb.user);
    return Promise.resolve({ user: __fb.user });
  },
  createUserWithEmailAndPassword: function(email, pass){
    __fb.calls.push({ fn: 'createUserWithEmailAndPassword', email: email, password: pass });
    if (__fb.createError) return Promise.reject(__fb.createError);
    __fb.user = __fb.nextUser || { uid: 'u3', email: email, displayName: '' };
    if (__fb.authCb) __fb.authCb(__fb.user);
    return Promise.resolve({ user: __fb.user });
  },
  signOut: function(){
    __fb.calls.push({ fn: 'signOut' });
    if (__fb.signOutError) return Promise.reject(__fb.signOutError);
    __fb.user = null;
    if (__fb.authCb) __fb.authCb(null);
    return Promise.resolve();
  },
  getRedirectResult: function(){
    __fb.calls.push({ fn: 'getRedirectResult' });
    return Promise.resolve(__fb.redirectResult);
  }
};

__fb.firestore = {
  collection: function(name){
    return {
      doc: function(id){
        return {
          collection: function(sub){
            return {
              doc: function(docId){
                return __fbDocRef(name + '/' + id + '/' + sub + '/' + docId);
              }
            };
          }
        };
      }
    };
  }
};

function __fbInstall(){
  globalThis.firebase = __firebaseMock;
  return __firebaseMock;
}
globalThis.__fbInstall = __fbInstall;
globalThis.__firebaseMock = __firebaseMock;

function __fbCalls(fn){
  return __fb.calls.filter(function(c){ return c.fn === fn; });
}
globalThis.__fbCalls = __fbCalls;
