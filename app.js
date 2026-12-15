(() => {
  "use strict";
  const STORAGE_KEY = "realEstateNetwork.records.v1";
  const $ = (s, root=document) => root.querySelector(s);
  const $$ = (s, root=document) => [...root.querySelectorAll(s)];
  const fa = n => new Intl.NumberFormat("fa-IR").format(Number(n)||0);
  const money = n => n ? `${fa(n)} تومان` : "—";
  const today = () => new Date().toISOString();
  const persianFmt = new Intl.DateTimeFormat("en-u-ca-persian-nu-latn", {year:"numeric",month:"numeric",day:"numeric"});
  const jalaliParts = date => {
    const parts = Object.fromEntries(persianFmt.formatToParts(date).filter(x=>x.type!=="literal").map(x=>[x.type,Number(x.value)]));
    return {jy:parts.year,jm:parts.month,jd:parts.day};
  };
  const pad2 = n => String(n).padStart(2,"0");
  const jalaliString = date => { const p=jalaliParts(date); return `${p.jy}/${pad2(p.jm)}/${pad2(p.jd)}`; };
  const parseJalali = value => { const m=String(value||"").match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/); return m?{jy:+m[1],jm:+m[2],jd:+m[3]}:null; };
  function jalaliMonthStart(jy,jm){
    const start=new Date(jy+621,0,1,12), limit=new Date(jy+623,0,1,12);
    for(let d=new Date(start);d<limit;d.setDate(d.getDate()+1)){const p=jalaliParts(d);if(p.jy===jy&&p.jm===jm&&p.jd===1)return new Date(d.getFullYear(),d.getMonth(),d.getDate(),12);}
    return new Date();
  }
  const jalaliMonthNames=["فروردین","اردیبهشت","خرداد","تیر","مرداد","شهریور","مهر","آبان","آذر","دی","بهمن","اسفند"];
  const jalaliWeekDays=["شنبه","یکشنبه","دوشنبه","سه‌شنبه","چهارشنبه","پنجشنبه","جمعه"];
  function jalaliToDate(value){
    const p=parseJalali(value); if(!p||p.jm<1||p.jm>12||p.jd<1||p.jd>31)return null;
    const first=jalaliMonthStart(p.jy,p.jm), date=new Date(first);date.setDate(date.getDate()+p.jd-1);
    const actual=jalaliParts(date);return actual.jy===p.jy&&actual.jm===p.jm&&actual.jd===p.jd?date:null;
  }
  function dateTimeValue(date,time){const d=jalaliToDate(date);if(!d)return 0;const [h,m]=String(time||"00:00").split(":").map(Number);d.setHours(h||0,m||0,0,0);return d.getTime();}
  const currentTime = () => {const d=new Date();return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;};
  let records = loadRecords();
  let activeType = "building";
  let editingId = null;
  let sortReversed = false;
  let trackingView = "all";
  let toastTimer;
  let activeCalendar=null;
  let listScrollY=0;

  const buildingFields = [
    {name:"saleType",label:"نوع فروش",type:"select",options:[["building","فروش ساختمان"],["unit","فروش واحد"]]},
    {name:"propertyType",label:"نوع ملک",type:"select",options:[["apartment","آپارتمان"],["house_villa","خانه و ویلا"],["commercial","مغازه و ملک تجاری"],["residential_commercial","مسکونی و تجاری"],["other","سایر"]]},
    {name:"seller",label:"نام و نام خانوادگی مالک",type:"text",full:true},
    {name:"phone",label:"شماره تماس",type:"tel"},
    {name:"area",label:"مساحت ملک (متر مربع)",type:"number",min:0},
    {name:"builtArea",label:"مساحت زیربنا (متر مربع)",type:"number",min:0},
    {name:"length",label:"طول ملک (متر)",type:"number",min:0,step:"any",showFor:"building"},
    {name:"width",label:"عرض ملک (متر)",type:"number",min:0,step:"any",showFor:"building"},
    {name:"builtYear",label:"سال ساخت",type:"number",min:0},
    {name:"rooms",label:"تعداد اتاق",type:"number",min:0},
    {name:"unitFloor",label:"طبقه واحد",type:"text"},
    {name:"floors",label:"تعداد کل طبقات ساختمان",type:"number",min:0},
    {name:"structure",label:"نوع سازه",type:"select",options:[["",""] ,["full","تمام شناژ"],["semi","نیمه اسکلت"],["demolition","کلنگی"]]},
    {name:"deed",label:"وضعیت سند",type:"select",options:[["",""] ,["yes","سند دارد"],["no","سند ندارد"]]},
    {name:"elevator",label:"آسانسور",type:"select",options:[["",""] ,["yes","دارد"]]},
    {name:"parking",label:"پارکینگ",type:"select",options:[["",""] ,["yes","دارد"],["yard","حیاط ماشین‌رو"]]},
    {name:"storage",label:"انباری",type:"select",options:[["",""] ,["yes","دارد"]]},
    {name:"balcony",label:"بالکن",type:"select",options:[["",""] ,["yes","دارد"]]},
    {name:"region",label:"منطقه",type:"text"},
    {name:"address",label:"آدرس",type:"textarea",full:true},
    {name:"price",label:"قیمت کل فروش (تومان)",type:"number",min:0,full:true},
    {name:"pricePerMeter",label:"قیمت هر متر (تومان)",type:"number",min:0},
    {name:"description",label:"توضیحات",type:"textarea",full:true}
  ];
  const landFields = [
    {name:"block",label:"بلوک یا باکس",type:"text",full:true},
    {name:"plot",label:"قطعه",type:"text",full:true},
    {name:"phone",label:"شماره تماس",type:"tel"},
    {name:"dealAmount",label:"قیمت کل زمین (تومان)",type:"number",min:0},
    {name:"pricePerMeter",label:"قیمت هر متر (تومان)",type:"number",min:0},
    {name:"lastPrice",label:"قیمت آخر (تومان)",type:"number",min:0},
    {name:"person",label:"نام و نام خانوادگی",type:"text"},
    {name:"area",label:"متراژ ملک (متر مربع)",type:"number",min:0},
    {name:"region",label:"منطقه",type:"text"},
    {name:"description",label:"توضیحات",type:"textarea",full:true}
  ];
  const rentFields = [
    {name:"rentIntent",label:"نوع درخواست",type:"select",options:[["want","خواهان ملک"],["offer","اجاره ملک"]]},
    {name:"propertyType",label:"نوع ملک",type:"select",options:[["apartment","آپارتمان"],["house_villa","خانه و ویلا"],["commercial","مغازه و ملک تجاری"],["residential_commercial","مسکونی و تجاری"],["other","سایر"]]},
    {name:"person",label:"نام و نام خانوادگی",type:"text",full:true},
    {name:"phone",label:"شماره تماس",type:"tel"},
    {name:"deposit",label:"مبلغ رهن",type:"number",min:0},
    {name:"monthlyRent",label:"مبلغ اجاره",type:"number",min:0},
    {name:"floors",label:"تعداد طبقات",type:"number",min:0,showFor:"apartment"},
    {name:"unitFloor",label:"طبقه چند",type:"text",showFor:"apartment"},
    {name:"parking",label:"پارکینگ",type:"select",options:[["yes","دارد"],["yard","حیاط ماشین‌رو"]]},
    {name:"rooms",label:"اتاق خواب",type:"number",min:0},
    {name:"area",label:"مساحت",type:"number",min:0},
    {name:"reception",label:"پذیرایی",type:"text"},
    {name:"entrance",label:"ورودی ساختمان",type:"select",options:[["shared","مشترک"],["separate","مجزا"]],showFor:"apartment"},
    {name:"cabinet",label:"کابینت",type:"select",options:[["full","کامل"],["half","نیمه"],["none","ندارد"]]},
    {name:"address",label:"آدرس ملک",type:"textarea",full:true},
    {name:"vacateDate",label:"تاریخ موعد تخلیه",type:"jalaliDate",showFor:"offer"},
    {name:"description",label:"توضیحات",type:"textarea",full:true}
  ];

  function loadRecords(){
    try { const v=JSON.parse(localStorage.getItem(STORAGE_KEY)||"[]"); return Array.isArray(v)?v.filter(x=>x&&x.id&&["building","land","rent"].includes(x.type)):[]; }
    catch(e){ return []; }
  }
  function persist(){ try{localStorage.setItem(STORAGE_KEY,JSON.stringify(records));}catch(e){showToast("ذخیره‌سازی انجام نشد؛ فضای مرورگر را بررسی کن.");} }
  function showToast(msg){const el=$("#toast");el.textContent=msg;el.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("show"),2600);}
  function openModal(id){$("#"+id).hidden=false;document.body.style.overflow="hidden";}
  function closeModal(id){$("#"+id).hidden=true;if(!$(".modal-backdrop:not([hidden])"))document.body.style.overflow="";if(id==="detailModal"){if(history.state?.idealModal==="detailModal")history.replaceState(null,"",location.pathname+location.search);requestAnimationFrame(()=>window.scrollTo({top:listScrollY,behavior:"instant"}));}}
  function escapeHtml(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
  function safeUrl(raw){try{const u=new URL(raw);return ["http:","https:"].includes(u.protocol)?u.href:null;}catch{return null;}}
  function normalizePhone(raw){return String(raw??"").replace(/[۰-۹]/g,d=>String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g,d=>String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/[^\d+]/g,"");}
  function fieldValue(record,key){return record[key]??"";}
  function renderStats(){
    const b=records.filter(x=>x.type==="building").length,l=records.filter(x=>x.type==="land").length,r=records.filter(x=>x.type==="rent").length;
    $("#buildingTabCount").textContent=fa(b);$("#landTabCount").textContent=fa(l);$("#rentTabCount").textContent=fa(r);
  }
  function setActiveType(type){
    activeType=type;$$(".view-tab").forEach(b=>b.classList.toggle("active",b.dataset.type===type));
    $("#searchInput").value="";renderSort();renderFilters();renderCards();
  }
  function renderSort(){
    const opts=[["new","جدیدترین"],["price","قیمت"],["area","متراژ"]];
    $("#sortSelect").innerHTML=opts.map(o=>`<option value="${o[0]}">${o[1]}</option>`).join("");
    sortReversed=false;updateSortButton();
  }
  function updateSortButton(){
    const btn=$("#sortReverseBtn");
    btn.classList.toggle("reversed",sortReversed);
    btn.removeAttribute("title");
    btn.setAttribute("aria-label","تغییر جهت مرتب‌سازی");
  }
  function renderFilters(){
    const row=$("#filterRow");
    if(activeType==="building"){
      row.innerHTML=`<label class="filter-chip">سند <select id="deedFilter"><option value="">همه</option><option value="yes">سند دارد</option><option value="no">سند ندارد</option></select></label><label class="filter-chip">سازه <select id="structureFilter"><option value="">همه</option><option value="full">تمام شناژ</option><option value="semi">نیمه اسکلت</option><option value="demolition">کلنگی</option></select></label>`;
    }else if(activeType==="land"){
      row.innerHTML=`<label class="filter-chip">منطقه <input id="regionFilter" style="width:105px;background:transparent;border:0;color:#dceaff;outline:0;font:10px Vazirmatn"></label>`;
    }else{ row.innerHTML=""; }
    row.insertAdjacentHTML("beforeend",`<div class="tracking-switch" role="group" aria-label="فیلتر قلب"><button type="button" class="tracking-tab ${trackingView==="all"?"active":""}" data-tracking-view="all">همه</button><button type="button" class="tracking-tab ${trackingView==="track"?"active":""}" data-tracking-view="track">❤️</button><button type="button" class="tracking-tab ${trackingView==="untrack"?"active":""}" data-tracking-view="untrack">♡</button></div>${activeType==="rent"?`<label class="filter-chip">نوع اجاره <select id="rentIntentFilter"><option value="">همه</option><option value="want">خواهان ملک</option><option value="offer">اجاره ملک</option></select></label>`:""}`);
    row.querySelectorAll("[data-tracking-view]").forEach(btn=>btn.addEventListener("click",()=>{trackingView=btn.dataset.trackingView;renderFilters();renderCards();}));
    row.addEventListener("change",renderCards);
    const textFilter=$("#regionFilter");if(textFilter)textFilter.addEventListener("input",renderCards);
  }
  function searchable(r){return activeType==="building"?[r.seller,r.phone,r.address,r.region,r.description,r.area,r.price,r.builtYear,r.rooms,r.propertyType,r.structure,r.deed].join(" ").toLowerCase():activeType==="land"?[r.person,r.phone,r.region,r.alley,r.plot,r.block,r.description].join(" ").toLowerCase():[r.person,r.phone,r.address,r.description,r.propertyType,r.rentIntent,r.area].join(" ").toLowerCase();}
  function getFiltered(){
    const q=$("#searchInput").value.trim().toLowerCase();
    let list=records.filter(r=>r.type===activeType);
    if(q)list=list.filter(r=>searchable(r).toLowerCase().includes(q));
    if(trackingView==="track")list=list.filter(r=>r.tracking==="track");
    else if(trackingView==="untrack")list=list.filter(r=>r.tracking!=="track");
    if(activeType==="rent"){const intent=$("#rentIntentFilter")?.value||"";if(intent)list=list.filter(r=>r.rentIntent===intent);}
    if(activeType==="building"){
      const deed=$("#deedFilter")?.value||"",structure=$("#structureFilter")?.value||"";
      if(deed)list=list.filter(r=>r.deed===deed);if(structure)list=list.filter(r=>r.structure===structure);
    }else if(activeType==="land"){
      const region=$("#regionFilter")?.value.trim().toLowerCase()||"";
      if(region)list=list.filter(r=>(r.region||"").toLowerCase().includes(region));
    }
    const sort=$("#sortSelect").value;
    const numeric=(a,b,k)=>((Number(a[k])||0)-(Number(b[k])||0));
    list.sort((a,b)=>{
      let result=0;
      if(sort==="price") result=(activeType==="building"?(Number(a.price)||0)-(Number(b.price)||0):activeType==="rent"?(Number(a.deposit)||0)-(Number(b.deposit)||0):((Number(a.lastPrice)||Number(a.dealAmount)||0)-(Number(b.lastPrice)||Number(b.dealAmount)||0)));
      else if(sort==="area") result=numeric(a,b,"area");
      
      else result=new Date(a.createdAt||0)-new Date(b.createdAt||0);
      // ترتیب پیش‌فرض: جدیدترین، گران‌ترین و متراژ بیشتر در ابتدا
      return sortReversed?result:-result;
    });
    return list;
  }
  const duplicateFieldLabels={phone:"شماره تماس",region:"منطقه",price:"قیمت",area:"مساحت",floors:"تعداد طبقات"};
  function comparableValue(key,value){
    let v=String(value??"").trim().toLowerCase().replace(/\s+/g," ");
    if(!v)return "";
    if(key==="phone")return normalizePhone(v).replace(/^\+98/,"0");
    if(["area","price","floors"].includes(key)){const n=v.replace(/[۰-۹]/g,d=>String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[٠-٩]/g,d=>String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/[,٬،]/g,"");return Number.isFinite(Number(n))?String(Number(n)):n;}
    return v;
  }
  function duplicateValues(r){
    const price=r.type==="building"?r.price:r.type==="land"?(r.dealAmount||r.lastPrice):r.deposit;
    return {phone:comparableValue("phone",r.phone),region:comparableValue("region",r.region),price:comparableValue("price",price),area:comparableValue("area",r.area),floors:comparableValue("floors",r.floors)};
  }
  function findSimilarRecords(){
    const list=records.filter(r=>r.type===activeType),matches=[];
    for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
      const a=list[i],b=list[j],av=duplicateValues(a),bv=duplicateValues(b),keys=Object.keys(duplicateFieldLabels);
      if(keys.every(k=>av[k]!==""&&bv[k]!==""&&av[k]===bv[k])){
        matches.push({a,b,shared:keys.map(key=>({key,label:duplicateFieldLabels[key],value:String(key==="price"?(a.type==="building"?a.price:a.type==="land"?(a.dealAmount||a.lastPrice):a.deposit):a[key])}))});
      }
    }
    return matches;
  }
  function duplicateRecordIds(){
    const ids=new Set();findSimilarRecords().forEach(m=>{ids.add(m.a.id);ids.add(m.b.id);});return ids;
  }
  function showSimilarRecords(){
    const matches=findSimilarRecords(),container=$("#similarRecordsContent");
    if(!matches.length){container.innerHTML='<div class="similar-empty">در این فهرست موردی با پنج مشخصه کاملاً یکسان پیدا نشد.</div>';}
    else container.innerHTML=matches.map((m,i)=>{
      const title=r=>r.type==="building"?(r.address||r.seller||"ساختمان") : r.type==="land"?([r.block?`بلوک ${r.block}`:"",r.plot?`قطعه ${r.plot}`:""].filter(Boolean).join(" - ")||r.person||"زمین"):(r.address||r.person||"اجاره");
      const shared=m.shared.map(x=>`<span class="similar-chip">${escapeHtml(x.label)}: ${escapeHtml(x.value)}</span>`).join("");
      return `<article class="similar-pair"><div class="similar-pair-title">مورد ${fa(i+1)} <span>${fa(m.shared.length)} مورد یکسان</span></div><div class="similar-pair-records"><div><b>فایل اول</b><strong>${escapeHtml(title(m.a))}</strong><small>${escapeHtml(m.a.phone||"")}</small><button type="button" data-similar-view="${escapeHtml(m.a.id)}">مشاهده فایل</button></div><div><b>فایل دوم</b><strong>${escapeHtml(title(m.b))}</strong><small>${escapeHtml(m.b.phone||"")}</small><button type="button" data-similar-view="${escapeHtml(m.b.id)}">مشاهده فایل</button></div></div><div class="similar-chips">${shared}</div></article>`;
    }).join("");
    container.querySelectorAll("[data-similar-view]").forEach(btn=>btn.addEventListener("click",()=>{closeModal("similarRecordsModal");showDetails(btn.dataset.similarView);}));
    openModal("similarRecordsModal");
  }

  function renderCards(){
    const list=getFiltered(),grid=$("#cardsGrid"),duplicateIds=duplicateRecordIds();grid.innerHTML="";
    $("#resultsLabel").textContent=`${fa(list.length)} فایل پیدا شد`;
    $("#emptyState").hidden=list.length!==0;
    if(!list.length)return;
    list.forEach(r=>{
      const isB=r.type==="building",isL=r.type==="land",isR=r.type==="rent";
      const propertyNames={apartment:"آپارتمان",house_villa:"خانه و ویلا",apartment_house:"آپارتمان و خانه",commercial:"مغازه و ملک تجاری",residential_commercial:"مسکونی و تجاری",other:"سایر"};
      const title=isB?(r.address||"ساختمان ثبت‌شده"):isL?([r.plot?`قطعه ${r.plot}`:"",r.block?`${r.parcelType==="box"?"باکس":"شماره بلوک"} ${r.block}`:""].filter(Boolean).join(" · ")||"فایل زمین"):(propertyNames[r.propertyType]||"فایل اجاره");
      const person=isB?r.seller:r.person;
      const status=isR?(r.rentIntent==="want"?"خواهان ملک":"اجاره ملک"):isL?"زمین":(r.deed==="yes"?"سنددار":"ساختمان");
      const details=isR?[["نوع ملک",title],["مساحت",r.area?`${fa(r.area)} متر`:""],["اتاق خواب",r.rooms?fa(r.rooms):""]]:isB?[["مساحت",r.area?`${fa(r.area)} متر`:""],["اتاق",r.rooms?fa(r.rooms):""],["طبقه",r.unitFloor||""],["منطقه",r.region||""]]:[["منطقه",r.region||""],["متراژ",r.area?`${fa(r.area)} متر`:""]];
      const price=isR?money(r.deposit):isB?money(r.price):money(Number(r.lastPrice)||Number(r.dealAmount));
      const card=document.createElement("article");card.className=`property-card ${isL?"land-card":isR?"rent-card":""}`;
      card.innerHTML=`<div class="card-head"><span class="card-kind">${isB?"▦ ساختمان":isL?"◇ زمین":"⌂ اجاره"}</span><span class="card-head-actions">${duplicateIds.has(r.id)?'<span class="duplicate-flag">تکراری</span>':""}<button type="button" class="tracking-heart ${r.tracking==="track"?"is-tracked":""}" aria-label="تغییر وضعیت قلب" title="${r.tracking==="track"?"❤️":"♡"}">${r.tracking==="track"?"❤️":"♡"}</button><span class="card-status">${escapeHtml(status)}</span></span></div>
      <h3 class="card-name" title="${escapeHtml(title)}">${escapeHtml(title)}</h3><div class="card-person">${escapeHtml(person||"")}</div>
      <div class="card-details">${details.filter(d=>d[1]).map(d=>`<div class="card-detail"><small>${d[0]}</small><b>${escapeHtml(d[1])}</b></div>`).join("")}</div>
      ${isR?((r.deposit||r.monthlyRent)?`<div class="card-rent-prices">${r.deposit?`<div><small>رهن</small><b>${escapeHtml(money(r.deposit))}</b></div>`:""}${r.monthlyRent?`<div><small>اجاره</small><b>${escapeHtml(money(r.monthlyRent))}</b></div>`:""}</div>`:""):(isB?r.price:r.lastPrice||r.dealAmount)?`<div class="card-price"><small>قیمت</small><b>${escapeHtml(price)}</b></div>`:""}
      <div class="card-foot"><span>${r.phone?`<a class="phone-link" href="tel:${escapeHtml(normalizePhone(r.phone))}">☎ ${escapeHtml(r.phone)}</a>`:""}</span><span>مشاهده جزئیات ←</span></div>`;
      card.addEventListener("click",()=>showDetails(r.id));
      card.querySelector(".tracking-heart").addEventListener("click",e=>{e.stopPropagation();const item=records.find(x=>x.id===r.id);if(!item)return;item.tracking=item.tracking==="track"?"untrack":"track";persist();renderCards();});
      card.querySelectorAll(".phone-link").forEach(a=>a.addEventListener("click",e=>e.stopPropagation()));
      grid.appendChild(card);
    });
  }
  function renderForm(type,record=null){
    editingId=record?.id||null;const baseFields=type==="building"?buildingFields:type==="land"?landFields:rentFields;
    const fields=[...baseFields,
      {name:"recordDate",label:"تاریخ ثبت",type:"jalaliDate"},
      {name:"tracking",label:"",type:"select",options:[["track","❤️"],["untrack","♡"]]},
      {name:"accountName",label:"اسم اکانت",type:"text",full:true,account:true}
    ];
    $("#formTitle").textContent=(record?"ویرایش ":"ثبت ")+(type==="building"?"ساختمان":type==="land"?"زمین":"اجاره");
    $("#formEyebrow").textContent=record?"EDIT PROPERTY RECORD":"NEW PROPERTY RECORD";
    $("#formFields").innerHTML=fields.map(f=>{
      let val=fieldValue(record||{},f.name);
      if(f.name==="recordDate"&&!val) val=jalaliString(new Date());
      if(f.name==="tracking"&&(!val||val==="all")) val="untrack";
      if(f.name==="vacateDate"&&val==="خالی") val="";
      let control="";
      if(f.type==="select"){
        const hasEmptyOption=f.options.some(o=>o[0]==="");
        control=`<select name="${f.name}" ${f.required?"required":""}>${!val&&!hasEmptyOption?'<option value="" selected></option>':""}${f.options.map(o=>`<option value="${o[0]}" ${String(val)===o[0]?"selected":""}>${o[1]}</option>`).join("")}</select>`;
      }
      else if(f.type==="textarea")control=`<textarea name="${f.name}" placeholder="">${escapeHtml(val)}</textarea>`;
      else if(f.type==="jalaliDate")control=`<div class="date-control"><input name="${f.name}" value="${escapeHtml(val)}" readonly aria-label="${f.label}"><button type="button" class="calendar-toggle" aria-label="باز کردن تقویم">▦</button>${f.name==="vacateDate"?'<button type="button" class="date-empty" data-date-empty="1">خالی</button>':""}</div><div class="jalali-calendar" hidden></div>`;
      else {
        const moneyFields=["price","pricePerMeter","deposit","monthlyRent","dealAmount","lastPrice"];
        const numericMoney=moneyFields.includes(f.name);
        const shown=numericMoney&&val!==""?Number(val).toLocaleString("en-US") : val;
        control=`<input name="${f.name}" type="${numericMoney?"text":f.type||"text"}" ${numericMoney?'inputmode="numeric" data-money="1"':""} value="${escapeHtml(shown)}" placeholder="" ${f.min!==undefined&&!numericMoney?`min="${f.min}"`:""} ${f.step?`step="${f.step}"`:""} ${f.required?"required":""}>`;
      }
      if(f.account) control=`<button type="button" class="account-reveal">نمایش اسم اکانت</button><input name="accountName" type="text" value="${escapeHtml(val)}" placeholder="" hidden>`;
      return `<div class="field ${f.full?"full":""}" ${f.account?'data-account="1"':""} ${f.condition?`data-condition="${f.condition}"` : ""} ${f.showFor?`data-show-for="${f.showFor}"`:""}><label>${f.label}</label>${control}</div>`;
    }).join("");
    $$(".account-reveal",$("#formFields")).forEach(btn=>btn.addEventListener("click",()=>{const input=$("input[name=accountName]",btn.parentElement);input.hidden=!input.hidden;btn.textContent=input.hidden?"نمایش اسم اکانت":"مخفی کردن اسم اکانت";if(!input.hidden)input.focus();}));
    $$("[data-money]",$("#formFields")).forEach(input=>input.addEventListener("input",()=>{
      const digits=input.value.replace(/,/g,"").replace(/[۰-۹]/g,d=>String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[^0-9]/g,"");
      input.value=digits?Number(digits).toLocaleString("en-US"):"";
    }));
    $$("[data-date-empty]",$("#formFields")).forEach(btn=>btn.addEventListener("click",()=>{const input=$("input",btn.parentElement);input.value="خالی";}));

    if(type==="building"){
      const saleSelect=$("[name=saleType]");
      const syncBuildingFields=()=>{$$("[data-show-for=building]",$("#formFields")).forEach(el=>{el.hidden=saleSelect.value==="unit";});};
      saleSelect?.addEventListener("change",syncBuildingFields);syncBuildingFields();
    }
    if(type==="rent"){
      const propertySelect=$("[name=propertyType]"),intentSelect=$("[name=rentIntent]");
      const syncRentFields=()=>{$$("[data-show-for]",$("#formFields")).forEach(el=>{const mode=el.dataset.showFor;el.hidden=(mode==="apartment"&&propertySelect.value!=="apartment")||(mode==="offer"&&intentSelect.value!=="offer");});};
      propertySelect?.addEventListener("change",syncRentFields);intentSelect?.addEventListener("change",syncRentFields);syncRentFields();
    }
    $$(".calendar-toggle",$("#formFields")).forEach(btn=>btn.addEventListener("click",()=>{
      const field=btn.closest(".field"),input=$("input",field),panel=$(".jalali-calendar",field);
      if(!panel.hidden){panel.hidden=true;activeCalendar=null;return;}
      $$(".jalali-calendar").forEach(x=>x.hidden=true);panel.hidden=false;activeCalendar={input,panel};
      const p=parseJalali(input.value)||jalaliParts(new Date());drawCalendar(panel,p.jy,p.jm,input);
    }));
    $("#propertyForm").dataset.type=type;openModal("formModal");$("#formModal .modal").scrollTop=0;window.scrollTo({top:0,behavior:"instant"});
    history.pushState({idealModal:"formModal"},"","#form");
  }
  function drawCalendar(panel,jy,jm,input){
    const first=jalaliMonthStart(jy,jm),days=[];const firstOffset=(first.getDay()+1)%7;
    const next=jm===12?jalaliMonthStart(jy+1,1):jalaliMonthStart(jy,jm+1);
    const count=Math.round((next-first)/86400000);
    for(let i=0;i<firstOffset;i++)days.push('<span class="calendar-blank"></span>');
    for(let d=1;d<=count;d++)days.push(`<button type="button" class="calendar-day ${input.value===`${jy}/${pad2(jm)}/${pad2(d)}`?"selected":""}" data-day="${d}">${fa(d)}</button>`);
    panel.innerHTML=`<div class="calendar-head"><button type="button" data-month="-1" aria-label="ماه قبل">‹</button><b>${jalaliMonthNames[jm-1]} ${fa(jy)}</b><button type="button" data-month="1" aria-label="ماه بعد">›</button></div><div class="calendar-grid">${jalaliWeekDays.map(x=>`<span class="calendar-weekday">${x.slice(0,1)}</span>`).join("")}${days.join("")}</div><div class="calendar-foot"><button type="button" data-today="1">امروز</button></div>`;
    panel.querySelectorAll("[data-month]").forEach(b=>b.addEventListener("click",()=>{let m=jm+Number(b.dataset.month),y=jy;if(m<1){m=12;y--;}if(m>12){m=1;y++;}drawCalendar(panel,y,m,input);}));
    panel.querySelectorAll("[data-day]").forEach(b=>b.addEventListener("click",()=>{input.value=`${jy}/${pad2(jm)}/${pad2(+b.dataset.day)}`;panel.hidden=true;activeCalendar=null;}));
    panel.querySelector("[data-today]").addEventListener("click",()=>{input.value=jalaliString(new Date());panel.hidden=true;activeCalendar=null;});
  }
  function showDetails(id){
    const r=records.find(x=>x.id===id);if(!r)return;
    listScrollY=window.scrollY;
    const isB=r.type==="building",isL=r.type==="land",isR=r.type==="rent";
    const propertyNames={apartment:"آپارتمان",house_villa:"خانه و ویلا",apartment_house:"آپارتمان و خانه",commercial:"مغازه و ملک تجاری",residential_commercial:"مسکونی و تجاری",other:"سایر"};
    const fields=isB?[
      ["نوع فروش",r.saleType==="unit"?"فروش واحد":"فروش ساختمان"],["نوع ملک",propertyNames[r.propertyType]],["نام و نام خانوادگی مالک",r.seller],["شماره تماس",r.phone,"phone"],["مساحت ملک",r.area?`${fa(r.area)} متر مربع`:""],["مساحت زیربنا",r.builtArea?`${fa(r.builtArea)} متر مربع`:""],...(r.saleType==="unit"?[]:[["طول ملک",r.length],["عرض ملک",r.width]]),["سال ساخت",r.builtYear],["تعداد اتاق",r.rooms],["طبقه واحد",r.unitFloor],["تعداد کل طبقات",r.floors],["نوع سازه",r.structure==="full"?"تمام شناژ":r.structure==="semi"?"نیمه اسکلت":r.structure==="demolition"?"کلنگی":""],["وضعیت سند",r.deed==="yes"?"دارد":r.deed==="no"?"ندارد":""],["آسانسور",r.elevator==="yes"?"دارد":r.elevator==="no"?"ندارد":""],["پارکینگ",r.parking==="yes"?"دارد":r.parking==="no"?"ندارد":r.parking==="yard"?"حیاط ماشین‌رو":""],["انباری",r.storage==="yes"?"دارد":r.storage==="no"?"ندارد":""],["بالکن",r.balcony==="yes"?"دارد":r.balcony==="no"?"ندارد":""],["منطقه",r.region],["قیمت کل فروش",r.price?money(r.price):""],["قیمت هر متر",r.pricePerMeter?money(r.pricePerMeter):""],["آدرس",r.address,"full"],["توضیحات",r.description,"full"]
    ]:isL?[
      ["بلوک یا باکس",r.block],["قطعه",r.plot],["شماره تماس",r.phone,"phone"],["قیمت کل زمین",r.dealAmount?money(r.dealAmount):""],["قیمت هر متر",r.pricePerMeter?money(r.pricePerMeter):""],["قیمت آخر",r.lastPrice?money(r.lastPrice):""],["نام و نام خانوادگی",r.person],["متراژ ملک",r.area?`${fa(r.area)} متر مربع`:""],["منطقه",r.region],["توضیحات",r.description,"full"]
    ]:[
      ["نوع درخواست",r.rentIntent==="want"?"خواهان ملک":"اجاره ملک"],["نوع ملک",propertyNames[r.propertyType]],["نام و نام خانوادگی",r.person],["شماره تماس",r.phone,"phone"],["مبلغ رهن",r.deposit?money(r.deposit):""],["مبلغ اجاره",r.monthlyRent?money(r.monthlyRent):""],["تعداد طبقات",r.floors],["طبقه چند",r.unitFloor],["پارکینگ",r.parking==="yes"?"دارد":r.parking==="no"?"ندارد":r.parking==="yard"?"حیاط ماشین‌رو":""],["اتاق خواب",r.rooms],["مساحت",r.area?`${fa(r.area)} متر مربع`:""],["پذیرایی",r.reception],["ورودی ساختمان",r.entrance==="shared"?"مشترک":r.entrance==="separate"?"مجزا":""],["کابینت",r.cabinet==="full"?"کامل":r.cabinet==="half"?"نیمه":r.cabinet==="none"?"ندارد":""],["آدرس ملک",r.address,"full"],["تاریخ موعد تخلیه",r.rentIntent==="offer"?r.vacateDate:""],["توضیحات",r.description,"full"]
    ];
    fields.push(["تاریخ ثبت",r.recordDate]);
    const title=isB?(r.address||"ساختمان"):isL?([r.plot?`قطعه ${r.plot}`:"",r.block?`بلوک ${r.block}`:""].filter(Boolean).join(" · ")||"فایل زمین"):(propertyNames[r.propertyType]||"فایل اجاره");
    $("#detailContent").innerHTML=`<h2 class="detail-title">${escapeHtml(title)}</h2>
      <div class="detail-grid">${fields.filter(f=>f[1]!==undefined&&f[1]!==""&&f[1]!==null).map(f=>{
        let val=escapeHtml(f[1]); if(f[0]==="توضیحات") val=val.replace(/\r?\n/g,"<br>");
        if(f[2]==="phone"){const tel=normalizePhone(f[1]);val=`<a href="tel:${escapeHtml(tel)}">☎ ${escapeHtml(f[1])}</a>`;}
        return `<div class="detail-item ${f[2]==="full"||f[2]==="media"||["بلوک یا باکس","قطعه"].includes(f[0])?"full":""}"><small>${f[0]}</small><b>${val}</b></div>`;
      }).join("")}</div>
      <div class="detail-actions">${r.accountName?'<button class="btn btn-ghost account-icon-btn" id="showAccountBtn" type="button" aria-label="نمایش اسم اکانت" title="نمایش اسم اکانت">♙</button>':""}<button class="btn btn-ghost detail-heart-btn" id="detailHeartBtn" type="button">${r.tracking==="track"?"❤️":"♡"}</button><button class="btn btn-primary" id="editRecordBtn">ویرایش اطلاعات</button><button class="btn danger-btn" id="deleteRecordBtn">حذف فایل</button></div>`;
    $("#showAccountBtn")?.addEventListener("click",e=>{e.currentTarget.textContent=r.accountName;e.currentTarget.classList.add("account-name-revealed");e.currentTarget.title="اسم اکانت";});
    $("#detailHeartBtn").addEventListener("click",()=>{r.tracking=r.tracking==="track"?"untrack":"track";persist();$("#detailHeartBtn").textContent=r.tracking==="track"?"❤️":"♡";renderCards();});
    $("#editRecordBtn").addEventListener("click",()=>{closeModal("detailModal");renderForm(r.type,r);});
    $("#deleteRecordBtn").addEventListener("click",()=>{if(confirm("از حذف این فایل مطمئنی؟ این کار قابل بازگشت نیست.")){records=records.filter(x=>x.id!==id);persist();closeModal("detailModal");refresh();showToast("فایل حذف شد.");}});
    openModal("detailModal");history.pushState({idealModal:"detailModal"},"","#detail");
  }

  const printLabels={
    propertyType:"نوع ملک",saleType:"نوع فروش",rentIntent:"نوع درخواست",seller:"نام و نام خانوادگی مالک",person:"نام و نام خانوادگی",
    phone:"شماره تماس",area:"مساحت",builtArea:"مساحت زیربنا",length:"طول ملک",width:"عرض ملک",builtYear:"سال ساخت",
    rooms:"تعداد اتاق",unitFloor:"طبقه واحد",floors:"تعداد طبقات",structure:"نوع سازه",deed:"وضعیت سند",
    elevator:"آسانسور",parking:"پارکینگ",storage:"انباری",balcony:"بالکن",address:"آدرس",price:"قیمت کل فروش",
    pricePerMeter:"قیمت هر متر",description:"توضیحات",block:"بلوک یا باکس",plot:"قطعه",
    dealAmount:"قیمت کل زمین",lastPrice:"قیمت آخر",region:"منطقه",deposit:"مبلغ رهن",
    monthlyRent:"مبلغ اجاره",reception:"پذیرایی",entrance:"ورودی ساختمان",cabinet:"کابینت",
    vacateDate:"تاریخ موعد تخلیه",recordDate:"تاریخ ثبت"
  };
  const printValue=(k,v,r)=>{
    if(k==="propertyType")return ({apartment:"آپارتمان",house_villa:"خانه و ویلا",apartment_house:"آپارتمان و خانه",commercial:"مغازه و ملک تجاری",residential_commercial:"مسکونی و تجاری",other:"سایر"})[v]||v;
    if(k==="rentIntent")return v==="want"?"خواهان ملک":"اجاره ملک";
    if(k==="saleType")return v==="unit"?"فروش واحد":"فروش ساختمان";
    if(["price","pricePerMeter","dealAmount","lastPrice","deposit","monthlyRent"].includes(k))return money(v);
    if(["area","builtArea","length","width","builtYear","rooms","floors"].includes(k))return fa(v);
    if(["elevator","storage","balcony","deed"].includes(k))return v==="yes"?"دارد":v==="no"?"ندارد":v;
    if(k==="parking")return v==="yes"?"دارد":v==="no"?"ندارد":v==="yard"?"حیاط ماشین‌رو":v;
    if(k==="entrance")return v==="shared"?"مشترک":v==="separate"?"مجزا":v;
    if(k==="cabinet")return ({full:"کامل",half:"نیمه",none:"ندارد"})[v]||v;
    if(k==="structure")return v==="full"?"تمام شناژ":v==="semi"?"نیمه اسکلت":v==="demolition"?"کلنگی":v;
    return String(v);
  };
  function printRecordHtml(r,index){
    const typeName=r.type==="building"?"ساختمان":r.type==="land"?"زمین":"اجاره";
    const keys=Object.keys(r).filter(k=>k!=="media"&&printLabels[k]&&r[k]!==undefined&&r[k]!==null&&r[k]!==""&&!(r.type==="land"&&["structure","deed","elevator","storage","parking","balcony"].includes(k)));
    const used=new Set();
    const makeItem=k=>{
      if(!keys.includes(k)||used.has(k))return "";
      used.add(k);
      return `<div class="item item-${escapeHtml(k)}"><span>${escapeHtml(printLabels[k])}</span><b>${escapeHtml(printValue(k,r[k],r))}</b></div>`;
    };
    const group=(className,groupKeys)=>{
      const content=groupKeys.map(makeItem).join("");
      return content?`<div class="print-group ${className}">${content}</div>`:"";
    };
    let layout="";
    if(r.type==="building"){
      layout=group("building-top",["region","address","price","area","builtArea"])
        +group("print-middle",keys.filter(k=>!["region","address","price","area","builtArea","seller","phone"].includes(k)))
        +group("building-bottom",["seller","phone"]);
    }else if(r.type==="land"){
      layout=group("land-block",["block","plot"])
        +group("land-contact",["person","phone"])
        +group("land-main",["region","dealAmount","lastPrice","pricePerMeter","area"])
        +group("print-middle",keys.filter(k=>!["block","plot","person","phone","region","dealAmount","lastPrice","pricePerMeter","area","description","recordDate"].includes(k)))
        +group("print-bottom",["description","recordDate"]);
    }else{
      layout=group("rent-contact",["person","phone"])
        +group("rent-money",["deposit","monthlyRent"])
        +group("rent-address",["area","address"])
        +group("print-middle",keys.filter(k=>!["person","phone","deposit","monthlyRent","area","address","description","recordDate"].includes(k)))
        +group("print-bottom",["description","recordDate"]);
    }
    // Any recognized field not explicitly assigned above is still printed.
    layout+=group("print-middle print-leftovers",keys.filter(k=>!used.has(k)));
    return `<section class="record record-${r.type}"><header><strong>${fa(index+1)}. ${typeName}</strong></header><div class="print-groups">${layout}</div></section>`;
  }
  function doPrint(mode){
    let selected=[];
    if(mode==="day"){
      const todayDate=jalaliString(new Date());
      selected=records.filter(r=>(r.recordDate||"")===todayDate);
    }else if(mode==="all")selected=[...records];
    else if(mode==="tracking")selected=records.filter(r=>r.tracking==="track");
    else selected=$$("#printSelection input:checked").map(c=>records.find(r=>r.id===c.value)).filter(Boolean);
    const category=$("#printCategory")?.value||"all";
    if(category!=="all")selected=selected.filter(r=>r.type===category);
    if(!selected.length){showToast("اطلاعاتی برای چاپ انتخاب نشده است.");return;}
    const w=window.open("","_blank");
    if(!w){showToast("پنجره چاپ باز نشد؛ اجازه بازشدن پنجره را فعال کن.");return;}
    const body=selected.map(printRecordHtml).join("");
    w.document.open();
    w.document.write(`<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><title>گزارش املاک</title><style>
      *{box-sizing:border-box}body{font-family:Tahoma,Arial,sans-serif;color:#243447;margin:22px;direction:rtl;background:#f4f8fc}
      h1{font-size:21px;text-align:center;color:#245b78;margin:0 0 8px}.meta{text-align:center;color:#60788a;font-size:11px;margin-bottom:22px}
      .record{break-inside:avoid;border:1px solid #c9dce8;border-radius:10px;padding:12px;margin:0 0 14px;background:#fff}
      .record header{display:flex;justify-content:space-between;border-bottom:2px solid #d9eaf2;padding-bottom:8px;margin-bottom:10px;color:#245b78}
      .record header small{color:#60788a}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 14px}
      .item{display:flex;gap:8px;font-size:12px;line-height:1.8;min-width:0;padding:4px 7px;border-radius:6px;background:#f1f7fa}.item.full{grid-column:1/-1}.item span{color:#547184;white-space:nowrap}.item b{font-weight:600;color:#243447;overflow-wrap:anywhere;white-space:pre-wrap}
      .print-groups{display:flex;flex-direction:column;gap:8px}.print-group{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px 12px;min-width:0}.print-group .item{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:2px;min-width:0}.print-group .item span{white-space:normal}.print-group .item b{width:100%;text-align:center}.print-group.building-top{grid-template-columns:repeat(3,minmax(0,1fr))}.print-group.building-bottom{display:flex;flex-direction:column;align-items:stretch;width:50%;min-width:0}.print-group.land-block,.print-group.land-contact,.print-group.land-main,.print-group.rent-contact,.print-group.rent-money,.print-group.rent-address,.print-group.print-bottom{display:flex;flex-direction:column;align-items:stretch;width:100%}.print-group.print-middle{justify-items:stretch}
      @media(max-width:600px){.print-group.building-top{grid-template-columns:repeat(3,minmax(0,1fr))}.print-group.building-bottom{width:65%}}
      @media print{*{-webkit-print-color-adjust:exact;print-color-adjust:exact}body{margin:10mm;background:#f4f8fc}.record{break-inside:avoid}}
    </style></head><body><h1>گزارش املاک ایده آل</h1><div class="meta">تعداد فایل: ${fa(selected.length)} | تاریخ چاپ: ${escapeHtml(jalaliString(new Date()))}</div>${body}</body></html>`);
    w.document.close();
    w.onload=()=>{w.focus();w.print();};
  }
  function renderPrintSelection(){
    const el=$("#printSelection");
    el.innerHTML=records.map((r,i)=>{
      const kind=r.type==="building"?"ساختمان":r.type==="land"?"زمین":"اجاره";
      const name=r.address||r.region||r.person||r.seller||r.plot||kind;
      return `<label class="print-choice"><input type="checkbox" value="${escapeHtml(r.id)}"><span>${kind} - ${escapeHtml(name)} <small>${escapeHtml(r.recordDate||"")}</small></span></label>`;
    }).join("")||'<p class="modal-subtitle">هنوز فایلی ثبت نشده است.</p>';
  }

  function renderBulkDeleteSelection(){
    const category=$("#bulkDeleteType")?.value||"all";
    const list=records.filter(r=>category==="all"||r.type===category);
    const el=$("#bulkDeleteItems");
    el.innerHTML=list.map(r=>{
      const kind=r.type==="building"?"ساختمان":r.type==="land"?"زمین":"اجاره";
      const name=r.person||r.seller||r.address||r.region||r.plot||kind;
      return `<label class="bulk-delete-choice"><input type="checkbox" value="${escapeHtml(r.id)}"><span><b>${kind}</b><strong>${escapeHtml(name)}</strong><small>${escapeHtml(r.phone||"")} ${r.recordDate?"· "+escapeHtml(r.recordDate):""}</small></span></label>`;
    }).join("")||'<p class="modal-subtitle">موردی برای نمایش وجود ندارد.</p>';
    $("#bulkDeleteSelectAll").checked=false;
    updateBulkDeleteCount();
  }
  function updateBulkDeleteCount(){
    const count=$$("#bulkDeleteItems input:checked").length;
    $("#bulkDeleteCount").textContent=fa(count);
    const boxes=$$("#bulkDeleteItems input[type=checkbox]");
    $("#bulkDeleteSelectAll").checked=boxes.length>0&&boxes.every(x=>x.checked);
  }
  function deleteSelectedRecords(){
    const ids=new Set($$("#bulkDeleteItems input:checked").map(x=>x.value));
    if(!ids.size){showToast("ابتدا فایل‌هایی را برای حذف انتخاب کن.");return;}
    if(!confirm(`${fa(ids.size)} فایل انتخاب شده حذف شوند؟ این کار قابل بازگشت نیست.`))return;
    records=records.filter(r=>!ids.has(String(r.id)));
    persist();refresh();renderBulkDeleteSelection();closeModal("bulkDeleteModal");
    showToast(`${fa(ids.size)} فایل انتخاب‌شده حذف شد.`);
  }

  function refresh(){renderStats();renderCards();}
  function backup(){
    const payload={app:"RealEstateNetwork",version:1,exportedAt:today(),records};
    const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});
    const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;
    const d=new Date().toLocaleDateString("fa-IR").replaceAll("/","-");a.download=`real-estate-backup-${d}.json`;a.click();URL.revokeObjectURL(url);
    showToast("فایل بکاپ JSON آماده شد.");
  }
  async function restore(file){
    if(!file)return;
    try{
      const data=JSON.parse(await file.text());
      const incoming=Array.isArray(data)?data:data.records;
      if(!Array.isArray(incoming))throw new Error("ساختار فایل معتبر نیست.");
      const valid=incoming.filter(r=>r&&typeof r==="object"&&["building","land","rent"].includes(r.type));
      if(!valid.length)throw new Error("هیچ رکورد معتبری در فایل پیدا نشد.");

      // Restore is strictly additive: never replace, clear, or delete current records.
      if(!confirm("اطلاعات جدید اضافه شود؟"))return;

      const usedIds=new Set(records.map(r=>String(r.id)));
      const makeId=()=> (
        (typeof crypto!=="undefined"&&crypto.randomUUID)
          ?crypto.randomUUID()
          :`restored-${Date.now()}-${Math.random().toString(36).slice(2)}`
      );
      valid.forEach(source=>{
        const item={...source};
        let id=item.id?String(item.id):"";
        if(!id||usedIds.has(id)){
          do{id=makeId();}while(usedIds.has(id));
        }
        usedIds.add(id);
        item.id=id;
        records.push(item);
      });

      persist();
      refresh();
      showToast(`${fa(valid.length)} رکورد جدید اضافه شد؛ اطلاعات قبلی حفظ شدند.`);
    }catch(e){
      showToast("بازیابی ناموفق بود: "+(e.message||"فایل JSON نامعتبر است."));
    }finally{
      $("#restoreInput").value="";
    }
  }

  $("#addBtn").addEventListener("click",()=>{openModal("typeModal");history.pushState({idealModal:"typeModal"},"","#new");});
  $$("[data-create]").forEach(b=>b.addEventListener("click",()=>{closeModal("typeModal");renderForm(b.dataset.create);}));
  $$("[data-close]").forEach(b=>b.addEventListener("click",()=>closeModal(b.dataset.close)));
  $("#formBackBtn").addEventListener("click",()=>{closeModal("formModal");openModal("typeModal");history.replaceState({idealModal:"typeModal"},"","#new");});
  $$(".modal-backdrop").forEach(back=>back.addEventListener("click",e=>{if(e.target===back)closeModal(back.id);}));
  document.addEventListener("keydown",e=>{if(e.key==="Escape"){const visible=$$(".modal-backdrop:not([hidden])");if(visible.length)closeModal(visible[visible.length-1].id);}});
  window.addEventListener("popstate",()=>{const visible=$$(".modal-backdrop:not([hidden])");if(visible.length){const top=visible[visible.length-1];if(top.id==="formModal"){closeModal("formModal");openModal("typeModal");}else closeModal(top.id);}});
  $$(".view-tab").forEach(b=>b.addEventListener("click",()=>setActiveType(b.dataset.type)));
  $("#searchInput").addEventListener("input",renderCards);$("#sortSelect").addEventListener("change",()=>{sortReversed=false;updateSortButton();renderCards();});
  $("#sortReverseBtn").addEventListener("click",()=>{sortReversed=!sortReversed;updateSortButton();renderCards();});
  $("#similarRecordsBtn").addEventListener("click",showSimilarRecords);
  $("#resetFilters").addEventListener("click",()=>{$("#searchInput").value="";renderFilters();renderCards();});
  $("#backupBtn").addEventListener("click",backup);
  $("#printBtn").addEventListener("click",()=>{renderPrintSelection();openModal("printModal");});
  $("#printDayBtn").addEventListener("click",()=>doPrint("day"));
  $("#printAllBtn").addEventListener("click",()=>doPrint("all"));
  $("#printTrackingBtn").addEventListener("click",()=>doPrint("tracking"));
  $("#printSelectedBtn").addEventListener("click",()=>doPrint("selected"));
  $("#bulkDeleteBtn").addEventListener("click",()=>{renderBulkDeleteSelection();openModal("bulkDeleteModal");});
  $("#bulkDeleteType").addEventListener("change",renderBulkDeleteSelection);
  $("#bulkDeleteSelectAll").addEventListener("change",e=>{$$("#bulkDeleteItems input[type=checkbox]").forEach(c=>c.checked=e.target.checked);updateBulkDeleteCount();});
  $("#bulkDeleteItems").addEventListener("change",updateBulkDeleteCount);
  $("#bulkDeleteConfirmBtn").addEventListener("click",deleteSelectedRecords);
  $("#restoreBtn").addEventListener("click",()=>$("#restoreInput").click());
  $("#restoreInput").addEventListener("change",e=>restore(e.target.files[0]));
  $("#propertyForm").addEventListener("submit",e=>{
    e.preventDefault();
    const form=e.currentTarget,type=form.dataset.type;
    $$("[data-money]",form).forEach(input=>input.value=input.value.replace(/,/g,"").replace(/[۰-۹]/g,d=>String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))));
    const clearedLandOptions=type==="land"?["structure","deed","elevator","storage","parking","balcony"].filter(k=>form.elements.namedItem(k)?.value===""):[];
    const clearedBuildingOptions=type==="building"?["structure","deed","elevator","parking","storage","balcony"].filter(k=>form.elements.namedItem(k)?.value===""):[];
    const data=Object.fromEntries(new FormData(form).entries());
    Object.keys(data).forEach(k=>{
      if(data[k]==="")delete data[k];
      else if(["area","length","width","builtArea","floors","builtYear","rooms","price","pricePerMeter","deposit","monthlyRent","dealAmount","lastPrice"].includes(k))data[k]=Number(String(data[k]).replace(/,/g,""));
    });
    if(type==="building"&&data.saleType==="unit"){delete data.length;delete data.width;}
    if(type==="land"&&!data.block){delete data.block;delete data.parcelType;}
    if(type==="land"&&!data.plot)delete data.plot;
    if(type==="rent"&&data.rentIntent==="want")delete data.vacateDate;
    if(type==="rent"&&data.propertyType!=="apartment"){delete data.floors;delete data.unitFloor;delete data.entrance;}
    if(editingId){
      const i=records.findIndex(r=>r.id===editingId);
      if(i>=0){
        const updated={...records[i],...data,updatedAt:today()};
        if(type==="building")clearedBuildingOptions.forEach(k=>delete updated[k]);
        if(type==="land"){clearedLandOptions.forEach(k=>delete updated[k]);if(!data.block){delete updated.block;delete updated.parcelType;}if(!data.plot)delete updated.plot;}
        if(type==="building"&&data.saleType==="unit"){delete updated.length;delete updated.width;}
        if(type==="rent"&&data.rentIntent==="want")delete updated.vacateDate;
        if(type==="rent"&&data.propertyType!=="apartment"){delete updated.floors;delete updated.unitFloor;delete updated.entrance;}
        records[i]=updated;
      }
    }else {
      const duplicateComparable=value=>Object.fromEntries(Object.entries(value).filter(([k,v])=>!["id","createdAt","updatedAt","recordDate","tracking","accountName"].includes(k)&&v!==undefined&&v!==null&&v!=="").sort(([a],[b])=>a.localeCompare(b)));
      const incoming={type,...data,recordDate:data.recordDate||jalaliString(new Date()),createdAt:today()};
      const incomingKey=JSON.stringify(duplicateComparable(incoming));
      const duplicate=records.find(r=>r.type===type&&JSON.stringify(duplicateComparable(r))===incomingKey);
      if(duplicate){
        if(confirm("اطلاعات کاملاً تکراری است. می‌خواهی اطلاعات جدید جایگزین قبلی شود؟ برای نگه‌داشتن هر دو مورد، «لغو» را بزن.")){
          const index=records.findIndex(r=>r.id===duplicate.id);
          records[index]={...duplicate,...incoming,id:duplicate.id,createdAt:duplicate.createdAt,updatedAt:today()};
        }else records.unshift({id:crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random().toString(16).slice(2),...incoming});
      }else records.unshift({id:crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random().toString(16).slice(2),...incoming});
    }
    persist();closeModal("formModal");refresh();showToast(editingId?"اطلاعات با موفقیت ویرایش شد.":"فایل جدید ثبت شد.");
    if(type!==activeType)setActiveType(type);
  });
  renderSort();renderFilters();refresh();
})();
