/* Lecteur : sommaire, marque-pages, progression, thème, notes en fenêtre */
(function(){
  "use strict";
  var KEY = "ajwiba-mufida-";
  var S = window.SOMMAIRE || [];
  var BASE = document.body.getAttribute("data-base") || "";
  var CUR = document.body.getAttribute("data-ch") || "";

  function get(k, def){ try{ var v = localStorage.getItem(KEY+k); return v ? JSON.parse(v) : def; }catch(e){ return def; } }
  function set(k, v){ try{ localStorage.setItem(KEY+k, JSON.stringify(v)); }catch(e){} }
  function del(k){ try{ localStorage.removeItem(KEY+k); }catch(e){} }
  function $(s, r){ return (r||document).querySelector(s); }
  function $$(s, r){ return Array.prototype.slice.call((r||document).querySelectorAll(s)); }
  function esc(t){ return String(t).replace(/[&<>"]/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]; }); }

  /* ---------- Thème ---------- */
  function applyTheme(t){ document.documentElement.setAttribute("data-theme", t); var b=$("#themeBtn"); if(b) b.innerHTML = t==="dark" ? "☀️<span class='lbl-hide'> Clair</span>" : "🌙<span class='lbl-hide'> Sombre</span>"; }
  var theme = get("theme", null) || ((window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches) ? "dark" : "light");
  applyTheme(theme);

  /* ---------- Taille du texte ---------- */
  var fs = get("fs", 1.08);
  document.documentElement.style.setProperty("--fs", fs+"rem");

  /* ---------- Toast ---------- */
  function toast(msg, act, fn){ var t=$("#toast"); if(!t) return; t.innerHTML=esc(msg);
    if(act){ var b=document.createElement("button"); b.className="toast-act"; b.textContent=act; b.onclick=function(){ t.classList.remove("show"); fn(); }; t.appendChild(b); }
    t.classList.add("show"); clearTimeout(toast._t); toast._t=setTimeout(function(){ t.classList.remove("show"); }, act?7000:2200); }

  /* ---------- Modale ---------- */
  function closeModal(){ var m=$("#modal"); if(m) m.classList.remove("open"); }
  function modal(title, html, actions, size){
    var bg=$("#modal"); $(".modal", bg).classList.toggle("wide", size==="wide"); $("#modalTitle").textContent=title; $("#modalBody").innerHTML=html;
    var a=$("#modalActs"); a.innerHTML="";
    (actions||[{label:"Fermer"}]).forEach(function(x){
      var b=document.createElement("button"); b.className="btn"+(x.cls?" "+x.cls:""); b.textContent=x.label;
      b.onclick=function(){ bg.classList.remove("open"); if(x.fn) x.fn(); }; a.appendChild(b);
    });
    bg.classList.add("open");
  }
  document.addEventListener("click", function(e){ if(e.target && e.target.id==="modal") e.target.classList.remove("open"); });
  document.addEventListener("keydown", function(e){
    var tg=e.target && e.target.tagName; if(tg==="INPUT"||tg==="TEXTAREA"||tg==="SELECT") { if(e.key!=="Escape") return; }
    else if((e.key==="b"||e.key==="B") && !e.ctrlKey && !e.metaKey && !e.altKey){ if(e.shiftKey) openPanel(); else if($$("section.sec").length) addHere(); return; }
    if(e.key==="Escape"){ var m=$("#modal"); if(m) m.classList.remove("open"); var sb=$("#sidebar"); if(sb) sb.classList.remove("open"); } });

  /* ---------- Progression ---------- */
  var read = get("read", {}); // { sectionId: 1 }
  var total = 0; S.forEach(function(c){ total += c.secs.length; });
  function chDone(c){ return c.secs.length && c.secs.every(function(s){ return read[s.id]; }); }
  function pct(){ var n=0; S.forEach(function(c){ c.secs.forEach(function(s){ if(read[s.id]) n++; }); }); return total ? Math.round(n*100/total) : 0; }
  function refreshProgress(){
    var p=pct(); $$(".pct").forEach(function(e){ e.textContent=p+" %"; });
    $$(".pbar>span").forEach(function(e){ e.style.width=p+"%"; });
    $$(".toc .ch").forEach(function(a){ var c=S[+a.getAttribute("data-i")]; a.classList.toggle("done", chDone(c)); });
  }
  function markRead(id){ if(!read[id]){ read[id]=1; set("read", read); refreshProgress(); } }
  function resetProgress(){
    modal("Réinitialiser", "<p>Voulez-vous effacer toute votre progression de lecture ?<br><small>Les marque-pages sont conservés.</small></p>", [
      {label:"Annuler"},
      {label:"Réinitialiser", cls:"danger", fn:function(){ read={}; set("read", read); del("last"); refreshProgress(); toast("Progression réinitialisée"); }}
    ]);
  }

  /* ---------- Marque-pages ---------- */
  var COLORS = [["or","#c9984f"],["vert","#6f9a5c"],["bleu","#4f7fb3"],["rouge","#c0564a"],["violet","#8a6bb3"]];
  function colHex(c){ for(var i=0;i<COLORS.length;i++) if(COLORS[i][0]===c) return COLORS[i][1]; return COLORS[0][1]; }
  var bms = get("bm", []);
  // migration de l'ancien format
  bms.forEach(function(b){ if(!b.k){ b.k = b.id+"~-1"; b.p = -1; } if(!b.c) b.c="or"; });
  function saveBms(){ set("bm", bms); renderBms(); syncBmBtns(); markBlocks(); updateBadge(); renderHomeBms(); }
  function findBm(k){ for(var i=0;i<bms.length;i++) if(bms[i].k===k) return bms[i]; return null; }
  function isBm(id){ return !!findBm(id+"~-1"); }
  function chIndex(f){ for(var i=0;i<S.length;i++) if(S[i].file===f) return i; return 999; }
  function secIndex(f, id){ var c=S[chIndex(f)]; if(!c) return 0; for(var i=0;i<c.secs.length;i++) if(c.secs[i].id===id) return i; return 0; }
  function bookOrder(a,b){ return (chIndex(a.f)-chIndex(b.f)) || (secIndex(a.f,a.id)-secIndex(b.f,b.id)) || ((a.p||-1)-(b.p||-1)); }
  function bmHref(b){ return BASE+b.f+"#bm="+encodeURIComponent(b.k); }
  function fmtDate(d){ try{ return new Date(d).toLocaleDateString("fr-FR",{day:"numeric",month:"short",year:"numeric"}); }catch(e){ return ""; } }
  var lastRemoved = null;
  function removeBm(k){
    var i=-1; bms.forEach(function(b,j){ if(b.k===k) i=j; }); if(i<0) return;
    lastRemoved=[bms[i]]; bms.splice(i,1); saveBms();
    toast("Marque-page supprimé", "Annuler", undoRemove);
  }
  function undoRemove(){ if(!lastRemoved) return; lastRemoved.forEach(function(b){ if(!findBm(b.k)) bms.push(b); }); lastRemoved=null; saveBms(); refreshPanel(); toast("Restauré"); }

  /* Blocs de texte repérables à l'intérieur des sections */
  function blocks(sec){ return $$(":scope > p, :scope > .matn, :scope > blockquote, :scope > .question, :scope > ul, :scope > h3, :scope > .ar-note", sec); }
  function indexBlocks(){ $$("section.sec").forEach(function(sec){ blocks(sec).forEach(function(el,i){ el.setAttribute("data-pi", i); }); }); }
  function markBlocks(){
    $$("[data-bm]").forEach(function(el){ el.removeAttribute("data-bm"); el.style.removeProperty("--bmc"); });
    bms.forEach(function(b){ if(b.f!==CUR || b.p<0) return; var sec=document.getElementById(b.id); if(!sec) return;
      var el=$("[data-pi='"+b.p+"']", sec); if(el){ el.setAttribute("data-bm","1"); el.style.setProperty("--bmc", colHex(b.c)); el.title="Marque-page"+(b.note?" : "+b.note:""); } });
  }
  function excerpt(el){ var t=(el.innerText||el.textContent||"").replace(/\s+/g," ").trim(); return t.length>140 ? t.slice(0,140)+"…" : t; }
  /* Bloc situé en haut de l'écran */
  function currentBlock(){
    var best=null, lim=innerHeight*0.3;
    $$("[data-pi]").forEach(function(el){ var r=el.getBoundingClientRect(); if(r.bottom>70 && r.top<lim+70 && !best) best=el; });
    if(!best){ $$("[data-pi]").some(function(el){ if(el.getBoundingClientRect().bottom>70){ best=el; return true; } }); }
    return best;
  }
  function colorPicker(sel){
    return "<div class='bm-colors'>"+COLORS.map(function(c){ return "<label><input type='radio' name='bmc' value='"+c[0]+"'"+(c[0]===sel?" checked":"")+"><span style='background:"+c[1]+"' title='"+c[0]+"'></span></label>"; }).join("")+"</div>";
  }
  function editDialog(title, b, isNew, onSave){
    modal(title,
      "<div class='bm-edit'><div class='bm-ex'>"+esc(b.ex||b.t)+"</div>"+
      "<label class='fl'>Note personnelle (facultatif)</label><textarea id='bmNote' rows='3' placeholder='Ex. : à relire, point important…'>"+esc(b.note||"")+"</textarea>"+
      "<label class='fl'>Couleur</label>"+colorPicker(b.c||"or")+"</div>",
      [{label:"Annuler"},
       {label: isNew ? "Ajouter" : "Enregistrer", cls:"primary", fn:function(){
         b.note=$("#bmNote") ? $("#bmNote").value.trim() : ""; var r=$("input[name=bmc]:checked"); b.c = r ? r.value : "or"; onSave(b); }}]);
    setTimeout(function(){ var n=$("#bmNote"); if(n) n.focus(); }, 50);
  }
  /* Ajout à la position courante (paragraphe précis) */
  function addHere(){
    var el=currentBlock(); if(!el){ toast("Ouvrez un chapitre pour placer un marque-page"); return; }
    var sec=el.closest("section.sec"), k=sec.id+"~"+el.getAttribute("data-pi");
    var ex=findBm(k);
    if(ex){ editDialog("Modifier le marque-page", ex, false, function(){ saveBms(); toast("Marque-page modifié"); }); return; }
    var b={k:k, id:sec.id, p:+el.getAttribute("data-pi"), t:secTitle(sec), ex:excerpt(el), ch:chTitle(), f:CUR, d:Date.now(), c:"or", note:""};
    editDialog("Nouveau marque-page à cet endroit", b, true, function(b){ bms.push(b); saveBms(); toast("Marque-page ajouté"); });
  }
  function secTitle(sec){ var bt=$(".bm-btn", sec); return bt ? bt.getAttribute("data-t") : (sec.getAttribute("data-title")||""); }
  function chTitle(){ var c=S[chIndex(CUR)]; return c ? c.title : ""; }
  /* Marque-page de section (bouton à côté du titre) */
  function toggleBm(id, title, ch, file){
    var k=id+"~-1";
    if(findBm(k)){ removeBm(k); }
    else { var sec=document.getElementById(id), first=sec ? $("[data-pi]", sec) : null;
      bms.push({k:k, id:id, p:-1, t:title, ex:first?excerpt(first):"", ch:ch, f:file, d:Date.now(), c:"or", note:""}); saveBms(); toast("Marque-page ajouté"); }
  }
  /* Liste courte dans le sommaire */
  function renderBms(){
    var ul=$("#bmList"); if(!ul) return;
    if(!bms.length){ ul.innerHTML="<li class='bm-empty'>Aucun marque-page. Utilisez 🔖 à côté d'un titre, ou « 🔖＋ » en haut pour marquer le passage que vous lisez.</li>"; return; }
    var list=bms.slice().sort(function(a,b){ return b.d-a.d; });
    ul.innerHTML = list.slice(0,6).map(function(b){
      return "<li><span class='dot' style='background:"+colHex(b.c)+"'></span><a href='"+bmHref(b)+"' data-go='"+esc(b.k)+"'>"+esc(b.t)+(b.p>=0?" <em>(passage)</em>":"")+"<small>"+esc(b.ch)+"</small></a><button title='Supprimer' data-rm='"+esc(b.k)+"'>✕</button></li>";
    }).join("") + "<li class='bm-all'><button class='btn' id='bmAll' style='width:100%;justify-content:center'>📑 Tous les marque-pages ("+bms.length+")</button></li>";
    $$("[data-rm]", ul).forEach(function(btn){ btn.onclick=function(){ removeBm(btn.getAttribute("data-rm")); }; });
    $("#bmAll").onclick=openPanel;
    bindGo(ul);
  }
  function bindGo(root){ $$("[data-go]", root).forEach(function(a){ a.addEventListener("click", function(e){ var b=findBm(a.getAttribute("data-go")); if(b && b.f===CUR){ e.preventDefault(); closeModal(); var sb=$("#sidebar"); if(sb && innerWidth<900) sb.classList.remove("open"); history.replaceState(null,"","#bm="+encodeURIComponent(b.k)); goTo(b); } }); }); }
  function syncBmBtns(){ $$(".bm-btn").forEach(function(b){ var on=isBm(b.getAttribute("data-id")); b.classList.toggle("on", on); b.title= on ? "Retirer le marque-page de cette question" : "Marquer cette question"; }); }
  function updateBadge(){ $$(".bm-h-n").forEach(function(e){ e.textContent=bms.length||""; }); var n=$("#bmCount"); if(n){ n.textContent=bms.length; n.style.display=bms.length?"inline-block":"none"; } }

  /* Panneau complet */
  var panelState={q:"", sort:"recent"};
  function openPanel(){
    modal("Mes marque-pages",
      "<div class='bm-tools'><input type='search' id='bmQ' placeholder='Rechercher (titre, extrait, note)…' value='"+esc(panelState.q)+"'>"+
      "<select id='bmSort'><option value='recent'>Plus récents</option><option value='book'>Ordre du livre</option><option value='color'>Par couleur</option></select></div>"+
      "<div id='bmPanel'></div>"+
      "<div class='bm-foot'><button class='btn' id='bmExp'>⬇ Exporter</button><label class='btn' style='cursor:pointer'>⬆ Importer<input type='file' id='bmImp' accept='application/json,.json' hidden></label>"+
      "<button class='btn danger' id='bmClear'>🗑 Effacer tous les marque-pages</button></div>",
      [{label:"Fermer"}], "wide");
    $("#bmSort").value=panelState.sort;
    $("#bmQ").oninput=function(){ panelState.q=this.value; refreshPanel(); };
    $("#bmSort").onchange=function(){ panelState.sort=this.value; refreshPanel(); };
    $("#bmExp").onclick=exportBms; $("#bmImp").onchange=importBms; $("#bmClear").onclick=clearBms;
    refreshPanel();
  }
  function refreshPanel(){
    var box=$("#bmPanel"); if(!box) return;
    var q=panelState.q.toLowerCase().trim();
    var list=bms.filter(function(b){ return !q || [b.t,b.ex,b.note,b.ch].join(" ").toLowerCase().indexOf(q)>=0; });
    if(panelState.sort==="book") list.sort(bookOrder);
    else if(panelState.sort==="color") list.sort(function(a,b){ return (a.c<b.c?-1:a.c>b.c?1:0) || bookOrder(a,b); });
    else list.sort(function(a,b){ return b.d-a.d; });
    if(!list.length){ box.innerHTML="<p class='bm-empty'>"+(bms.length?"Aucun résultat.":"Aucun marque-page pour l'instant.")+"</p>"; return; }
    var h="", lastCh=null;
    list.forEach(function(b){
      if(panelState.sort==="book" && b.ch!==lastCh){ h+="<div class='bm-grp'>"+esc(b.ch)+"</div>"; lastCh=b.ch; }
      h+="<div class='bm-card' style='--bmc:"+colHex(b.c)+"'><a class='bm-main' href='"+bmHref(b)+"' data-go='"+esc(b.k)+"'><span class='bm-t'>"+esc(b.t)+"</span>"+
        "<span class='bm-meta'>"+(panelState.sort==="book"?"":esc(b.ch)+" · ")+(b.p>=0?"passage précis":"début de la question")+" · "+fmtDate(b.d)+"</span>"+
        (b.ex?"<span class='bm-x'>« "+esc(b.ex)+" »</span>":"")+(b.note?"<span class='bm-n'>📝 "+esc(b.note)+"</span>":"")+"</a>"+
        "<div class='bm-acts'><button title='Modifier la note / couleur' data-ed='"+esc(b.k)+"'>✎</button><button title='Supprimer' data-del='"+esc(b.k)+"'>✕</button></div></div>";
    });
    box.innerHTML=h; bindGo(box);
    $$("[data-del]", box).forEach(function(x){ x.onclick=function(){ removeBm(x.getAttribute("data-del")); refreshPanel(); }; });
    $$("[data-ed]", box).forEach(function(x){ x.onclick=function(){ var b=findBm(x.getAttribute("data-ed")); if(!b) return;
      editDialog("Modifier le marque-page", b, false, function(){ saveBms(); openPanel(); toast("Marque-page modifié"); }); }; });
  }
  function clearBms(){
    if(!bms.length){ toast("Aucun marque-page à effacer"); return; }
    modal("Effacer les marque-pages", "<p>Supprimer les <strong>"+bms.length+"</strong> marque-pages ?<br><small>Vous pourrez annuler juste après, ou les restaurer depuis un fichier exporté.</small></p>",
      [{label:"Annuler", fn:openPanel},{label:"Tout effacer", cls:"danger", fn:function(){ lastRemoved=bms.slice(); bms=[]; saveBms(); toast("Marque-pages effacés", "Annuler", undoRemove); }}]);
  }
  function exportBms(){
    var data=JSON.stringify({livre:"al-ajwiba-al-mufida", date:new Date().toISOString(), marquePages:bms}, null, 1);
    var a=document.createElement("a"); a.href=URL.createObjectURL(new Blob([data],{type:"application/json"}));
    a.download="marque-pages-ajwiba-mufida.json"; document.body.appendChild(a); a.click(); a.remove(); toast("Fichier exporté");
  }
  function importBms(e){
    var f=e.target.files[0]; if(!f) return; var r=new FileReader();
    r.onload=function(){ try{ var d=JSON.parse(r.result), arr=Array.isArray(d)?d:d.marquePages; if(!Array.isArray(arr)) throw 0;
      var n=0; arr.forEach(function(b){ if(b && b.k && b.f && !findBm(b.k)){ bms.push(b); n++; } }); saveBms(); refreshPanel(); toast(n+" marque-page(s) importé(s)"); }
      catch(x){ toast("Fichier invalide"); } };
    r.readAsText(f);
  }
  /* Aller à un marque-page */
  function goTo(b){
    var sec=document.getElementById(b.id); if(!sec) return;
    var el = b.p>=0 ? ($("[data-pi='"+b.p+"']", sec) || sec) : sec;
    el.scrollIntoView({block: b.p>=0 ? "center" : "start"});
    el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
  }
  function handleHash(){
    var m=/^#bm=(.+)$/.exec(location.hash); if(!m) return;
    var b=findBm(decodeURIComponent(m[1]));
    if(b) setTimeout(function(){ goTo(b); }, 60);
    else { var id=decodeURIComponent(m[1]).split("~")[0], s=document.getElementById(id); if(s) s.scrollIntoView(); }
  }

  /* ---------- Réinitialisation générale ---------- */
  function resetAll(){
    modal("Réinitialisation",
      "<p>Choisissez ce que vous voulez effacer :</p><div class='rs'>"+
      "<label><input type='checkbox' id='rsP' checked> Progression de lecture (chapitres lus)</label>"+
      "<label><input type='checkbox' id='rsL' checked> Dernière position (« Reprendre la lecture »)</label>"+
      "<label><input type='checkbox' id='rsB'> Marque-pages ("+bms.length+")</label>"+
      "<label><input type='checkbox' id='rsS'> Préférences d'affichage (thème, taille du texte)</label></div>",
      [{label:"Annuler"},{label:"Réinitialiser", cls:"danger", fn:function(){
        var p=$("#rsP").checked, l=$("#rsL").checked, bb=$("#rsB").checked, st=$("#rsS").checked;
        if(p){ read={}; set("read", read); refreshProgress(); }
        if(l) del("last");
        if(bb){ lastRemoved=bms.slice(); bms=[]; saveBms(); }
        if(st){ del("theme"); del("fs"); fs=1.08; document.documentElement.style.setProperty("--fs", fs+"rem"); }
        toast("Réinitialisation effectuée", bb && lastRemoved && lastRemoved.length ? "Rétablir les marque-pages" : null, undoRemove);
      }}]);
  }

  /* ---------- Sommaire latéral ---------- */
  function renderSidebar(){
    var sb=$("#sidebar"); if(!sb) return;
    var h = "<div class='progress-box'><div style='display:flex;justify-content:space-between'><span>Progression</span><span class='pct'>0 %</span></div><div class='pbar'><span></span></div><button class='btn danger' id='resetBtn' style='width:100%;justify-content:center'>↺ Réinitialiser…</button></div>";
    h += "<button class='btn pwa-install pwa-side' id='installSide' hidden>⤓ Installer l'application</button><div class='pwa-done pwa-side' id='installedSide' hidden>✓ Application installée</div>";
    h += "<h3>Sommaire</h3><ul class='toc'>";
    S.forEach(function(c, i){
      var cur = c.file===CUR;
      h += "<li><a class='ch"+(cur?" current":"")+"' data-i='"+i+"' href='"+BASE+c.file+"'><span class='chk'></span><span>"+esc(c.title)+"</span></a>";
      if(cur){ h += "<ul class='secs'>"+c.secs.map(function(s){ return "<li><a href='#"+s.id+"' data-sec='"+s.id+"'>"+esc(s.t)+"</a></li>"; }).join("")+"</ul>"; }
      h += "</li>";
    });
    h += "</ul><h3>Marque-pages <span class='bm-h-n'>"+(bms.length||"")+"</span></h3><ul class='bm-list' id='bmList'></ul>";
    sb.innerHTML = h;
    $("#resetBtn").onclick = resetAll;
    $$(".secs a", sb).forEach(function(a){ a.addEventListener("click", function(){ if(innerWidth<900) sb.classList.remove("open"); }); });
    renderBms(); refreshProgress();
    var cur=$(".ch.current", sb); if(cur) cur.scrollIntoView({block:"center"});
  }

  /* ---------- Notes ---------- */
  function initNotes(){
    $$("sup.nref a").forEach(function(a){
      a.addEventListener("click", function(e){
        e.preventDefault();
        var li=document.getElementById(a.getAttribute("href").slice(1));
        modal("Note "+a.textContent, li ? li.innerHTML : "");
      });
    });
  }

  /* ---------- Suivi de lecture ---------- */
  function initTracking(){
    var secs=$$("section.sec"); if(!secs.length) return;
    var bar=$("#readbar");
    function onScroll(){
      var y=scrollY, vh=innerHeight, docH=document.documentElement.scrollHeight;
      if(bar) bar.style.width = Math.min(100, (y/(docH-vh||1))*100)+"%";
      var active=null;
      secs.forEach(function(s){
        var r=s.getBoundingClientRect();
        if(r.top < vh*0.35) active=s;
        if(r.bottom < vh*0.6) markRead(s.id);
      });
      if(y+vh >= docH-30) secs.forEach(function(s){ markRead(s.id); });
      if(active){
        $$(".secs a").forEach(function(a){ a.classList.toggle("active", a.getAttribute("data-sec")===active.id); });
        set("last", {f:CUR, id:active.id, t:active.getAttribute("data-title")});
      }
    }
    var tk=false; addEventListener("scroll", function(){ if(!tk){ tk=true; requestAnimationFrame(function(){ onScroll(); tk=false; }); } });
    onScroll();
  }

  function renderHomeBms(){
    var box=$("#homeBms"); if(!box) return;
    if(!bms.length){ box.style.display="none"; return; }
    box.style.display="block";
    var list=bms.slice().sort(function(a,b){ return b.d-a.d; }).slice(0,4);
    box.innerHTML="<h3>🔖 Derniers marque-pages</h3>"+list.map(function(b){ return "<a class='bm-card' style='--bmc:"+colHex(b.c)+"' href='"+bmHref(b)+"'><span class='bm-main'><span class='bm-t'>"+esc(b.t)+"</span><span class='bm-meta'>"+esc(b.ch)+" · "+fmtDate(b.d)+"</span>"+(b.note?"<span class='bm-n'>📝 "+esc(b.note)+"</span>":"")+"</span></a>"; }).join("")+
      "<button class='btn' id='homeAll'>📑 Voir tous les marque-pages ("+bms.length+")</button>";
    $("#homeAll").onclick=openPanel;
  }


  /* ---------- Web app : hors connexion + installation ---------- */
  var PWA = (function(){
    var deferred = null;
    var ua = navigator.userAgent || "";
    var isIOS = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    var chromium = "onbeforeinstallprompt" in window;
    function standalone(){ return (window.matchMedia && (matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: fullscreen)").matches || matchMedia("(display-mode: minimal-ui)").matches)) || navigator.standalone === true; }
    function show(installed){
      var inst = standalone();
      $$(".pwa-install").forEach(function(b){ b.hidden = inst || installed || !(deferred || isIOS || !chromium || PWA.dismissed); });
      $$(".pwa-done").forEach(function(d){ d.hidden = !(installed && !inst); });
    }
    function help(){
      if (isIOS){
        modal("Installer l'application",
          "<p>Sur iPhone et iPad, l'installation se fait depuis Safari :</p><ol class='pwa-steps'>"+
          "<li>Touchez l'icône <strong>Partager</strong> <span class='pwa-ico' aria-hidden='true'><svg viewBox='0 0 24 24' width='22' height='22'><path d='M12 3v12M7.5 7.5 12 3l4.5 4.5' fill='none' stroke='currentColor' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/><path d='M8 11H6.5A1.5 1.5 0 0 0 5 12.5v7A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-7a1.5 1.5 0 0 0-1.5-1.5H16' fill='none' stroke='currentColor' stroke-width='1.8' stroke-linecap='round'/></svg></span> (un carré avec une flèche vers le haut), en bas ou en haut de l'écran.</li>"+
          "<li>Choisissez <strong>« Sur l'écran d'accueil »</strong> <span class='pwa-ico' aria-hidden='true'><svg viewBox='0 0 24 24' width='22' height='22'><rect x='4' y='4' width='16' height='16' rx='4' fill='none' stroke='currentColor' stroke-width='1.8'/><path d='M12 8.5v7M8.5 12h7' stroke='currentColor' stroke-width='1.8' stroke-linecap='round'/></svg></span> (faites défiler la liste si besoin).</li>"+
          "<li>Touchez <strong>« Ajouter »</strong> en haut à droite.</li></ol>"+
          "<p class='pwa-note'>L'icône du livre apparaîtra sur votre écran d'accueil ; le livre s'ouvrira comme une application, même sans connexion.</p>");
      } else {
        modal("Installer l'application",
          "<p>Votre navigateur ne propose pas l'installation automatique. Vous pouvez l'ajouter depuis son menu :</p><ol class='pwa-steps'>"+
          "<li>Ouvrez le <strong>menu du navigateur</strong> (<strong>⋮</strong> ou <strong>☰</strong>, en haut ou en bas de l'écran).</li>"+
          "<li>Choisissez <strong>« Installer »</strong>, <strong>« Ajouter à l'écran d'accueil »</strong> ou <strong>« Installer la page comme application »</strong> (selon le navigateur).</li>"+
          "<li>Confirmez.</li></ol>"+
          "<p class='pwa-note'>Sur ordinateur, Chrome et Edge affichent aussi une petite icône d'installation dans la barre d'adresse.</p>");
      }
    }
    function click(){
      if (deferred){
        var d = deferred; deferred = null;
        d.prompt();
        d.userChoice.then(function(c){
          if (c && c.outcome === "accepted"){ show(true); toast("✓ Application installée"); }
          else { PWA.dismissed = true; show(false); }
        }).catch(function(){ show(false); });
      } else help();
    }
    window.addEventListener("beforeinstallprompt", function(e){ e.preventDefault(); deferred = e; show(false); });
    window.addEventListener("appinstalled", function(){ deferred = null; show(true); });
    if (window.matchMedia){ try{ matchMedia("(display-mode: standalone)").addEventListener("change", function(){ show(false); }); }catch(e){} }

    /* État du téléchargement hors connexion (page d'accueil) */
    function setState(d){
      var el = $("#offlineState"); if (!el || !d || !d.total) return;
      el.hidden = false;
      if (d.done >= d.total){ el.className = "offline-state ok"; el.textContent = "✓ Site entier disponible hors connexion"; }
      else { el.className = "offline-state"; el.textContent = "Téléchargement pour la lecture hors connexion… " + Math.floor(d.done * 100 / d.total) + " %"; }
      PWA.state = d;
    }
    function register(){
      if (!/^https?:$/.test(location.protocol) || !("serviceWorker" in navigator)) return;
      navigator.serviceWorker.addEventListener("message", function(e){ if (e.data && e.data.type === "offline-progress") setState(e.data); });
      function poll(reg){
        var tries = 0;
        (function loop(){
          var w = reg && (reg.active || reg.waiting || reg.installing);
          if (w) w.postMessage("status");
          if (!(PWA.state && PWA.state.done >= PWA.state.total) && tries++ < 240) setTimeout(loop, 1000);
        })();
      }
      navigator.serviceWorker.register(BASE + "sw.js", {scope: BASE || "./"}).then(poll).catch(function(){
        // hors connexion, la mise à jour échoue : on interroge le service worker déjà installé
        navigator.serviceWorker.getRegistration(BASE || "./").then(function(reg){ if (reg) poll(reg); });
      });
    }
    return { init: function(){
        $$(".pwa-install").forEach(function(b){ b.onclick = click; });
        show(false);
        if (standalone()) document.documentElement.classList.add("is-app");
        register();
      }, dismissed:false, state:null, standalone:standalone };
  })();
  window.__PWA = PWA;

  /* ---------- Initialisation ---------- */
  document.addEventListener("DOMContentLoaded", function(){
    applyTheme(theme);
    renderSidebar();
    var tb=$("#themeBtn"); if(tb) tb.onclick=function(){ theme = theme==="dark"?"light":"dark"; set("theme", theme); applyTheme(theme); };
    var st=$("#sideBtn"); if(st) st.onclick=function(){ $("#sidebar").classList.toggle("open"); };
    var fp=$("#fsPlus"), fm=$("#fsMinus");
    function setFs(v){ fs=Math.max(.9, Math.min(1.5, Math.round(v*100)/100)); set("fs", fs); document.documentElement.style.setProperty("--fs", fs+"rem"); }
    if(fp) fp.onclick=function(){ setFs(fs+.06); }; if(fm) fm.onclick=function(){ setFs(fs-.06); };
    $$(".bm-btn").forEach(function(b){ b.onclick=function(){ toggleBm(b.getAttribute("data-id"), b.getAttribute("data-t"), b.getAttribute("data-ch"), CUR); }; });
    indexBlocks(); syncBmBtns(); markBlocks(); updateBadge();
    var bp=$("#bmPanelBtn"); if(bp) bp.onclick=openPanel;
    var ba=$("#bmAddBtn"); if(ba){ if(!$$("section.sec").length) ba.style.display="none"; ba.onclick=addHere; }
    addEventListener("hashchange", handleHash); handleHash();
    renderHomeBms();
    var md=$("#markDone"); if(md) md.onclick=function(){ $$("section.sec").forEach(function(s){ markRead(s.id); }); toast("Chapitre marqué comme lu"); };
    initNotes(); initTracking();
    PWA.init();
    var last=get("last", null), rb=$("#resume");
    if(rb && last && last.f){ rb.style.display="block"; var a=$("a", rb); a.href=BASE+last.f+"#"+last.id; $(".where", rb).textContent=last.t||""; }
  });
})();
