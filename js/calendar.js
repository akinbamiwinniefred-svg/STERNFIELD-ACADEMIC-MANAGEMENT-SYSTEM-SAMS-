
(function(){
 const $=id=>document.getElementById(id), monthNames=["January","February","March","April","May","June","July","August","September","October","November","December"];
 let shown=new Date();shown.setDate(1);let events=[];
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const localDate=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
 const isAdmin=document.body.dataset.calendarRole==="admin";
 function render(){
  $("calendarTitle").textContent=monthNames[shown.getMonth()]+" "+shown.getFullYear();
  const first=new Date(shown.getFullYear(),shown.getMonth(),1),start=(first.getDay()+6)%7,days=new Date(shown.getFullYear(),shown.getMonth()+1,0).getDate();
  const prevDays=new Date(shown.getFullYear(),shown.getMonth(),0).getDate();
  const names=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
  let html=names.map(n=>`<div class="calendar-day-name">${n}</div>`).join("");
  for(let i=0;i<42;i++){
   let day=i-start+1,date,muted=false;
   if(day<1){date=new Date(shown.getFullYear(),shown.getMonth()-1,prevDays+day);muted=true}
   else if(day>days){date=new Date(shown.getFullYear(),shown.getMonth()+1,day-days);muted=true}
   else date=new Date(shown.getFullYear(),shown.getMonth(),day);
   const key=localDate(date),items=events.filter(e=>e.date===key);
   html+=`<div class="calendar-cell ${muted?"muted":""}"><div class="calendar-date">${date.getDate()}</div>${items.map(e=>`<span class="calendar-event" title="${esc(e.title)}">${esc(e.title)}</span>`).join("")}</div>`;
  }
  $("calendarGrid").innerHTML=html;
  const upcoming=events.filter(e=>e.date>=localDate(new Date())).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,8);
  $("upcomingEvents").innerHTML=upcoming.length?upcoming.map(e=>`<div class="status-note" style="margin:8px 0"><b>${esc(e.title)}</b><br>${esc(e.date)}${e.time?" · "+esc(e.time):""}${e.category?" · "+esc(e.category):""}${isAdmin?`<div class="event-actions" style="margin-top:8px"><button class="btn btn-secondary" data-edit="${esc(e.id)}">Edit</button><button class="btn btn-secondary" data-delete="${esc(e.id)}">Delete</button></div>`:""}</div>`).join(""):'<div class="empty">No upcoming events have been added.</div>';
 }
 async function load(){try{events=await window.SAMS.getCalendar();render();$("calendarStatus").textContent=window.SAMS.backendConfigured?"Calendar loaded from the school backend.":"Preview mode: calendar changes are saved only in this browser until the backend is connected."}catch(e){$("calendarStatus").textContent="Could not load calendar: "+e.message;$("calendarStatus").className="status-note error"}}
 function resetForm(){if(!$("eventForm"))return;$("eventForm").reset();$("eventId").value="";$("eventSave").textContent="Save event"}
 function edit(id){const e=events.find(x=>String(x.id)===String(id));if(!e)return;$("eventId").value=e.id;$("eventTitle").value=e.title||"";$("eventDate").value=e.date||"";$("eventTime").value=e.time||"";$("eventCategory").value=e.category||"Academic";$("eventAudience").value=e.audience||"All";$("eventDescription").value=e.description||"";$("eventSave").textContent="Update event";$("eventTitle").focus()}
 document.addEventListener("DOMContentLoaded",()=>{
  const activeSection = (() => { try { return localStorage.getItem("sams.activeSection") || "college"; } catch { return "college"; } })();
  const audience = $("eventAudience");
  const sectionNames = { preschool: "Preschool", "lower-primary": "Lower Primary", "upper-primary": "Upper Primary", college: "College" };
  const sectionLabel = sectionNames[activeSection] || "College";
  const topTitle = document.querySelector(".topbar b");
  const topPill = document.querySelector(".topbar .pill");
  if (topTitle) topTitle.textContent = (isAdmin ? sectionLabel + " Administrator Workspace" : sectionLabel + " Workspace");
  if (topPill) topPill.textContent = sectionLabel;
  const pageHeading = document.querySelector(".content h1");
  if (pageHeading && /School Calendar/i.test(pageHeading.textContent)) pageHeading.textContent = sectionLabel + " School Calendar";
  if (audience && activeSection !== "college") [...audience.options].forEach(option => { if (["JS", "SS"].includes(option.value)) option.remove(); });
  $("calendarPrev")?.addEventListener("click",()=>{shown.setMonth(shown.getMonth()-1);render()});
  $("calendarNext")?.addEventListener("click",()=>{shown.setMonth(shown.getMonth()+1);render()});
  $("calendarToday")?.addEventListener("click",()=>{shown=new Date();shown.setDate(1);render()});
  $("upcomingEvents")?.addEventListener("click",async ev=>{
   const editBtn=ev.target.closest("[data-edit]"),delBtn=ev.target.closest("[data-delete]");
   if(editBtn)edit(editBtn.dataset.edit);
   if(delBtn&&confirm("Delete this calendar event?")){try{await window.SAMS.deleteEvent(delBtn.dataset.delete);await load()}catch(e){$("calendarStatus").textContent=e.message;$("calendarStatus").className="status-note error"}}
  });
  $("eventForm")?.addEventListener("submit",async ev=>{
   ev.preventDefault();const payload={title:$("eventTitle").value.trim(),date:$("eventDate").value,time:$("eventTime").value,category:$("eventCategory").value,audience:$("eventAudience").value,description:$("eventDescription").value.trim()};
   if(!payload.title||!payload.date)return;
   try{const id=$("eventId").value;if(id)await window.SAMS.updateEvent(id,payload);else await window.SAMS.createEvent(payload);resetForm();await load();$("calendarStatus").className="status-note success";$("calendarStatus").textContent=window.SAMS.backendConfigured?"Calendar event saved to the backend.":"Calendar event saved in this browser preview."}
   catch(e){$("calendarStatus").className="status-note error";$("calendarStatus").textContent="Could not save event: "+e.message}
  });
  $("eventCancel")?.addEventListener("click",resetForm);
  load();
 });
})();
