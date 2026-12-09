/* QuickJS 테스트용 브라우저 API 대역: fetch / AbortController / setTimeout / navigator */

var __fetchLog = [];
var __fetchPlan = [];
var __timers = [];

function setTimeout(fn, ms){
  __timers.push({ fn: fn, ms: Number(ms) || 0, done: false, canceled: false });
  return __timers.length;
}
function clearTimeout(id){
  var t = __timers[Number(id) - 1];
  if (t) t.canceled = true;
}
function fireTimer(ms){
  var n = 0;
  for (var i = 0; i < __timers.length; i++){
    var t = __timers[i];
    if (!t.done && !t.canceled && t.ms === ms){
      t.done = true;
      try { t.fn(); } catch (e) { __timerErrors.push(String(e && e.message || e)); }
      n++;
    }
  }
  return n;
}
var __timerErrors = [];

function AbortController(){
  var cbs = [];
  var self = this;
  this.signal = {
    aborted: false,
    addEventListener: function(type, fn){ if (type === 'abort') cbs.push(fn); }
  };
  this.abort = function(){
    if (self.signal.aborted) return;
    self.signal.aborted = true;
    for (var i = 0; i < cbs.length; i++){
      try { cbs[i](); } catch (e) {}
    }
  };
}

function setLanguage(lang){
  globalThis.navigator = { language: lang };
  return globalThis.navigator;
}
function setFetchPlan(list){
  __fetchPlan = list.slice();
}

/* fetch 대역: plan의 step을 차례로 소비한다.
   {body:'...'} 성공 / {reject:true} 네트워크 실패 / {hang:true} 응답 없음(타임아웃용) */
globalThis.fetch = function(url, opts){
  var rec = { url: String(url), hasSignal: !!(opts && opts.signal), aborted: false };
  __fetchLog.push(rec);
  var step = __fetchPlan.length ? __fetchPlan.shift() : { reject: true };
  return new Promise(function(resolve, reject){
    if (step.hang){
      if (opts && opts.signal && opts.signal.addEventListener){
        opts.signal.addEventListener('abort', function(){
          rec.aborted = true;
          reject(new Error('aborted'));
        });
      }
      return;
    }
    if (step.reject){ reject(new Error('network error')); return; }
    resolve({
      ok: step.ok !== false,
      status: step.status || 200,
      text: function(){ return Promise.resolve(step.body || ''); }
    });
  });
};
