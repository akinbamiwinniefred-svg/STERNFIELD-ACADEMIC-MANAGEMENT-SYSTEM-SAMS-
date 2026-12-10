
const tEl=id=>document.getElementById(id);
function addTestRow(name="",score="",max="20"){
 const tr=document.createElement("tr");
 tr.innerHTML=`<td><input class="t-name" aria-label="Subject" placeholder="Subject"></td><td><input class="t-score" aria-label="Score" type="number" min="0" step="0.5" placeholder="0"></td><td><input class="t-max" aria-label="Maximum score" type="number" min="1" step="0.5" value="${max}"></td><td class="t-percent">—</td><td><button type="button" class="btn btn-secondary t-remove">Remove</button></td>`;
 tr.querySelector(".t-name").value=name;tr.querySelector(".t-score").value=score;
 tr.querySelectorAll("input").forEach(i=>i.addEventListener("input",updateTestPreview));
 tr.querySelector(".t-remove").addEventListener("click",()=>{tr.remove();updateTestPreview()});
 tEl("testRows").appendChild(tr);updateTestPreview();
}
function testRows(){return [...document.querySelectorAll("#testRows tr")].map(tr=>{let name=tr.querySelector(".t-name").value.trim(),score=Number(tr.querySelector(".t-score").value||0),max=Number(tr.querySelector(".t-max").value||0);if(!name)return null;return {subject:name,score,max,percentage:max>0?score/max*100:0}}).filter(Boolean)}
function grade(p){return p>=75?"A":p>=65?"B":p>=50?"C":p>=40?"D":"F"}
function updateTestPreview(){
 const rows=testRows();document.querySelectorAll("#testRows tr").forEach(tr=>{const s=Number(tr.querySelector(".t-score").value||0),m=Number(tr.querySelector(".t-max").value||0);tr.querySelector(".t-percent").textContent=m>0?(s/m*100).toFixed(1)+"%":"—"});
 const meta={student:tEl("testStudent").value||"—",admission:tEl("testAdmission").value||"—",className:tEl("testClass").value,arm:tEl("testArm").value,term:tEl("testTerm").value,session:tEl("testSession").value,title:tEl("testTitle").value||"Test"};
 tEl("testMeta").textContent=`Student: ${meta.student} · Admission No: ${meta.admission} · Class: ${meta.className} ${meta.arm} · ${meta.term} · ${meta.session} · ${meta.title}`;
 tEl("testPreviewTable").innerHTML=`<table class="test-table"><thead><tr><th>Subject</th><th>Score</th><th>Maximum</th><th>Percentage</th><th>Grade</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${escapeTest(r.subject)}</td><td>${r.score}</td><td>${r.max}</td><td>${r.percentage.toFixed(1)}%</td><td>${grade(r.percentage)}</td></tr>`).join("")}</tbody></table>`;
 const total=rows.reduce((a,r)=>a+r.score,0),maximum=rows.reduce((a,r)=>a+r.max,0);tEl("testTotal").textContent=`Overall: ${maximum?((total/maximum)*100).toFixed(1):"0.0"}% (${total}/${maximum})`;
 return {type:"test",student:meta,subjects:rows,total,maximum,percentage:maximum?total/maximum*100:0};
}
function escapeTest(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
document.addEventListener("DOMContentLoaded",()=>{
 addTestRow("Mathematics","","20");addTestRow("English Language","","20");addTestRow("Basic Science","","20");
 tEl("addTestSubject").addEventListener("click",()=>addTestRow());
 tEl("previewTest").addEventListener("click",updateTestPreview);
 tEl("testForm").addEventListener("input",updateTestPreview);
 tEl("saveTest").addEventListener("click",async()=>{
  const payload=updateTestPreview();if(!payload.student.student.trim()||!payload.subjects.length){tEl("testStatus").textContent="Enter the student's name and at least one subject.";tEl("testStatus").className="status-note error";return}
  try{if(window.SAMS?.submitTestResult){const response=await window.SAMS.submitTestResult(payload);tEl("testStatus").textContent=response.source==="local"?"Test result saved to this browser's preview queue. Admin can review it on this same browser.":"Test result submitted to the school backend.";tEl("testStatus").className="status-note success"}else{localStorage.setItem("sams.testResultDraft",JSON.stringify(payload));tEl("testStatus").textContent="Test result draft prepared in this browser. Once your partner connects the backend, this action will submit it to Admin.";tEl("testStatus").className="status-note success"}}
  catch(e){tEl("testStatus").textContent=e.message+" Your draft remains in this browser.";tEl("testStatus").className="status-note error";localStorage.setItem("sams.testResultDraft",JSON.stringify(payload))}
 });
 updateTestPreview();
});
