export const STRIP_EXT_ATTRS_SCRIPT = `(function(){
  window.addEventListener("error", function(e) {
    var fromExt = e.filename && e.filename.indexOf("chrome-extension://") === 0;
    var known = e.message && (e.message.indexOf("M_ID") !== -1 || e.message.indexOf("bis_skin_checked") !== -1);
    if (fromExt || known) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }, true);
  window.addEventListener("unhandledrejection", function(e) {
    var msg = e.reason && (e.reason.message || String(e.reason));
    if (msg && msg.indexOf("M_ID") !== -1) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }, true);
  var r=/^(bis_|__processed_)/;
  function c(el){if(!el||el.nodeType!==1||!el.getAttributeNames)return;var n=el.getAttributeNames();for(var i=0;i<n.length;i++)if(r.test(n[i]))el.removeAttribute(n[i]);}
  function w(n){if(!n)return;if(n.nodeType===1){c(n);var a=n.querySelectorAll("*");for(var i=0;i<a.length;i++)c(a[i]);}}
  w(document.documentElement);
  var o=new MutationObserver(function(m){for(var i=0;i<m.length;i++){if(m[i].type==="attributes"&&m[i].target)c(m[i].target);for(var j=0;j<m[i].addedNodes.length;j++)w(m[i].addedNodes[j]);}});
  o.observe(document.documentElement,{attributes:true,childList:true,subtree:true});
  setTimeout(function(){o.disconnect();},5000);
})();`;
