const cfg = window.SHOP_CONFIG || {};
const configured = cfg.SUPABASE_URL && !cfg.SUPABASE_URL.includes("YOUR-PROJECT") && cfg.SUPABASE_ANON_KEY && !cfg.SUPABASE_ANON_KEY.includes("YOUR_SUPABASE");
const db = configured ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;
let products = [], session = null;
const $ = id => document.getElementById(id);
const money = n => `৳${Number(n || 0).toLocaleString("en-BD")}`;
function toast(msg){ $("toast").textContent=msg; $("toast").classList.add("show"); setTimeout(()=>$("toast").classList.remove("show"),2800); }
function msg(id,text,error=false){$(id).textContent=text;$(id).className="message "+(error?"error":"");}
function safe(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function showView(v){document.querySelectorAll(".view").forEach(x=>x.classList.add("hidden"));$(v+"View").classList.remove("hidden");document.querySelectorAll(".navbtn").forEach(b=>b.classList.toggle("active",b.dataset.view===v));if(v==="orders")loadOrders();}
document.querySelectorAll(".navbtn").forEach(b=>b.onclick=()=>showView(b.dataset.view));
$("homeLink").onclick=e=>{e.preventDefault();showView("shop");};
$("year").textContent=new Date().getFullYear();
function configCheck(){if(!db){toast("প্রথমে config.js-এ Supabase URL ও anon key বসান।");return false;}return true;}
async function loadProducts(){
 if(!configCheck())return;
 const {data,error}=await db.from("products").select("*").eq("is_active",true).order("created_at",{ascending:false});
 if(error){toast(error.message);return;} products=data||[];renderShop();renderAdminProducts();
}
function renderShop(){
 const q=$("searchBox").value.toLowerCase();
 const list=products.filter(p=>(p.name+" "+(p.category||"")+" "+(p.brand||"")).toLowerCase().includes(q));
 $("productGrid").innerHTML=list.length?list.map(p=>`<article class="product"><div class="photo">${p.image_url?`<img src="${safe(p.image_url)}" alt="${safe(p.name)}">`:"<span>ছবি নেই</span>"}</div><div class="productbody"><span class="tag">${safe(p.category||"অন্যান্য")}</span><h3>${safe(p.name)}</h3><p class="muted small">${safe(p.brand||"")}</p><div class="price">${money(p.sale_price)} <del>${money(p.price)}</del></div><p class="small muted">স্টক: ${p.stock}</p><button onclick="openOrder('${p.id}')">অর্ডার করুন</button></div></article>`).join(""):`<div class="empty">এখনো কোনো পণ্য যোগ করা হয়নি।</div>`;
}
$("searchBox").oninput=renderShop;
window.openOrder=id=>{
 const p=products.find(x=>x.id===id);if(!p)return;
 const attr=(p.attributes||[]).map(a=>`<label>${safe(a.name)}<select class="order-attr">${a.values.map(v=>`<option>${safe(v)}</option>`).join("")}</select></label>`).join("");
 const html=`<div class="modalback" id="orderModal"><div class="modal"><button class="x" onclick="document.getElementById('orderModal').remove()">×</button><h2>${safe(p.name)}</h2><p class="price">${money(p.sale_price)}</p>${attr}<label>আপনার নাম<input id="buyerName" required></label><label>মোবাইল নম্বর<input id="buyerPhone" required inputmode="tel"></label><label>ডেলিভারি ঠিকানা<textarea id="buyerAddress" required></textarea></label><label>পরিমাণ<input id="buyerQty" type="number" min="1" max="${p.stock}" value="1"></label><button id="placeOrder">ক্যাশ অন ডেলিভারি অর্ডার</button><p id="orderMsg" class="message"></p></div></div>`;
 document.body.insertAdjacentHTML("beforeend",html);
 $("placeOrder").onclick=async()=>{
  const name=$("buyerName").value.trim(),phone=$("buyerPhone").value.trim(),address=$("buyerAddress").value.trim(),qty=Number($("buyerQty").value);
  if(!name||!phone||!address||!Number.isInteger(qty)||qty<1||qty>p.stock){$("orderMsg").textContent="সব তথ্য ঠিকভাবে দিন এবং স্টকের মধ্যে পরিমাণ রাখুন।";return;}
  const selections=[...document.querySelectorAll(".order-attr")].map(s=>s.value);
  const {error}=await db.from("orders").insert({product_id:p.id,product_name:p.name,customer_name:name,phone,address,quantity:qty,unit_price:p.sale_price,selected_options:selections,status:"pending"});
  if(error){$("orderMsg").textContent="অর্ডার হয়নি: "+error.message;return;}
  $("orderMsg").textContent="অর্ডার গ্রহণ করা হয়েছে। ধন্যবাদ!";$("placeOrder").disabled=true;toast("অর্ডার জমা হয়েছে।");
 };
};
function addAttrRow(name="",values=""){
 const row=document.createElement("div");row.className="attrrow";
 row.innerHTML=`<input class="attrname" placeholder="বৈশিষ্ট্য (যেমন Weight)" value="${safe(name)}"><input class="attrvalues" placeholder="মান (যেমন 250g, 500g)" value="${safe(values)}"><button type="button" class="danger mini">×</button>`;
 row.querySelector("button").onclick=()=>row.remove();$("attributeRows").appendChild(row);
}
$("addAttribute").onclick=()=>addAttrRow();
$("resetForm").onclick=resetForm;
function resetForm(){$("productForm").reset();$("productId").value="";$("attributeRows").innerHTML="";addAttrRow("Size","M, L, XL");addAttrRow("Color","Black, White");$("pStock").value=0;$("formTitle").textContent="নতুন পণ্য যোগ করুন";$("currentImage").textContent="";}
resetForm();
async function uploadImage(file){
 if(!file)return null;
 const ext=(file.name.split(".").pop()||"jpg").toLowerCase(),path=`products/${crypto.randomUUID()}.${ext}`;
 const {error}=await db.storage.from("product-images").upload(path,file,{upsert:false});
 if(error)throw error;
 return db.storage.from("product-images").getPublicUrl(path).data.publicUrl;
}
$("productForm").onsubmit=async e=>{
 e.preventDefault();if(!session){toast("অ্যাডমিন লগইন করুন");return;}
 try{
  let image_url=$("currentImage").dataset.url||null;
  const file=$("pImage").files[0];if(file)image_url=await uploadImage(file);
  const attributes=[...document.querySelectorAll(".attrrow")].map(r=>({name:r.querySelector(".attrname").value.trim(),values:r.querySelector(".attrvalues").value.split(",").map(x=>x.trim()).filter(Boolean)})).filter(a=>a.name&&a.values.length);
  const payload={name:$("pName").value.trim(),category:$("pCategory").value.trim(),brand:$("pBrand").value.trim(),material:$("pMaterial").value.trim(),price:Number($("pPrice").value),sale_price:Number($("pSale").value),stock:Number($("pStock").value||0),sku:$("pSku").value.trim(),image_url,attributes,description:$("pDescription").value.trim(),is_active:true};
  const id=$("productId").value;
  const result=id?await db.from("products").update(payload).eq("id",id):await db.from("products").insert(payload);
  if(result.error)throw result.error;msg("saveMsg","পণ্য সংরক্ষণ হয়েছে।");resetForm();await loadProducts();
 }catch(err){msg("saveMsg",err.message,true);}
};
function renderAdminProducts(){
 $("adminProductList").innerHTML=products.map(p=>`<div class="adminitem"><div><b>${safe(p.name)}</b><p class="small muted">${safe(p.category||"")} · ${money(p.sale_price)} · স্টক ${p.stock}</p></div><div class="actions"><button class="secondary mini" onclick="editProduct('${p.id}')">এডিট</button><button class="danger mini" onclick="deleteProduct('${p.id}')">ডিলিট</button></div></div>`).join("")||"<p class='muted'>কোনো পণ্য নেই।</p>";
}
window.editProduct=id=>{
 const p=products.find(x=>x.id===id);if(!p)return;
 $("productId").value=p.id;$("pName").value=p.name;$("pCategory").value=p.category||"";$("pBrand").value=p.brand||"";$("pMaterial").value=p.material||"";$("pPrice").value=p.price;$("pSale").value=p.sale_price;$("pStock").value=p.stock;$("pSku").value=p.sku||"";$("pDescription").value=p.description||"";
 $("currentImage").dataset.url=p.image_url||"";$("currentImage").textContent=p.image_url?"বর্তমান ছবি সংরক্ষিত আছে।":"ছবি নেই।";
 $("attributeRows").innerHTML="";(p.attributes||[]).forEach(a=>addAttrRow(a.name,a.values.join(", ")));$("formTitle").textContent="পণ্য পরিবর্তন করুন";window.scrollTo({top:0,behavior:"smooth"});
};
window.deleteProduct=async id=>{if(!confirm("পণ্যটি ডিলিট করবেন?"))return;const {error}=await db.from("products").delete().eq("id",id);if(error)toast(error.message);else{toast("পণ্য ডিলিট হয়েছে");loadProducts();}};
$("loginBtn").onclick=async()=>{
 if(!configCheck())return;msg("loginMsg","লগইন হচ্ছে...");
 const {data,error}=await db.auth.signInWithPassword({email:$("adminEmail").value,password:$("adminPassword").value});
 if(error){msg("loginMsg",error.message,true);return;}session=data.session;syncAuth();await loadProducts();
};
$("logoutBtn").onclick=async()=>{await db.auth.signOut();session=null;syncAuth();};
function syncAuth(){
 const yes=!!session;$("authState").textContent=yes?"অ্যাডমিন লগইন করা আছে":"অ্যাডমিন লগইন করা নেই";$("loginPanel").classList.toggle("hidden",yes);$("productAdmin").classList.toggle("hidden",!yes);$("logoutBtn").classList.toggle("hidden",!yes);$("ordersLoginHint").classList.toggle("hidden",yes);
}
async function loadOrders(){
 if(!session){$("ordersList").innerHTML="";return;}
 const {data,error}=await db.from("orders").select("*").order("created_at",{ascending:false});
 if(error){$("ordersList").textContent=error.message;return;}
 $("ordersList").innerHTML=(data||[]).map(o=>`<div class="adminitem orderitem"><div><b>${safe(o.product_name)}</b><p>${safe(o.customer_name)} · ${safe(o.phone)}</p><p class="small">${safe(o.address)}</p><p class="small">পরিমাণ: ${o.quantity} · মোট: ${money(o.unit_price*o.quantity)} · ${safe((o.selected_options||[]).join(", "))}</p><p class="small muted">${new Date(o.created_at).toLocaleString("bn-BD")}</p></div><select onchange="updateOrder('${o.id}',this.value)"><option value="pending" ${o.status==="pending"?"selected":""}>নতুন</option><option value="confirmed" ${o.status==="confirmed"?"selected":""}>কনফার্ম</option><option value="shipped" ${o.status==="shipped"?"selected":""}>পাঠানো হয়েছে</option><option value="delivered" ${o.status==="delivered"?"selected":""}>ডেলিভারি সম্পন্ন</option><option value="cancelled" ${o.status==="cancelled"?"selected":""}>বাতিল</option></select></div>`).join("")||"<p>এখনো কোনো অর্ডার নেই।</p>";
}
window.updateOrder=async(id,status)=>{const {error}=await db.from("orders").update({status}).eq("id",id);toast(error?error.message:"অর্ডার স্ট্যাটাস আপডেট হয়েছে");};
if(db){db.auth.getSession().then(({data})=>{session=data.session;syncAuth();loadProducts();});db.auth.onAuthStateChange((_event,s)=>{session=s;syncAuth();});}else{syncAuth();renderShop();}
