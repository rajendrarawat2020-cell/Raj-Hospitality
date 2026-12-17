// Raj Hospitality - starter app. Add Firebase config below to enable cloud login/sync.
import { firebaseConfig } from "./firebase-config.js";
import { jsPDF } from "jspdf";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithCredential, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
// Firebase Storage is deliberately not used.
const $=id=>document.getElementById(id), money=n=>"₹"+Number(n||0).toLocaleString("en-IN"), today=()=>new Date().toISOString().slice(0,10);
let db,auth,user=null,cloud=false,unsubscribe=null;
let state={bookings:[],docs:[],allowedEmails:[],hotels:[{id:"hotel-aries-pushkar",name:"Hotel Aries Pushkar",address:"Pushkar Bypass Road, Pushkar, Rajasthan 305022"}],currentHotelId:"hotel-aries-pushkar"};
function ensureHotels(){if(!Array.isArray(state.hotels)||!state.hotels.length)state.hotels=[{id:"hotel-aries-pushkar",name:"Hotel Aries Pushkar",address:"Pushkar Bypass Road, Pushkar, Rajasthan 305022"}];if(!state.currentHotelId||!state.hotels.some(h=>h.id===state.currentHotelId))state.currentHotelId=state.hotels[0].id;for(const b of state.bookings||[])if(!b.hotelId)b.hotelId=state.hotels[0].id;for(const d of state.docs||[])if(!d.hotelId)d.hotelId=state.hotels[0].id;}
function currentHotel(){return state.hotels.find(h=>h.id===state.currentHotelId)||state.hotels[0];}
function hotelBookings(){return state.bookings.filter(b=>b.hotelId===state.currentHotelId);}
const localKey="rajHospitalityDataV1";
function loadLocal(){try{state={...state,...JSON.parse(localStorage.getItem(localKey)||"{}")}}catch{}}
function saveLocal(){try{localStorage.setItem(localKey,JSON.stringify(state));}catch(e){console.error(e);alert("इस डिवाइस में स्टोरेज उपलब्ध नहीं है। Backup डाउनलोड करें।");}}
function uid(){return crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random().toString(16).slice(2)}
function esc(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
async function persist(){saveLocal();if(cloud&&user){try{await setDoc(doc(db,"workspaces","main"),state);}catch(e){console.error(e);alert("Cloud Sync नहीं हुआ: "+(e.message||e));throw e;}}}
function active(){return hotelBookings().filter(b=>!b.cancelled)}
function bookingRows(items){if(!items.length)return '<div class="empty">कोई Booking नहीं मिली।</div>';return [...items].sort((a,b)=>(a.checkIn||"").localeCompare(b.checkIn||"")).map(b=>`<div class="booking"><div><div class="name" data-open="${b.id}">${esc(b.guestName)}</div><small>${esc(b.checkIn)} → ${esc(b.checkOut)} · ${esc(b.bookingType||"")}</small></div><div class="right"><button data-open="${b.id}">Details</button>${!b.cancelled?`<button data-edit="${b.id}">Edit</button><button data-voucher="${b.id}">Voucher</button><button data-cancel="${b.id}">Cancel</button>`:`<button data-restore="${b.id}">Restore</button><button data-open="${b.id}">View</button>`}</div></div>`).join("")}
function render(){ensureHotels();const a=active(),c=hotelBookings().filter(b=>b.cancelled);$("currentHotelLabel").textContent=currentHotel()?.name||"Hotel Aries Pushkar";$("dashHotelName").textContent=currentHotel()?.name||"Hotel Aries Pushkar";renderHotels();$("statActive").textContent=a.length;$("statCancelled").textContent=c.length;$("statTotal").textContent=money(a.reduce((n,b)=>n+Number(b.totalAmount||0),0));$("statDue").textContent=money(a.reduce((n,b)=>n+Math.max(0,Number(b.totalAmount||0)-Number(b.advanceAmount||0)),0));
$("allList").innerHTML=bookingRows(a);$("eventList").innerHTML=bookingRows(a.filter(b=>b.bookingType==="Event"));$("fitList").innerHTML=bookingRows(a.filter(b=>b.bookingType!=="Event"));$("cancelList").innerHTML=bookingRows(c);
const q=($("searchAll").value||"").toLowerCase();if(q)$("allList").innerHTML=bookingRows(a.filter(b=>[b.guestName,b.serialNo,b.id,b.checkIn,b.checkOut].join(" ").toLowerCase().includes(q)));
const next=new Date();next.setDate(next.getDate()+7);const end=next.toISOString().slice(0,10);const soon=a.filter(b=>(b.checkIn>=today()&&b.checkIn<=end)||(b.checkOut>=today()&&b.checkOut<=end));$("upcoming").innerHTML=bookingRows(soon);$("recent").innerHTML=bookingRows([...a].slice(-5).reverse());renderDocs();renderEmails();renderVoucherList();}

function renderHotels(){
 const sel=$("hotelSwitch");if(!sel)return;
 sel.innerHTML=state.hotels.map(h=>'<option value="'+esc(h.id)+'" '+(h.id===state.currentHotelId?'selected':'')+'>'+esc(h.name)+'</option>').join("");
 $("hotelList").innerHTML=state.hotels.map(h=>{
  const count=state.bookings.filter(b=>b.hotelId===h.id).length;
  return '<div class="detailrow"><b>'+esc(h.name)+'</b><div class="muted">'+esc(h.address||"")+' · '+count+' Bookings</div><div class="actions"><button data-hotel-edit="'+esc(h.id)+'">Edit</button><button class="danger" data-hotel-delete="'+esc(h.id)+'">Delete</button></div></div>';
 }).join("");
}
$("hotelSwitch").onchange=async e=>{state.currentHotelId=e.target.value;await persist();render();};
$("addHotel").onclick=async()=>{
 const name=prompt("Hotel का नाम दर्ज करें");if(!name||!name.trim())return;
 const address=prompt("Hotel का पता (वैकल्पिक)","")||"";
 const id=uid();state.hotels.push({id,name:name.trim(),address});state.currentHotelId=id;
 await persist();render();
};
document.addEventListener("click",async e=>{
 const edit=e.target.closest("[data-hotel-edit]"),del=e.target.closest("[data-hotel-delete]");
 if(edit){const h=state.hotels.find(x=>x.id===edit.dataset.hotelEdit);if(!h)return;
  const name=prompt("Hotel का नाम बदलें",h.name);if(!name||!name.trim())return;
  const address=prompt("Hotel का पता बदलें",h.address||"");h.name=name.trim();h.address=address||"";
  await persist();render();
 }
 if(del){const id=del.dataset.hotelDelete,h=state.hotels.find(x=>x.id===id);if(!h)return;
  const count=state.bookings.filter(b=>b.hotelId===id).length+state.docs.filter(d=>d.hotelId===id).length;
  if(count)return alert("इस Hotel में "+count+" Booking/Document रिकॉर्ड हैं। डेटा सुरक्षित रखने के लिए इसे अभी Delete नहीं किया जा सकता।");
  if(state.hotels.length===1)return alert("कम-से-कम एक Hotel रखना जरूरी है।");
  if(!confirm('"'+h.name+'" को Delete करें?'))return;
  state.hotels=state.hotels.filter(x=>x.id!==id);
  if(state.currentHotelId===id)state.currentHotelId=state.hotels[0].id;
  await persist();render();
 }
});

function openBooking(type="Event",b=null){$("bookingForm").reset();$("bookingId").value=b?.id||"";$("formTitle").textContent=b?"Edit Booking":"Add Booking";$("bookingType").value=b?.bookingType||type;for(const id of ["guestName","checkIn","checkOut","mobile","guestEmail","guestId","serialNo","roomCategory","mealPlan","bookingStatus","notes"])$(id).value=b?.[({guestEmail:"guestEmail",guestId:"guestId"})[id]||id]||({bookingStatus:"Confirmed",mealPlan:"EP"}[id]||"");for(const [id,key,def] of [["roomCount","roomCount",1],["adults","adults",2],["children","children",0],["totalAmount","totalAmount",0],["advanceAmount","advanceAmount",0]])$(id).value=b?.[key]??def;$("remainingPreview").textContent=money(Number($("totalAmount").value)-Number($("advanceAmount").value));$("bookingDialog").showModal();}
function showDetails(id){const b=state.bookings.find(x=>x.id===id);if(!b)return;const due=Math.max(0,Number(b.totalAmount||0)-Number(b.advanceAmount||0));$("detailContent").innerHTML=`<div class="detailrow"><b>Hotel</b>${esc(state.hotels.find(h=>h.id===b.hotelId)?.name||currentHotel()?.name||"")}</div><div class="detailrow"><b>Guest</b>${esc(b.guestName)}</div><div class="detailrow"><b>Booking Type / Status</b>${esc(b.bookingType)} <span class="tag">${b.cancelled?"CANCELLED":esc(b.bookingStatus)}</span></div><div class="detailrow"><b>Check-in / Check-out</b>${esc(b.checkIn)} / ${esc(b.checkOut)}</div><div class="detailrow"><b>Mobile / Email</b>${esc(b.mobile)} / ${esc(b.guestEmail||"")}</div><div class="detailrow"><b>Guest ID</b>${esc(b.guestId||"—")}</div><div class="detailrow"><b>Room / Rooms</b>${esc(b.roomCategory||"—")} / ${esc(b.roomCount||1)}</div><div class="detailrow"><b>Adults / Children</b>${esc(b.adults??2)} / ${esc(b.children??0)}</div><div class="detailrow"><b>Meal Plan</b>${esc(b.mealPlan||"EP")}</div><div class="detailrow"><b>Total / Advance / Balance</b>${money(b.totalAmount)} / ${money(b.advanceAmount)} / ${money(due)}</div><div class="detailrow"><b>Special Request / Notes</b>${esc(b.notes||"—")}</div><div class="detailrow"><b>Voucher History</b>${(b.vouchers||[]).length} voucher(s)</div>${(b.cancellationHistory||[]).length?`<h3>Cancellation History</h3>${b.cancellationHistory.map(x=>`<p class="danger">${esc(x.date)} — ${esc(x.reason)}</p>`).join("")}`:b.cancelled?`<p class="danger">Cancelled: ${esc(b.cancelDate||"")} — ${esc(b.cancelReason||"")}</p>`:""}<div class="actions"><button class="primary" data-voucher="${b.id}">Generate Voucher</button><button data-edit="${b.id}">Edit Booking</button></div>`;$("detailDialog").dataset.id=id;$("detailDialog").showModal();}
async function uploadPdf(file,path){if(!file)return null;return {name:file.name,localOnly:true};}
$("bookingForm").onsubmit=async e=>{e.preventDefault();if($("checkOut").value<=$("checkIn").value)return alert("Check-out date, check-in date के बाद होनी चाहिए।");if(Number($("advanceAmount").value||0)>Number($("totalAmount").value||0))return alert("Advance, Total Booking Amount से अधिक नहीं हो सकता।");const id=$("bookingId").value||uid();let b=state.bookings.find(x=>x.id===id)||{id,createdAt:new Date().toISOString(),vouchers:[],hotelId:state.currentHotelId};b.hotelId=b.hotelId||state.currentHotelId;Object.assign(b,{guestName:$("guestName").value.trim(),bookingType:$("bookingType").value,checkIn:$("checkIn").value,checkOut:$("checkOut").value,mobile:$("mobile").value,guestEmail:$("guestEmail").value,guestId:$("guestId").value,serialNo:$("serialNo").value,roomCategory:$("roomCategory").value,roomCount:Number($("roomCount").value||1),adults:Number($("adults").value||2),children:Number($("children").value||0),mealPlan:$("mealPlan").value,bookingStatus:$("bookingStatus").value,totalAmount:Number($("totalAmount").value||0),advanceAmount:Number($("advanceAmount").value||0),notes:$("notes").value});if(!state.bookings.some(x=>x.id===id))state.bookings.push(b);await persist();$("bookingDialog").close();render();};
$("totalAmount").oninput=$("advanceAmount").oninput=()=>{$("remainingPreview").textContent=money(Number($("totalAmount").value)-Number($("advanceAmount").value));};


function voucherText(b,v){const hotel=state.hotels.find(h=>h.id===b.hotelId)||currentHotel();return [hotel?.name||"Raj Hospitality","BOOKING VOUCHER",`Voucher No: ${v.number}`,`Guest: ${b.guestName}`,`Booking ID: ${b.id}`,`Check-in: ${b.checkIn} | Check-out: ${b.checkOut}`,`Room: ${b.roomCategory||"—"} × ${b.roomCount||1}`,`Guests: ${b.adults??2} Adults, ${b.children??0} Children`,`Meal Plan: ${b.mealPlan||"EP"}`,`Mobile: ${b.mobile||"—"}`,`Total: ${money(b.totalAmount)} | Advance: ${money(b.advanceAmount)} | Balance: ${money(Math.max(0,Number(b.totalAmount||0)-Number(b.advanceAmount||0)))}`,`Status: ${b.cancelled?"CANCELLED":b.bookingStatus||"CONFIRMED"}`,b.notes||""].filter(Boolean).join("\n");}
function buildVoucherPdf(b,v){const hotel=state.hotels.find(h=>h.id===b.hotelId)||currentHotel();const doc=new jsPDF({unit:"mm",format:"a4"});const gold=[190,145,58],navy=[10,28,55];doc.setFillColor(...navy);doc.rect(0,0,210,42,"F");doc.setTextColor(255,255,255);doc.setFontSize(20);doc.text(hotel?.name||"Raj Hospitality",15,18);doc.setFontSize(10);doc.text("BOOKING CONFIRMATION VOUCHER",15,29);doc.setTextColor(...gold);doc.setFontSize(11);doc.text(v.number,195,18,{align:"right"});doc.setTextColor(25,35,50);let y=57;const line=(label,value)=>{doc.setFont("helvetica","bold");doc.setFontSize(10);doc.text(label,15,y);doc.setFont("helvetica","normal");doc.text(String(value??"—"),70,y);y+=9;};doc.setFontSize(13);doc.setTextColor(...navy);doc.text("GUEST INFORMATION",15,y);y+=10;doc.setTextColor(25,35,50);line("Guest / Company",b.guestName);line("Mobile",b.mobile||"—");line("Email",b.guestEmail||"—");line("Guest ID",b.guestId||"—");line("Booking Reference",b.serialNo||b.id);y+=5;doc.setTextColor(...navy);doc.setFontSize(13);doc.text("RESERVATION DETAILS",15,y);y+=10;doc.setTextColor(25,35,50);line("Booking Type",b.bookingType);line("Check-in",b.checkIn+" · 12:00 PM");line("Check-out",b.checkOut+" · 11:00 AM");line("Room Category",b.roomCategory||"—");line("Rooms",b.roomCount||1);line("Guests",String(b.adults??2)+" Adults, "+String(b.children??0)+" Children");line("Meal Plan",b.mealPlan||"EP");if(b.notes){y+=3;doc.setFont("helvetica","bold");doc.text("Special Request / Notes",15,y);y+=7;doc.setFont("helvetica","normal");const lines=doc.splitTextToSize(b.notes,178);doc.text(lines,15,y);y+=lines.length*5+5;}y+=4;doc.setFillColor(249,245,235);doc.roundedRect(13,y,184,34,3,3,"F");doc.setTextColor(...navy);doc.setFontSize(12);doc.text("PAYMENT SUMMARY",18,y+9);doc.setFontSize(10);doc.setTextColor(25,35,50);doc.text("Total: "+money(b.totalAmount),18,y+19);doc.text("Advance: "+money(b.advanceAmount),78,y+19);doc.setFont("helvetica","bold");doc.text("Balance: "+money(Math.max(0,Number(b.totalAmount||0)-Number(b.advanceAmount||0))),145,y+19);doc.setTextColor(b.cancelled?[180,30,30]:[25,110,65]);doc.setFontSize(15);doc.text(b.cancelled?"CANCELLED":String(b.bookingStatus||"CONFIRMED").toUpperCase(),105,y+29,{align:"center"});y+=47;doc.setTextColor(...navy);doc.setFontSize(11);doc.text("IMPORTANT HOTEL POLICIES",15,y);y+=7;doc.setTextColor(55,65,80);doc.setFontSize(9);const policies=["Valid government photo ID is required at check-in for all guests.","Check-in: 12:00 PM | Check-out: 11:00 AM.","Early check-in / late check-out and extra mattress are subject to availability and applicable charges.","Cancellation and modification are subject to the booking terms confirmed at reservation."];doc.text(doc.splitTextToSize(policies.map((p,i)=>(i+1)+". "+p).join("\n"),178),15,y);doc.setDrawColor(...gold);doc.line(15,278,195,278);doc.setFontSize(9);doc.setTextColor(90,100,115);doc.text("Thank you for choosing "+(hotel?.name||"Raj Hospitality")+". We look forward to welcoming you.",105,285,{align:"center"});return doc;}
async function generateVoucher(id){const b=state.bookings.find(x=>x.id===id);if(!b)return;const number="RH-"+new Date().toISOString().slice(0,10).replaceAll("-","")+"-"+Math.random().toString(36).slice(2,6).toUpperCase();const v={id:uid(),number,createdAt:new Date().toISOString(),status:b.cancelled?"CANCELLED":b.bookingStatus||"CONFIRMED"};b.vouchers=b.vouchers||[];b.vouchers.push(v);b.latestVoucherId=v.id;await persist();renderVoucherList();showDetails(id);await shareOrDownloadVoucher(b,v,false);}
async function shareOrDownloadVoucher(b,v,share=true){const pdf=buildVoucherPdf(b,v);const fileName=v.number+".pdf";if(share&&navigator.share&&navigator.canShare){const file=new File([pdf.output("blob")],fileName,{type:"application/pdf"});if(navigator.canShare({files:[file]})){try{await navigator.share({files:[file],title:"Booking Voucher",text:voucherText(b,v)});return;}catch(e){if(e.name==="AbortError")return;}}}pdf.save(fileName);if(share){const textMsg=encodeURIComponent(voucherText(b,v)+"\n\nPDF डाउनलोड हो गई है। कृपया इसे WhatsApp में attach करें।");window.open("https://wa.me/?text="+textMsg,"_blank");}}
function previewVoucher(id,voucherId){const b=state.bookings.find(x=>x.id===id);const v=b?.vouchers?.find(x=>x.id===voucherId);if(!b||!v)return;const pdf=buildVoucherPdf(b,v);const blob=pdf.output("blob");const url=URL.createObjectURL(blob);window.open(url,"_blank");setTimeout(()=>URL.revokeObjectURL(url),60000);}
function renderVoucherList(){const el=$("voucherList");if(!el)return;const q=($("searchVouchers")?.value||"").toLowerCase();const rows=[];for(const b of hotelBookings()){for(const v of (b.vouchers||[])){if([b.guestName,v.number,b.serialNo].join(" ").toLowerCase().includes(q))rows.push({b,v});}}rows.sort((a,b)=>b.v.createdAt.localeCompare(a.v.createdAt));el.innerHTML=rows.length?rows.map(({b,v})=>`<div class="booking"><div><strong>${esc(v.number)}</strong><div>${esc(b.guestName)} · ${esc(b.checkIn)} → ${esc(b.checkOut)}</div><small>${esc(v.status)} · ${new Date(v.createdAt).toLocaleString("en-IN")}</small></div><div class="right"><button data-voucher-preview="${b.id}" data-voucher-id="${v.id}">Preview / PDF</button><button data-voucher-share="${b.id}" data-voucher-id="${v.id}">WhatsApp Share</button></div></div>`).join(""):'<div class="empty">अभी कोई Voucher नहीं बना है। Booking से Generate Voucher चुनें।</div>';}

function openCancel(id){$("cancelId").value=id;$("cancelReason").value="";$("cancelDialog").showModal();}
$("cancelForm").onsubmit=async e=>{e.preventDefault();const b=state.bookings.find(x=>x.id===$("cancelId").value);b.cancelled=true;b.cancelDate=today();b.cancelReason=$("cancelReason").value;b.cancellationHistory=b.cancellationHistory||[];b.cancellationHistory.push({date:b.cancelDate,reason:b.cancelReason});await persist();$("cancelDialog").close();render();};
async function addIdDoc(){const file=$("idPdf").files[0];if(!file||file.type!=="application/pdf")return alert("कृपया PDF चुनें");if(file.size>15*1024*1024)return alert("PDF अधिकतम 15 MB हो सकती है।");const date=$("idDate").value,year=date.slice(0,4),month=date.slice(5,7);let up=await uploadPdf(file,`ids/${year}/${month}/${uid()}-${file.name}`);state.docs.push({id:uid(),hotelId:state.currentHotelId,guestName:$("idGuest").value,serialNo:$("idSerial").value,date,year,month,name:file.name,url:"",localOnly:true});await persist();$("idDialog").close();$("idForm").reset();renderDocs();}
function renderDocs(){const q=($("searchIds").value||"").toLowerCase();const docs=state.docs.filter(d=>[d.guestName,d.serialNo,d.name].join(" ").toLowerCase().includes(q)).sort((a,b)=>b.date.localeCompare(a.date));let html="",last="";for(const d of docs){const ym=d.year+"-"+d.month;if(ym!==last){html+=`<div class="docyear">${d.year}</div><div class="docmonth"><b>${new Date(Number(d.year),Number(d.month)-1).toLocaleString("en",{month:"long"})}</b>`;last=ym;}html+=`<div>${esc(d.guestName)} — ${esc(d.serialNo)} — ${esc(d.name)} ${d.url?`<a href="${esc(d.url)}" target="_blank">Open PDF</a>`:"<span class='muted'>(local file not retained after reload)</span>"}</div>`;}if(!html)html='<div class="empty">कोई ID PDF नहीं मिली।</div>';else html+='</div>';$("idList").innerHTML=html;}
function renderEmails(){$("emailList").innerHTML=state.allowedEmails.map(e=>`<div class="detailrow">${esc(e)}</div>`).join("")||'<p class="muted">अभी कोई staff email नहीं जोड़ा गया।</p>';}
document.querySelectorAll("[data-tab]").forEach(btn=>btn.onclick=()=>{document.querySelectorAll("[data-tab]").forEach(x=>x.classList.toggle("active",x===btn));document.querySelectorAll(".view").forEach(x=>x.classList.toggle("active",x.id===btn.dataset.tab));});
document.addEventListener("click",async e=>{const t=e.target.closest("[data-open],[data-edit],[data-cancel],[data-restore],[data-voucher],[data-voucher-preview],[data-voucher-share]");if(!t)return;if(t.dataset.open)showDetails(t.dataset.open);if(t.dataset.edit)openBooking("Event",state.bookings.find(b=>b.id===t.dataset.edit));if(t.dataset.cancel)openCancel(t.dataset.cancel);if(t.dataset.voucher)await generateVoucher(t.dataset.voucher);if(t.dataset.voucherPreview)previewVoucher(t.dataset.voucherPreview,t.dataset.voucherId);if(t.dataset.voucherShare){const b=state.bookings.find(x=>x.id===t.dataset.voucherShare),v=b?.vouchers?.find(x=>x.id===t.dataset.voucherId);if(b&&v)await shareOrDownloadVoucher(b,v,true);}if(t.dataset.restore){const b=state.bookings.find(b=>b.id===t.dataset.restore);b.cancelled=false;b.restoredAt=new Date().toISOString();persist().then(render).catch(()=>{});}});
$("addBooking").onclick=()=>openBooking();$("dashAddBooking").onclick=()=>openBooking();$("searchVouchers").oninput=renderVoucherList;document.querySelectorAll("[data-add]").forEach(b=>b.onclick=()=>openBooking(b.dataset.add));$("closeBooking").onclick=()=>$("bookingDialog").close();$("closeDetail").onclick=()=>$("detailDialog").close();$("closeId").onclick=()=>$("idDialog").close();$("addId").onclick=()=>$("idDialog").showModal();$("idForm").onsubmit=e=>{e.preventDefault();addIdDoc()};$("searchAll").oninput=render;$("searchIds").oninput=renderDocs;
$("addEmail").onclick=async()=>{const email=$("allowEmail").value.trim().toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return alert("Valid Gmail दर्ज करें");if(!email.endsWith("@gmail.com"))return alert("कृपया Gmail address दर्ज करें");if(!state.allowedEmails.includes(email))state.allowedEmails.push(email);$("allowEmail").value="";await persist();renderEmails();};
$("exportJson").onclick=()=>{
  const backup={format:"raj-hospitality-backup",version:2,exportedAt:new Date().toISOString(),data:state};
  download("raj-hospitality-backup-"+today()+".json",JSON.stringify(backup,null,2),"application/json");
};$("exportCsv").onclick=()=>{const rows=[["Hotel","Name","Type","Check-in","Check-out","Mobile","Serial No","Status"],...state.bookings.map(b=>[state.hotels.find(h=>h.id===b.hotelId)?.name||"",b.guestName,b.bookingType,b.checkIn,b.checkOut,b.mobile,b.serialNo,b.cancelled?"Cancelled":b.bookingStatus])];download("raj-hospitality-bookings.csv",rows.map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\n"),"text/csv");};function download(name,data,type){const a=document.createElement("a"),u=URL.createObjectURL(new Blob([data],{type}));a.href=u;a.download=name;a.click();URL.revokeObjectURL(u);}
$("importJson").onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{
    const parsed=JSON.parse(await f.text());
    const d=parsed?.format==="raj-hospitality-backup"?parsed.data:parsed;
    if(!d||!Array.isArray(d.bookings)||!Array.isArray(d.docs))throw Error("Invalid backup");
    const currentBookingIds=new Set(state.bookings.map(x=>String(x.id)));
    const currentDocIds=new Set(state.docs.map(x=>String(x.id)));
    const incomingBookings=d.bookings.filter(x=>x&&x.id&&!currentBookingIds.has(String(x.id)));
    const incomingDocs=d.docs.filter(x=>x&&x.id&&!currentDocIds.has(String(x.id)));
    const duplicateBookings=d.bookings.length-incomingBookings.length;
    const duplicateDocs=d.docs.length-incomingDocs.length;
    const summary="Backup जाँच पूरी।\\n\\nफाइल: "+f.name+
      "\\nBackup तारीख: "+(parsed.exportedAt||"पुराना Backup")+
      "\\nकुल Bookings: "+d.bookings.length+" (नई: "+incomingBookings.length+", पहले से मौजूद: "+duplicateBookings+")"+
      "\\nकुल ID/Voucher रिकॉर्ड: "+d.docs.length+" (नए: "+incomingDocs.length+", पहले से मौजूद: "+duplicateDocs+")"+
      "\\n\\nImport करने पर केवल नई entries जुड़ेंगी। मौजूदा डेटा overwrite या delete नहीं होगा।";
    if(!confirm(summary+"\\n\\nक्या Import करें?"))return;
    const incomingHotels=Array.isArray(d.hotels)?d.hotels.filter(x=>x&&x.id&&!state.hotels.some(y=>y.id===x.id)):[];
    const merged={...state,...d,hotels:[...state.hotels,...incomingHotels],bookings:[...state.bookings,...incomingBookings],docs:[...state.docs,...incomingDocs]};
    // Preserve existing fields when the backup does not contain them.
    state=merged;ensureHotels();
    await persist();render();
    alert("Import सफल। नई Bookings: "+incomingBookings.length+"; नए दस्तावेज़: "+incomingDocs.length+"।");
  }catch(err){alert("यह Backup JSON सही नहीं है या पढ़ा नहीं जा सका। मौजूदा डेटा नहीं बदला गया।");}
  finally{e.target.value="";}
};
loadLocal();ensureHotels();render();

const ADMIN_EMAIL = "rajendra.rawat2020@gmail.com";
let authReady = false;
function setAuthMessage(message, isError=false) {
  const notice = $("setupNotice");
  notice.textContent = message;
  notice.style.borderColor = isError ? "#b91c1c" : "";
  notice.style.color = isError ? "#991b1b" : "";
}
function setSignedInUI(signedIn, email="") {
  $("userLabel").textContent = signedIn ? email : "Not signed in";
  $("signInBtn").classList.toggle("hidden", signedIn);
  $("signOutBtn").classList.toggle("hidden", !signedIn);
}
if(firebaseConfig && firebaseConfig.apiKey && firebaseConfig.projectId){
  try {
    const app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    auth.languageCode = "hi";
    db = getFirestore(app);
    cloud = true;
    setAuthMessage("Firebase connected. केवल अधिकृत Google खाते से Login करें।");
    onAuthStateChanged(auth, async (u) => {
      if (unsubscribe) { unsubscribe(); unsubscribe = null; }
      user = null;
      authReady = true;
      if (!u) {
        setSignedInUI(false);
        return;
      }
      const email = (u.email || "").trim().toLowerCase();
      const googleProviderVerified = (u.providerData || []).some((p) => p.providerId === "google.com" && (p.email || "").trim().toLowerCase() === ADMIN_EMAIL);
      // Google OAuth verifies the mailbox identity; Firebase emailVerified can be stale/false for native credential sign-in.
      const emailIsVerified = Boolean(u.emailVerified || googleProviderVerified);
      if (email !== ADMIN_EMAIL || !emailIsVerified) {
        setSignedInUI(false);
        setAuthMessage(
          email !== ADMIN_EMAIL
            ? "Access denied: केवल निर्धारित Admin Gmail से Login की अनुमति है। सही Google account चुनें।"
            : "Google account का email verified नहीं है। Google account verify करके दोबारा Login करें।",
          true
        );
        await signOut(auth);
        return;
      }
      try {
        await u.getIdToken(true);
        const workspaceRef = doc(db, "workspaces", "main");
        const snap = await getDoc(workspaceRef);
        // Preserve a device-side recovery copy before loading cloud data.
        const localSnapshot = localStorage.getItem(localKey);
        if (snap.exists()) {
          if (localSnapshot) {
            const backupKey = localKey + "_preCloudBackup_" + new Date().toISOString().slice(0,10);
            if (!localStorage.getItem(backupKey)) localStorage.setItem(backupKey, localSnapshot);
          }
          const cloudData = snap.data();
          if (Array.isArray(cloudData.bookings) && Array.isArray(cloudData.docs)) {
            state = { ...state, ...cloudData };
          } else {
            throw new Error("Cloud workspace का data format सही नहीं है। कोई data overwrite नहीं किया गया।");
          }
        }
        user = u;
        setSignedInUI(true, u.email || ADMIN_EMAIL);
        setAuthMessage("Login सफल। Cloud Sync चालू है। आपकी मौजूदा cloud bookings सुरक्षित रखी गई हैं।");
        unsubscribe = onSnapshot(workspaceRef, (cloudSnap) => {
          if (cloudSnap.exists()) {
            const cloudData = cloudSnap.data();
            if (Array.isArray(cloudData.bookings) && Array.isArray(cloudData.docs)) {
              state = { ...state, ...cloudData };
              saveLocal();
              render();
            }
          }
        }, (err) => {
          setAuthMessage("Cloud Sync में समस्या: " + err.message + "। आपका local data सुरक्षित रखा गया है।", true);
        });
        saveLocal();
        render();
      } catch (err) {
        console.error("Raj Hospitality authorization/sync:", err);
        user = null;
        setSignedInUI(false);
        setAuthMessage(
          "Login तो सफल हुआ, लेकिन Firebase access नहीं मिला। Firebase Rules deploy और सही project ID जाँचें। विवरण: " + (err.message || err),
          true
        );
      }
    });
  } catch(err) {
    console.error(err);
    setAuthMessage("Firebase connection error: " + (err.message || err) + ". Configuration जाँचें।", true);
  }
} else {
  setAuthMessage("Firebase configuration उपलब्ध नहीं है। अभी केवल इस device का local data इस्तेमाल होगा।");
}
$("signInBtn").onclick = async () => {
  if (!cloud) return alert("Firebase setup अभी उपलब्ध नहीं है।");
  try {
    if (window.Capacitor?.isNativePlatform?.()) {
      const { FirebaseAuthentication } = await import("@capacitor-firebase/authentication");
      const nativeResult = await FirebaseAuthentication.signInWithGoogle({ skipNativeAuth: true });
      const idToken = nativeResult.credential?.idToken;
      if (!idToken) throw new Error("Google ID token नहीं मिला। Firebase Android OAuth/SHA-1 जाँचें।");
      const credential = GoogleAuthProvider.credential(idToken);
      await signInWithCredential(auth, credential);
    } else {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      await signInWithPopup(auth, provider);
    }
  } catch(e) {
    console.error("Google sign-in:", e);
    setAuthMessage("Google Login नहीं हुआ: " + (e.message || e), true);
  }
};
$("signOutBtn").onclick = async () => {
  try {
    if (window.Capacitor?.isNativePlatform?.()) {
      const { FirebaseAuthentication } = await import("@capacitor-firebase/authentication");
      await FirebaseAuthentication.signOut();
    }
    await signOut(auth);
  } catch(e) { setAuthMessage("Logout में समस्या: " + (e.message || e), true); }
};
if("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("./sw.js").catch(err => console.warn("service worker:", err));
}
