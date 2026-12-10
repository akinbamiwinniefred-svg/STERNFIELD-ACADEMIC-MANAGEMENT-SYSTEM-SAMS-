/* Small, read-only calendar preview for role dashboards. Full editing lives on the Admin calendar page. */
(function () {
  'use strict';
  document.addEventListener('DOMContentLoaded', async function () {
    var root = document.querySelector('[data-calendar-preview]');
    if (!root || !window.SAMS || typeof window.SAMS.getCalendar !== 'function') return;
    var title = root.querySelector('[data-calendar-title]');
    var grid = root.querySelector('[data-calendar-grid]');
    var status = root.querySelector('[data-calendar-status]');
    var events = [];
    var shown = new Date(); shown.setDate(1);
    var monthNames = ['January','February','March','April','May','June','July','August','September','October','November','December'];
    var key = function (d) { return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); };
    var esc = function (v) { return String(v || '').replace(/[&<>"']/g, function (c) { return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]); }); };
    function render() {
      title.textContent = monthNames[shown.getMonth()] + ' ' + shown.getFullYear();
      var first = new Date(shown.getFullYear(), shown.getMonth(), 1);
      var offset = (first.getDay() + 6) % 7;
      var days = new Date(shown.getFullYear(), shown.getMonth()+1, 0).getDate();
      var html = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(function (d) { return '<div class="calendar-day-name">'+d+'</div>'; }).join('');
      for (var i=0;i<42;i++) {
        var day=i-offset+1, date=day<1?new Date(shown.getFullYear(),shown.getMonth(),day):day>days?new Date(shown.getFullYear(),shown.getMonth()+1,day-days):new Date(shown.getFullYear(),shown.getMonth(),day);
        var muted=date.getMonth()!==shown.getMonth(), items=events.filter(function(e){return e.date===key(date)});
        html += '<div class="calendar-cell '+(muted?'muted':'')+'"><div class="calendar-date">'+date.getDate()+'</div>'+items.map(function(e){return '<span class="calendar-event" title="'+esc(e.title)+'">'+esc(e.title)+'</span>';}).join('')+'</div>';
      }
      grid.innerHTML = html;
    }
    try { events = await window.SAMS.getCalendar(); status.textContent = 'Calendar dates saved in this browser preview.'; }
    catch (error) { status.textContent = 'Calendar is unavailable: ' + error.message; }
    root.querySelector('[data-calendar-prev]').addEventListener('click', function(){shown.setMonth(shown.getMonth()-1);render();});
    root.querySelector('[data-calendar-next]').addEventListener('click', function(){shown.setMonth(shown.getMonth()+1);render();});
    root.querySelector('[data-calendar-today]').addEventListener('click', function(){shown=new Date();shown.setDate(1);render();});
    render();
  });
})();
