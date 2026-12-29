'use strict';
const {fabrics, linen, tracks, hardware, rooms, folds, initial, min, max, meters, withFabric, restoreItem, quote, inquiry} = Suxu;
const $ = selector => document.querySelector(selector);
const icon = id => '<svg aria-hidden="true"><use href="#' + id + '"/></svg>';
const money = n => '¥' + n.toLocaleString('en-US');
const sum = items => items.reduce((n, x) => n + quote(x).total, 0);
const dialog = $('#panel');
const storageKey = 'suxu.basket.v1';
let current = {...initial};
let basket = [], editing = -1, pendingRoom, undo, canStore = true;
let visit = '', exportItems = [];
try {
  const items = JSON.parse(localStorage.getItem(storageKey) || '[]');
  if (Array.isArray(items)) basket = items.map(restoreItem).filter(Boolean);
} catch { canStore = false; }
function persist() {
  $('#count').textContent = basket.length;
  try {
    localStorage.setItem(storageKey, JSON.stringify(basket));
    canStore = true;
  } catch { canStore = false; }
}
$('#count').textContent = basket.length;

function button(action, text, style='btn') {
  return `<button class="${style}" data-act="${action}">${text}</button>`;
}
function panel(title, content, type='') {
  dialog.className = type;
  $('#panel-name').textContent = title;
  $('#panel-body').innerHTML = content;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  $('#panel-name').focus({preventScroll:true});
}
function message(text) {
  const toast = $('#toast');
  (dialog.open ? dialog : document.body).append(toast);
  toast.textContent = text;
  toast.hidden = false;
  clearTimeout(message.timer);
  message.timer = setTimeout(()=> {toast.hidden=true;},2300);
}
function setMenu(open) {
  $('#nav').classList.toggle('open',open);
  $('#menu').setAttribute('aria-expanded',String(open));
}
document.addEventListener('keydown',e=>{
  if (e.key === 'Escape' && $('#nav').classList.contains('open')) {
    setMenu(false);
    $('#menu').focus();
  }
});
dialog.addEventListener('click', e=>{
  if(e.target !== dialog) return;
  const r=dialog.getBoundingClientRect();
  if(e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
});
function highlightNav() {
  const links=[...document.querySelectorAll('nav a')];
  const end = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
  let active = links[0];
  for(const link of links) {
    if(end || $(link.hash).getBoundingClientRect().top <= $('header').offsetHeight+72) active = link;
  }
  for(const link of links) {
    if (link === active) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  }
}
window.addEventListener('scroll',highlightNav,{passive:true});
window.addEventListener('resize',highlightNav);
window.addEventListener('load',highlightNav);

$('#swatches').innerHTML = fabrics.map(f=>`
  <button class="fabric" data-act="fabric" data-id="${f.id}" aria-label="${f.name}，每米 ${f.price} 元">
    <span class="sample"><img src="assets/${f.id}-detail.webp" alt=""><i>${icon('check')}</i></span>
    <span>${f.label}<small>¥${f.price}/米</small></span>
  </button>`).join('');
$('#fold-options').innerHTML = folds.map((fold,i)=>`
  <button data-act="fold" data-id="${fold}">${fold.toFixed(1)} 倍<span>${i?'饱满':'自然'}</span></button>`).join('');
$('#tracks').innerHTML = tracks.map(t=>`
  <button data-act="track" data-id="${t.id}">
    ${t.id==='none' ? '' : `<img src="assets/${t.id}.webp" alt="">`}
    <span><b>${t.name}</b><small>${t.id==='none'?'不计费':'¥'+t.price+'/米'}</small></span>
  </button>`).join('');
$('#hardware-grid').innerHTML = hardware.map(t=>`
  <button class="accessory" data-act="hardware" data-id="${t.id}">
    <img src="assets/${t.id}.webp" alt="" loading="lazy" width="506">
    <span class="between"><b>${t.title}</b><span>¥${t.price}/${t.unit}</span></span>
    <small>${t.detail}</small>
  </button>`).join('');
$('#tie-price').textContent = '¥'+hardware.find(t=>t.id==='tie').price+'/对';

function fabricOptions(f,inner=false) {
  function row(label,action,options) {
    return `<div class="variant-row" role="group" aria-label="${label}">
      <h3>${label}</h3>
      <div class="variant-buttons">${options.map(o=>`
        <button data-act="${action}" data-id="${o.id}">
          ${o.hex?`<span class="color-chip" style="background-color:${o.hex}"></span>`:''}${o.name}
        </button>`).join('')}</div>
    </div>`;
  }
  return row(inner?'内纱工艺':'织造工艺',inner?'sheerWeave':'weave',f.weaves)
    + row(inner?'内纱颜色':'面料颜色',inner?'sheerColor':'color',f.colors);
}
$('#sheer-options').innerHTML = fabricOptions(linen,true);

function refreshPrice() {
  const ok = !$('#width-error').textContent;
  $('#add').disabled = !ok;
  $('.detail-link').disabled = !ok;
  $('#total').innerHTML = ok ? '<small>¥</small>'+quote(current).total.toLocaleString('en-US') : '—';
  $('#slider').value = current.width;
  $('#slider').setAttribute('aria-valuetext',meters(current.width)+' 米');
  $('#slider').style.setProperty('--pct', ((current.width-min)/(max-min)*100)+'%');
  $('[data-act="minus"]').disabled = ok && current.width===min;
  $('[data-act="plus"]').disabled = ok && current.width===max;
}
function setWidth(cm, typing=false) {
  const error = !Number.isInteger(cm) || cm<min || cm>max;
  $('#width-error').textContent = error?'请输入 0.8–12 米，最多两位小数':'';
  $('#width').setAttribute('aria-invalid',String(error));
  if (!error) {
    current.width=cm;
    if(!typing) $('#width').value=meters(cm);
  }
  refreshPrice();
}
$('#width').oninput = e=>{
  const v=e.target.value.trim().replace(/[。．,，]/g,'.');
  setWidth(/^(?:\d+\.?\d{0,2}|\.\d{1,2})$/.test(v)? Math.round(Number(v)*100) : NaN,true);
};
$('#width').onblur = ()=>{ if(!$('#width-error').textContent) $('#width').value=meters(current.width); };
$('#width').onkeydown = e=>{ if(e.key==='Enter') e.target.blur(); };
$('#slider').oninput=e=>setWidth(Number(e.target.value));
$('#sheer').onchange=e=>{current.sheer=e.target.checked;update();};
$('#tie').onchange=e=>{current.tie=e.target.checked;refreshPrice();};

function update() {
  const {fabric:f}=quote(current);
  const index=fabrics.indexOf(f);
  if ($('#scene').dataset.id !== f.id) {
    $('#scene').dataset.id=f.id;
    $('picture source').srcset='assets/'+f.id+'-sm.webp';
    $('#scene').src='assets/'+f.id+'.webp';
    $('#scene').alt=f.name+' · '+f.room+'搭配效果示意';
    $('#scene-name').textContent = f.room+' · '+f.scene;
    $('#scene-index').innerHTML='0'+(index+1)+'<i><b style="width:'+ ((index+1)/fabrics.length*100)+'%"></b></i>0'+fabrics.length;
    $('#spot').style.left=['24%','69%','20%'][index];
    $('#name').textContent=f.name;
    $('#price').innerHTML='<i>¥</i>'+f.price+'<small>/ 米</small>';
    $('#features').innerHTML=[f.shade,f.feel,f.touch].map((v,i)=>'<span>'+icon(['sun','waves','leaf'][i])+v+'</span>').join('');
    $('#fabric-options').innerHTML=fabricOptions(f);
  }
  for (const el of document.querySelectorAll('.config [data-id]')) {
    el.setAttribute('aria-pressed',String(String(current[el.dataset.act])===el.dataset.id));
  }
  $('#sheer').disabled=f===linen;
  $('#sheer').checked=current.sheer;
  $('#sheer-options').hidden=!current.sheer;
  $('#tie').checked=current.tie;
  $('#extra-price').textContent=f===linen?'已选纱帘':'¥'+linen.price+'/米';
  $('#editing').hidden=editing<0;
  $('#editing span').textContent='正在修改第 '+(editing+1)+' 扇窗 · '+current.room;
  $('#add').innerHTML=editing<0?icon('plus')+'加入询价单':icon('check')+'保存修改';
  refreshPrice();
}
function chooseFabric(id) {
  current=withFabric(current,id);
  update();
}
function move(delta) {
  const i=fabrics.findIndex(f=>f.id===current.fabric);
  chooseFabric(fabrics[(i+delta+fabrics.length)%fabrics.length].id);
}
let touch;
$('.photo').addEventListener('touchstart', e=>{
  touch=e.touches.length===1&&!e.target.closest('button')?e.touches[0]:null;
},{passive:true});
$('.photo').addEventListener('touchend', e=>{
  if(!touch || e.touches.length) return;
  const dx=e.changedTouches[0].clientX-touch.clientX;
  const dy=e.changedTouches[0].clientY-touch.clientY;
  if(Math.abs(dx)>48 && Math.abs(dx)>Math.abs(dy)*1.5) move(dx<0?1:-1);
  touch=null;
},{passive:true});
update();

function breakdown(x) {
  const q=quote(x);
  const layerNote = x.track==='none'?'不计杆轨费用':'杆轨按两套计费';
  return `<p class="note">${q.specs.join('<br>')}</p>
    <p class="hint">每层用布　${meters(x.width)} m × ${x.fold.toFixed(1)} = ${meters(q.length)} m</p>
    <dl class="costs">${q.lines.map(r=>`<div><dt>${r.name}<small>${r.formula}</small></dt><dd>${money(r.amount)}</dd></div>`).join('')}</dl>
    <div class="between subtotal"><b>本窗小计</b><strong>${money(q.total)}</strong></div>
    ${x.sheer?`<p class="note">加纱按两层同褶用布和加工计费，${layerNote}。</p>`:''}`;
}
const disclaimer='<p class="note">每项费用四舍五入到元。按常规布高估算，未含超高拼接、配送与安装，以实物和复尺报价为准。</p>';
function showBill() {
  panel('费用明细',breakdown(current)+disclaimer+button('add',$('#add').innerHTML,'btn full'));
}
function compare() {
  const single = {...current,sheer:false};
  const shared = quote(single).fitting;
  panel('面料对比',`<p class="note">单层试算，不含加配亚麻纱。<br>${shared}</p>`+
    fabrics.map(f=>{
      const q=quote(withFabric(single,f.id));
      return `<button data-act="pick" data-id="${f.id}" class="compare-row">
      <img src="assets/${f.id}-detail.webp" alt="">
      <span><b>${f.label}　¥${f.price}/米</b><small>${q.mainSpec}</small><small>${f.shade} · ${f.touch}</small></span>
      <strong>${money(q.total)}</strong>${icon('next')}
    </button>`;
    }).join('')+'<p class="note">点选一款切换至该单层方案。其他面料显示默认织法和颜色，选中后可调整。</p>');
}
function showFabric(large) {
  const {fabric:f,mainSpec}=quote(current);
  panel(large?f.room+' · '+f.scene:f.name,`
    <img class="lightbox" src="assets/${f.id}${large?'':'-detail'}.webp" alt="${f.name}">
    <p>当前选择　${mainSpec}</p>
    <p class="note">${large?'':f.detail}图片仅作示意，织纹与颜色以门店实物为准。</p>
    ${button(large?'detail':'zoom',large?'面料细节':'空间效果','link')}`,large?'wide':'');
}
function showHardware(id) {
  const t=hardware.find(h=>h.id===id);
  const text=id==='tie' ? (current.tie?'取消搭配绑带':'搭配一对绑带')
    : (current.track===id?'取消选用':'选用')+t.name;
  panel(t.title,`<img class="product" src="assets/${t.id}.webp" alt=""><p class="hint">¥${t.price} / ${t.unit}</p><p>${t.detail}</p>
  <button class="btn full" data-act="use-hardware" data-id="${id}">${text}</button>`);
}
function guide() {
  panel('窗宽怎么量',`<svg class="measure-art" viewBox="0 0 310 139" aria-label="量取两侧安装端点的水平间距">
    <path d="M20 120h270M66 120V46h178v74M155 46v74M66 80h178" opacity=".38"/>
    <path d="M35 38h240M36 29V12m238 17V12M36 20h93m52 0h93m-230-5-8 5 8 5m222-10 8 5-8 5"/>
    <path d="M38 42l-3 76h47l-6-76M272 42l3 76h-47l6-76" fill="#e3cfb9"/>
    <path d="M49 44l-3 71m17-71 5 71m180-71-5 71m17-71 4 71" opacity=".55"/>
    <text x="155" y="24" text-anchor="middle" stroke="none" fill="currentColor" font-size="13">窗宽</text>
  </svg><h3>已有杆轨</h3><p>量滑轨的有效长度，或罗马杆两侧支架之间的距离，不含装饰杆头。</p>
  <h3>还没装杆轨</h3><p>满墙帘量两侧墙面之间的距离；局部遮窗量计划遮盖的总宽度。左右对开只填一次总宽，不用自己乘褶皱。</p>
  <p class="hint">例如量得 320 厘米，填 3.2 米。高度和异形窗留给门店复尺确认。</p>${button('close','知道了','btn full')}`);
}

function nameRoom() {
  if($('#width-error').textContent) return;
  pendingRoom = editing>=0 ? current.room : quote(current).fabric.room;
  panel(editing>=0?'修改这扇窗':'这扇窗在哪个房间？',`
    <div class="pills">${rooms.map(r=>`<button data-act="room" data-id="${r}" aria-pressed="${r===pendingRoom}">${r}</button>`).join('')}</div>
    <h3>${quote(current).fabric.name}</h3>${breakdown(current)}
    <button class="btn full" data-act="save">${editing>=0?'确认修改':'确认加入询价单'}</button>`);
}
function save() {
  const x={...current,room:pendingRoom};
  if(editing<0) basket.push(x);
  else basket[editing]=x;
  editing=-1;
  undo=null;
  persist();
  update();
  showBasket();
}
function startEdit(i) {
  editing=i;
  current={...basket[i]};
  dialog.close();
  setWidth(current.width);
  update();
  $('#design').scrollIntoView();
}
function showBasket() {
  const content=basket.map((x,i)=>{
    const f=quote(x);
    return `<article class="order">
      <div class="between"><b>${i+1}. ${x.room}</b><strong>${money(f.total)}</strong></div>
      <div class="order-body"><img src="assets/${x.fabric}-detail.webp" alt="">
      <div>${f.fabric.name}<p class="note">${f.specs.join('<br>')}</p></div></div>
      <div class="between"><button class="link" data-act="line" data-id="${i}">费用明细 ${icon('next')}</button>
      <div class="actions"><button data-act="edit" data-id="${i}">修改</button><button data-act="delete" data-id="${i}">移除</button></div></div></article>`;
  }).join('');
  panel('我的询价单', (undo?'<div class="between removed">已移除一扇窗'+button('undo','撤销','link')+'</div>':'')+
    (!basket.length?'<div class="empty">'+icon('list')+'<h3>还没有加入窗帘</h3><p class="note">选好面料和窗宽，把每个房间的搭配汇总到这里。</p></div>'+button('close','去选样','btn full'):`
    ${content}
    <div class="between subtotal"><b>共 ${basket.length} 扇窗 · 参考合计</b><strong>${money(sum(basket))}</strong></div>
    <p class="note">${canStore?'清单仅保存在当前浏览器。':'浏览器存储不可用，关闭页面后清单会丢失。'}生成后请转发给门店确认。</p>
    <div class="actions end">${button('more','再选一窗','btn alt')}${button('export','生成询价单')}</div>
    ${button('visit',icon('ruler')+'附上量尺时间','link center')}`));
}
function visitForm() {
  const data=getItems();
  if(!data) return;
  panel('预约上门量尺',`<p class="note">选择期望时段，生成带有窗帘方案的量尺需求。转发后由门店联系确认，不会自动预约。</p>
    <p class="hint">${basket.length?'询价单内的':'当前搭配 · '}${data.length} 扇窗　${money(sum(data))}</p>
    <h3>希望哪天量尺？</h3><div class="pills three" id="days">${['工作日','周六','周日'].map((d,i)=>`<button data-act="period" aria-pressed="${i===1}">${d}</button>`).join('')}</div>
    <h3>什么时间方便？</h3><div class="pills three" id="periods">${['上午','下午','都可以'].map((d,i)=>`<button data-act="period" aria-pressed="${!i}">${d}</button>`).join('')}</div>
    ${button('visit-export','生成量尺需求','btn full')}`);
}
function getItems() {
  if(editing>=0) {
    panel('还有未保存的修改','<p>请先保存或取消当前修改，再生成整单。</p>'+button('close','返回选样','btn full'));
    return;
  }
  if(!basket.length && $('#width-error').textContent) {
    dialog.close(); $('#width').focus();return;
  }
  return basket.length?basket.slice():[{...current,room:quote(current).fabric.room}];
}
function showExport(time='') {
  const data=getItems();
  if(!data)return;
  visit=time;
  exportItems=data;
  panel(visit?'量尺需求单':'分享询价单',`
    <p class="note">复制文字或保存图片，发给门店确认价格${visit?'和时间':''}。当前为示例，尚未发送。</p>
    <pre class="receipt" tabindex="0"></pre>
    <div class="actions end">${button('copy',icon('copy')+'复制文字','btn alt')}${button('image',icon('download')+'保存长图')}</div>
    <div class="between">${button(basket.length?'basket':'close',basket.length?'返回清单':'返回选样','link')}${button('visit',visit?'修改量尺时间':'加上量尺时间','link')}</div>`);
  $('.receipt').textContent=inquiry(data,time);
}
async function copyText() {
  try {
    await navigator.clipboard.writeText($('.receipt').textContent);
    message('询价内容已复制，可粘贴到微信');
  } catch {
    const range=document.createRange();
    range.selectNodeContents($('.receipt'));
    const selection=window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    message('已选中文字，请手动复制');
  }
}

// 直接从费用明细绘制，长清单按每十扇窗分图，便于手机保存。
function receiptImage(items, page, pages) {
  const start = page * 10;
  const rows = items.slice(start,start+10).map(x=>({x,...quote(x)}));
  const canvas=document.createElement('canvas');
  canvas.width=900;
  const specHeight=36;
  canvas.height=210+rows.reduce((n,r)=>n+148+r.specs.length*specHeight+r.lines.length*48,0)+260;
  const c=canvas.getContext('2d');
  const text=(value,x,y,size,weight=400,color='#322720',align='left')=>{
    c.font=weight+' '+size+'px "Microsoft YaHei","PingFang SC",sans-serif';
    c.textAlign=align; c.fillStyle=color;c.fillText(value,x,y);
  };
  const right=(s,y,size=26)=>text(s,836,y,size,600,'#815031','right');
  const line=y=>{c.fillStyle='#dfd4c5';c.fillRect(64,y,772,2);};
  c.fillStyle='#fcfaf5';c.fillRect(0,0,900,canvas.height);
  c.fillStyle='#413126';c.fillRect(0,0,900,164);
  text('素序窗帘',64,81,48,600,'#fff');
  text('S U X U    C U R T A I N S',66,123,19,400,'#e4d1b8');
  text((visit?'量尺需求单':'询价单')+(pages>1?'    '+(page+1)+' / '+pages:''),836,94,32,500,'#fff','right');
  let y=210;
  rows.forEach((r,i)=>{
    text((start+i+1)+'. '+r.x.room+'　'+r.fabric.name,64,y+25,32,600);
    right(money(r.total),y+25,32);
    for(const spec of r.specs) {
      text(spec,64,y+74,24,400,'#726356');
      y+=specHeight;
    }
    y+=96;
    for(const row of r.lines){
      text(row.name,64,y,26);
      text(row.formula,386,y,24,400,'#726356');
      right(money(row.amount),y);
      y+=48;
    }
    line(y);y+=52;
  });
  text('整单参考合计 · '+items.length+' 扇窗',64,y+22,30,600);
  right(money(sum(items)),y+22,46);
  if(visit)text('期望上门量尺　'+visit+'（待门店确认）',64,y+84,26,500);
  text('未含超高拼接、安装及配送，以复尺后的门店报价为准。',64,y+150,23,400,'#76695d');
  text('云家工作室  /  门店轻应用演示',64,y+202,21,400,'#897d70');
  return canvas.toDataURL('image/png');
}
function saveImage(page=0) {
  const pages=Math.ceil(exportItems.length/10);
  const src=receiptImage(exportItems,page,pages);
  const name='素序窗帘-'+(visit?'量尺需求':'询价单')+(pages>1?'-'+(page+1):'')+'.png';
  panel('保存询价长图',`<p class="note">长按图片保存，或点击下方下载按钮。${pages>1?'请逐页保存全部 '+pages+' 张图。':''}</p>
    <img class="receipt-img" alt="素序窗帘询价长图">
    <div class="actions end">${button('back-export','返回','btn alt')}<a class="btn" id="save-png" download="${name}">下载图片</a></div>
    ${pages>1?`<div class="between"><button class="link" data-act="page" data-id="${page-1}" ${!page?'disabled':''}>上一页</button>${page+1} / ${pages}<button class="link" data-act="page" data-id="${page+1}" ${page===pages-1?'disabled':''}>下一页</button></div>`:''}`);
  $('.receipt-img').src=src;
  $('#save-png').href=src;
}

const actions = {
  menu:()=>setMenu(!$('#nav').classList.contains('open')),
  close:()=>dialog.close(),
  zoom:()=>showFabric(true), detail:()=>showFabric(false),
  prev:()=>move(-1), next:()=>move(1), fabric:chooseFabric,
  pick:id=>{current.sheer=false;chooseFabric(id);dialog.close();},
  compare, hardware:showHardware, guide,
  'use-hardware':id=>{
    if(id==='tie') current.tie=!current.tie;
    else current.track=current.track===id?'none':id;
    update();dialog.close();$('#design').scrollIntoView();
    if(id==='tie') message(current.tie?'已搭配磁吸绑带':'已取消绑带');
    else message(current.track==='none'?'已取消杆轨':'已选用'+quote(current).track.name);
  },
  plus:()=>setWidth(Math.min(current.width+10,max)),
  minus:()=>setWidth(Math.max(current.width-10,min)),
  fold:id=>{current.fold=Number(id);update();},
  weave:id=>{current.weave=id;update();},
  color:id=>{current.color=id;update();},
  sheerWeave:id=>{current.sheerWeave=id;update();},
  sheerColor:id=>{current.sheerColor=id;update();},
  track:id=>{current.track=id;update();},
  'fold-info':()=>panel('褶皱倍数',`<p>褶皱越饱满，用布越多。按这扇窗 ${meters(current.width)} 米的宽度计算，每层需要：</p>`+
    folds.map((f,i)=>`<button class="compare-row" data-act="pick-fold" data-id="${f}">${icon('waves')}<b>${f.toFixed(1)} 倍 · ${i?'饱满':'自然'}</b><strong>${meters(quote({...current,fold:f}).length)} 米</strong>${icon('next')}</button>`).join('')),
  'pick-fold':id=>{actions.fold(id);dialog.close();},
  bill:showBill, add:nameRoom,
  room:(id,btn)=>{pendingRoom=id;actions.period(id,btn);},
  period:(_,btn)=>{for(const el of btn.parentNode.children) el.setAttribute('aria-pressed',String(el===btn));},
  save, basket:showBasket,
  line:id=>panel(basket[id].room+' · 费用明细',breakdown(basket[id])+disclaimer+button('basket','返回询价单','btn full')),
  edit:id=>startEdit(Number(id)),
  'cancel-edit':()=>{current={...basket[editing]};editing=-1;setWidth(current.width);update();showBasket();},
  delete:id=>{
    const i=Number(id);
    undo={i,item:basket.splice(i,1)[0]};
    if(editing===i) editing=-1;
    else if(editing>i) editing--;
    persist();update();showBasket();
  },
  undo:()=>{
    if(!undo)return;
    basket.splice(undo.i,0,undo.item);
    if(editing>=undo.i) editing++;
    undo=null;persist();update();showBasket();
  },
  more:()=>{editing=-1;current={...initial};setWidth(current.width);update();dialog.close();$('#design').scrollIntoView();},
  visit:visitForm, export:()=>showExport(),
  'visit-export':()=>showExport($('#days [aria-pressed="true"]').textContent+' · '+$('#periods [aria-pressed="true"]').textContent),
  'back-export':()=>showExport(visit), copy:copyText,
  image:()=>saveImage(), page:id=>saveImage(Number(id))
};
document.addEventListener('click',e=>{
  const btn=e.target.closest('button[data-act]');
  if(btn?.dataset.act!=='menu')setMenu(false);
  if(btn && !btn.disabled)actions[btn.dataset.act](btn.dataset.id,btn);
});
