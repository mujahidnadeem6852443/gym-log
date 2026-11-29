// Loaded before app.js on purpose: if app.js fails to start for any reason
// (a half-updated cache, bad data), this still runs and offers a way out
// instead of leaving the logo on screen forever. It never touches your saved
// workouts — it only clears the app's cached files and reloads.
(function(){
  setTimeout(function(){
    var splash = document.getElementById('splashScreen');
    if(!splash || splash.classList.contains('hide')) return;

    var box = document.createElement('div');
    box.style.cssText = 'margin-top:28px;max-width:290px;text-align:center;color:#ececee;font:14px/1.5 -apple-system,system-ui,sans-serif;';
    var msg = document.createElement('div');
    msg.textContent = 'Gym Log is taking too long to start. Your workouts are safe on this device.';
    var btn = document.createElement('button');
    btn.textContent = 'Fix and reload';
    btn.style.cssText = 'margin-top:14px;padding:12px 22px;border:none;border-radius:10px;background:#4da8ff;color:#04121f;font:700 14px -apple-system,system-ui,sans-serif;';
    btn.addEventListener('click', function(){
      btn.disabled = true; btn.textContent = 'Reloading…';
      var jobs = [];
      if(navigator.serviceWorker && navigator.serviceWorker.getRegistrations){
        jobs.push(navigator.serviceWorker.getRegistrations().then(function(rs){ return Promise.all(rs.map(function(r){ return r.unregister(); })); }));
      }
      if(window.caches && caches.keys){
        jobs.push(caches.keys().then(function(ks){ return Promise.all(ks.map(function(k){ return caches.delete(k); })); }));
      }
      Promise.all(jobs).catch(function(){}).then(function(){ location.reload(); });
    });
    box.appendChild(msg); box.appendChild(btn);
    splash.appendChild(box);
  }, 8000);
})();
