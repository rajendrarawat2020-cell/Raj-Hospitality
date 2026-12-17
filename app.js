// Raj Hospitality - starter app. Add Firebase config below to enable cloud login/sync.
import { firebaseConfig } from "./firebase-config.js";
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
function bookingRows(items){if(!items.length)return '<div class="empty">कोई Booking नहीं मिली।</div>';return items.sort((a,b)=>(a.checkIn||"").localeCompare(b.checkIn||"")).map(b=>`<div class="booking"><div><div class="name" data-open="${b.id}">${esc(b.guestName)}</div><small>${esc(b.checkIn)} → ${esc(b.checkOut)}</small></div><div class="right"><button data-open="${b.id}">Details</button>${!b.cancelled?`<button data-edit="${b.id}">Edit</button><button data-cancel="${b.id}">Cancel</button>`:`<button data-restore="${b.id}">Restore</button>`}</div></div>`).join("")}
function render(){ensureHotels();const a=active(),c=hotelBookings().filter(b=>b.cancelled);$("currentHotelLabel").textContent=currentHotel()?.name||"Hotel Aries Pushkar";renderHotels();$("statActive").textContent=a.length;$("statCancelled").textContent=c.length;$("statTotal").textContent=money(a.reduce((s,b)=>s+Number(b.totalAmount||0),0));$("statDue").textContent=money(a.reduce((s,b)=>s+Math.max(0,Number(b.totalAmount||0)-Number(b.receivedAmount||0)),0));
$("allList").innerHTML=bookingRows(a);$("eventList").innerHTML=bookingRows(a.filter(b=>b.bookingType==="Event"));$("fitList").innerHTML=bookingRows(a.filter(b=>b.bookingType!=="Event"));$("cancelList").innerHTML=bookingRows(c);
const q=($("searchAll").value||"").toLowerCase();if(q)$("allList").innerHTML=bookingRows(a.filter(b=>[b.guestName,b.serialNo,b.id,b.checkIn,b.checkOut].join(" ").toLowerCase().includes(q)));
const next=new Date();next.setDate(next.getDate()+7);const end=next.toISOString().slice(0,10);const soon=a.filter(b=>(b.checkIn>=today()&&b.checkIn<=end)||(b.checkOut>=today()&&b.checkOut<=end));$("upcoming").innerHTML=bookingRows(soon);$("recent").innerHTML=bookingRows([...a].slice(-5).reverse());renderDocs();renderEmails();}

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

function openBooking(type="Event",b=null){$("bookingForm").reset();$("bookingId").value=b?.id||"";$("formTitle").textContent=b?"Edit Booking":"Add Booking";$("bookingType").value=b?.bookingType||type;$("guestName").value=b?.guestName||"";$("checkIn").value=b?.checkIn||"";$("checkOut").value=b?.checkOut||"";$("totalAmount").value=b?.totalAmount||0;$("receivedAmount").value=b?.receivedAmount||0;$("mobile").value=b?.mobile||"";$("serialNo").value=b?.serialNo||"";$("bookingStatus").value=b?.bookingStatus||"Confirmed";$("notes").value=b?.notes||"";$("remainingPreview").textContent=money(Number($("totalAmount").value)-Number($("receivedAmount").value));$("bookingDialog").showModal();}
function showDetails(id){const b=state.bookings.find(x=>x.id===id);if(!b)return;const rem=Number(b.totalAmount||0)-Number(b.receivedAmount||0);$("detailContent").innerHTML=`<div class="detailrow"><b>Name</b>${esc(b.guestName)}</div><div class="detailrow"><b>Type</b>${esc(b.bookingType)} <span class="tag">${esc(b.bookingStatus)}</span></div><div class="detailrow"><b>Check-in / out</b>${esc(b.checkIn)} / ${esc(b.checkOut)}</div><div class="detailrow"><b>Total / Received / Due</b>${money(b.totalAmount)} / ${money(b.receivedAmount)} / ${money(rem)}</div><div class="detailrow"><b>Mobile</b>${esc(b.mobile)}</div><div class="detailrow"><b>Serial No.</b>${esc(b.serialNo)}</div><div class="detailrow"><b>Notes</b>${esc(b.notes)}</div><div class="detailrow"><b>Voucher</b>${b.voucherUrl?`<a href="${esc(b.voucherUrl)}" target="_blank">Open PDF</a>`:esc(b.voucherName||"Not attached")}</div><h3 style="margin-top:16px">Payment History</h3><div id="payments">${(b.payments||[]).map(p=>`<div class="detailrow">${esc(p.date)} — ${money(p.amount)} ${esc(p.note||"")}</div>`).join("")||"No payments recorded"}</div><div class="payment"><input type="date" id="payDate" value="${today()}"><input type="number" id="payAmount" placeholder="Amount"><input id="payNote" placeholder="Note"><button class="primary" id="addPayment">Add Payment</button></div>${(b.cancellationHistory||[]).length?`<h3>Cancellation History</h3>${b.cancellationHistory.map(x=>`<p class="danger">${esc(x.date)} — ${esc(x.reason)}</p>`).join("")}`:(b.cancelled?`<p class="danger">Cancelled: ${esc(b.cancelDate||"")} — ${esc(b.cancelReason||"")}</p>`:"")}`;
$("detailDialog").dataset.id=id;$("detailDialog").showModal();$("addPayment").onclick=async()=>{const amount=Number($("payAmount").value);if(!(amount>0))return alert("Amount दर्ज करें");b.payments=b.payments||[];b.payments.push({date:$("payDate").value,amount,note:$("payNote").value});b.receivedAmount=Number(b.receivedAmount||0)+amount;await persist();render();showDetails(id);};}
async function uploadPdf(file,path){if(!file)return null;return {name:file.name,localOnly:true};}
$("bookingForm").onsubmit=async e=>{e.preventDefault();if($("checkOut").value<=$("checkIn").value)return alert("Check-out date, check-in date के बाद होनी चाहिए।");const id=$("bookingId").value||uid();let b=state.bookings.find(x=>x.id===id)||{id,createdAt:new Date().toISOString(),payments:[],hotelId:state.currentHotelId};b.hotelId=b.hotelId||state.currentHotelId;Object.assign(b,{guestName:$("guestName").value.trim(),bookingType:$("bookingType").value,checkIn:$("checkIn").value,checkOut:$("checkOut").value,totalAmount:Number($("totalAmount").value||0),receivedAmount:Number($("receivedAmount").value||0),mobile:$("mobile").value,serialNo:$("serialNo").value,bookingStatus:$("bookingStatus").value,notes:$("notes").value});const f=$("voucher").files[0];if(f){if(f.type!=="application/pdf")return alert("Voucher केवल PDF होना चाहिए।");if(f.size>15*1024*1024)return alert("PDF अधिकतम 15 MB हो सकती है।");const u=await uploadPdf(f,"");b.voucherName=u.name;b.voucherUrl="";b.voucherLocalOnly=true;}if(!state.bookings.some(x=>x.id===id))state.bookings.push(b);await persist();$("bookingDialog").close();render();};
$("totalAmount").oninput=$("receivedAmount").oninput=()=>{$("remainingPreview").textContent=money(Number($("totalAmount").value)-Number($("receivedAmount").value));};
function openCancel(id){$("cancelId").value=id;$("cancelReason").value="";$("cancelDialog").showModal();}
$("cancelForm").onsubmit=async e=>{e.preventDefault();const b=state.bookings.find(x=>x.id===$("cancelId").value);b.cancelled=true;b.cancelDate=today();b.cancelReason=$("cancelReason").value;b.cancellationHistory=b.cancellationHistory||[];b.cancellationHistory.push({date:b.cancelDate,reason:b.cancelReason});await persist();$("cancelDialog").close();render();};
async function addIdDoc(){const file=$("idPdf").files[0];if(!file||file.type!=="application/pdf")return alert("कृपया PDF चुनें");if(file.size>15*1024*1024)return alert("PDF अधिकतम 15 MB हो सकती है।");const date=$("idDate").value,year=date.slice(0,4),month=date.slice(5,7);let up=await uploadPdf(file,`ids/${year}/${month}/${uid()}-${file.name}`);state.docs.push({id:uid(),hotelId:state.currentHotelId,guestName:$("idGuest").value,serialNo:$("idSerial").value,date,year,month,name:file.name,url:"",localOnly:true});await persist();$("idDialog").close();$("idForm").reset();renderDocs();}
function renderDocs(){const q=($("searchIds").value||"").toLowerCase();const docs=state.docs.filter(d=>[d.guestName,d.serialNo,d.name].join(" ").toLowerCase().includes(q)).sort((a,b)=>b.date.localeCompare(a.date));let html="",last="";for(const d of docs){const ym=d.year+"-"+d.month;if(ym!==last){html+=`<div class="docyear">${d.year}</div><div class="docmonth"><b>${new Date(Number(d.year),Number(d.month)-1).toLocaleString("en",{month:"long"})}</b>`;last=ym;}html+=`<div>${esc(d.guestName)} — ${esc(d.serialNo)} — ${esc(d.name)} ${d.url?`<a href="${esc(d.url)}" target="_blank">Open PDF</a>`:"<span class='muted'>(local file not retained after reload)</span>"}</div>`;}if(!html)html='<div class="empty">कोई ID PDF नहीं मिली।</div>';else html+='</div>';$("idList").innerHTML=html;}
function renderEmails(){$("emailList").innerHTML=state.allowedEmails.map(e=>`<div class="detailrow">${esc(e)}</div>`).join("")||'<p class="muted">अभी कोई staff email नहीं जोड़ा गया।</p>';}
document.querySelectorAll("[data-tab]").forEach(btn=>btn.onclick=()=>{document.querySelectorAll("[data-tab]").forEach(x=>x.classList.toggle("active",x===btn));document.querySelectorAll(".view").forEach(x=>x.classList.toggle("active",x.id===btn.dataset.tab));});
document.addEventListener("click",e=>{const t=e.target.closest("[data-open],[data-edit],[data-cancel],[data-restore]");if(!t)return;if(t.dataset.open)showDetails(t.dataset.open);if(t.dataset.edit)openBooking("Event",state.bookings.find(b=>b.id===t.dataset.edit));if(t.dataset.cancel)openCancel(t.dataset.cancel);if(t.dataset.restore){const b=state.bookings.find(b=>b.id===t.dataset.restore);b.cancelled=false;b.restoredAt=new Date().toISOString();persist().then(render).catch(()=>{});}});
$("addBooking").onclick=()=>openBooking();document.querySelectorAll("[data-add]").forEach(b=>b.onclick=()=>openBooking(b.dataset.add));$("closeBooking").onclick=()=>$("bookingDialog").close();$("closeDetail").onclick=()=>$("detailDialog").close();$("closeId").onclick=()=>$("idDialog").close();$("addId").onclick=()=>$("idDialog").showModal();$("idForm").onsubmit=e=>{e.preventDefault();addIdDoc()};$("searchAll").oninput=render;$("searchIds").oninput=renderDocs;
$("addEmail").onclick=async()=>{const email=$("allowEmail").value.trim().toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return alert("Valid Gmail दर्ज करें");if(!email.endsWith("@gmail.com"))return alert("कृपया Gmail address दर्ज करें");if(!state.allowedEmails.includes(email))state.allowedEmails.push(email);$("allowEmail").value="";await persist();renderEmails();};
$("exportJson").onclick=()=>{
  const backup={format:"raj-hospitality-backup",version:2,exportedAt:new Date().toISOString(),data:state};
  download("raj-hospitality-backup-"+today()+".json",JSON.stringify(backup,null,2),"application/json");
};$("exportCsv").onclick=()=>{const rows=[["Name","Type","Check-in","Check-out","Total","Received","Remaining","Mobile","Serial No","Status"],...state.bookings.map(b=>[b.guestName,b.bookingType,b.checkIn,b.checkOut,b.totalAmount,b.receivedAmount,Number(b.totalAmount)-Number(b.receivedAmount),b.mobile,b.serialNo,b.cancelled?"Cancelled":b.bookingStatus])];download("raj-hospitality-bookings.csv",rows.map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\n"),"text/csv");};function download(name,data,type){const a=document.createElement("a"),u=URL.createObjectURL(new Blob([data],{type}));a.href=u;a.download=name;a.click();URL.revokeObjectURL(u);}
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
      if (email !== ADMIN_EMAIL || !u.emailVerified) {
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
