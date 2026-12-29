// 站点与 Node 测试共用这份价目表。面料、杆轨按米，绑带按对；金额单位为元。
const Suxu = (() => {
  // 演示织法和色卡，首项为默认值。同一面料内可自由搭配，不改变单价。
  const fabrics = [
    {
      id:'precision', name:'高精密素色遮光帘', label:'高精密素色', price:98, shade:'90% 遮光', feel:'高温定型', touch:'细腻垂感', scene:'现代极简', room:'客厅',
      detail:'细密的织纹让帘面更平整。拉上后能减弱室外强光，适合搭配浅木色家具。',
      weaves:[{id:'dense-plain', name:'高密平纹'}, {id:'dense-twill', name:'高密斜纹'}],
      colors:[
        {id:'taupe', name:'暖灰', hex:'#b5a596'},
        {id:'mist', name:'雾蓝', hex:'#8296a5'},
        {id:'pine', name:'松绿', hex:'#53685e'}
      ]
    },
    {
      id:'linen', name:'亚麻肌理透光纱帘', label:'亚麻肌理', price:68, shade:'半遮光', feel:'亚麻织纹', touch:'自然柔光', scene:'法式自然', room:'餐厅',
      detail:'保留亚麻的粗细纱结，让阳光柔和地进入房间。适合白天采光，也可作为双层帘的内纱。',
      weaves:[{id:'slub', name:'竹节平纹'}, {id:'leno', name:'纱罗织造'}],
      colors:[
        {id:'ivory', name:'象牙白', hex:'#f4eee1'},
        {id:'flax', name:'原麻', hex:'#d9c8ad'},
        {id:'pearl', name:'珍珠灰', hex:'#cdcfce'}
      ]
    },
    {
      id:'velvet', name:'加厚奶油雪尼尔', label:'奶油雪尼尔', price:138, shade:'全遮光', feel:'加厚织造', touch:'绒感亲肤', scene:'侘寂奶油', room:'主卧',
      detail:'细软的绒面有柔和的光泽，厚实的布身落地后褶形饱满。适合偏爱深遮光和安静氛围的卧室。',
      weaves:[{id:'chenille', name:'素绒织造'}, {id:'jacquard', name:'绒面提花'}],
      colors:[
        {id:'cream', name:'奶油白', hex:'#e9d7b9'},
        {id:'camel', name:'浅驼', hex:'#c1a07c'},
        {id:'rose', name:'豆沙粉', hex:'#bd9090'}
      ]
    }
  ];
  const linen = fabrics.find(f => f.id === 'linen');
  const hardware = [
    {id:'silent', name:'静音滑轨', title:'超薄静音铝合金滑轨', price:45, unit:'米', detail:'适合有窗帘盒的空间。轨道隐藏在盒内，帘布从顶面自然垂落。'},
    {id:'roman', name:'实木罗马杆', title:'胡桃木罗马挂杆', price:65, unit:'米', detail:'明装木杆搭配金属挂环，适合无窗帘盒的窗墙。预留两侧杆头及支架位置。'},
    {id:'tie', name:'磁吸绑带', title:'磁吸绑带与金属挂环', price:28, unit:'对', detail:'编织绳配磁吸扣，不用在墙上打孔。每扇窗选配一对，方便左右收帘。'}
  ];
  const tracks = [...hardware.slice(0,2), {id:'none', name:'无需杆轨', price:0}];
  const rooms = ['客厅','主卧','次卧','餐厅','书房','儿童房','阳台','其他'];
  const folds = [1.8,2];
  const craft = 15;
  const defaults = f => ({fabric:f.id, weave:f.weaves[0].id, color:f.colors[0].id});
  const sheerDefaults = {sheerWeave:linen.weaves[0].id, sheerColor:linen.colors[0].id};
  const initial = {...defaults(fabrics[0]), ...sheerDefaults, width:320, fold:2, track:'silent', sheer:false, tie:false, room:'客厅'};
  const min = 80, max = 1200;
  const meters = cm => String(cm / 100);
  function withFabric(x,id) {
    const f = fabrics.find(f => f.id === id);
    if (!f) throw new RangeError('未知面料');
    if (id === x.fabric) return {...x};
    return {...x, ...defaults(f), sheer:f !== linen && x.sheer};
  }

  function variant(f,weaveId,colorId) {
    const weave = f?.weaves.find(w => w.id === weaveId);
    const color = f?.colors.find(c => c.id === colorId);
    return weave && color ? {weave,color} : null;
  }

  function selection(x) {
    if (!x || !Number.isInteger(x.width) || x.width < min || x.width > max || !folds.includes(x.fold)
      || typeof x.sheer !== 'boolean' || typeof x.tie !== 'boolean' || !rooms.includes(x.room)) return null;
    const fabric = fabrics.find(f => f.id === x.fabric);
    const track = tracks.find(t => t.id === x.track);
    const main = variant(fabric,x.weave,x.color);
    const inner = variant(linen,x.sheerWeave,x.sheerColor);
    if (!main || !inner || !track || (fabric === linen && x.sheer)) return null;
    return {fabric,track,main,inner};
  }
  const valid = x => !!selection(x);

  function restoreItem(x) {
    const f = fabrics.find(f => f.id === x?.fabric);
    if (!f) return null;
    // 旧版清单没有这四个字段。只补齐旧版，不将错误的新版色号静默改成默认色。
    if (!['weave','color','sheerWeave','sheerColor'].some(k => k in x)) {
      x = {...x, ...defaults(f), ...sheerDefaults};
    }
    return valid(x) ? x : null;
  }

  function quote(x) {
    const selected = selection(x);
    if (!selected) throw new RangeError('请检查窗宽、房间与搭配选项');
    const {fabric,track,main,inner} = selected;
    const tie = hardware.find(t => t.id === 'tie');
    // 使用整厘米，再将每个费用项四舍五入至元。总价始终等于明细之和。
    const length = Math.round(x.width * Math.round(x.fold * 10) / 10);
    const layers = x.sheer ? 2 : 1;
    const lines = [];
    function byMeter(name, cm, rate) {
      lines.push({name, formula:meters(cm) + ' m × ¥' + rate, amount:Math.round(cm * rate / 100)});
    }
    byMeter(fabric.label, length, fabric.price);
    if (x.sheer) byMeter('加配亚麻纱', length, linen.price);
    if (track.id !== 'none') byMeter(track.name + (x.sheer ? '（双层）' : ''), x.width * layers, track.price);
    byMeter('加工与辅料', length * layers, craft);
    if (x.tie) lines.push({name:tie.name, formula:'1 对 × ¥' + tie.price, amount:tie.price});
    const mainSpec = main.weave.name + ' · ' + main.color.name;
    const fitting = [meters(x.width) + ' 米', x.fold.toFixed(1) + ' 倍褶', track.name, x.tie && tie.name].filter(Boolean).join(' · ');
    const specs = [mainSpec];
    if (x.sheer) specs.push('加配亚麻纱 · ' + inner.weave.name + ' · ' + inner.color.name);
    specs.push(fitting);
    return {fabric, track, length, layers, lines, mainSpec, fitting, specs, total:lines.reduce((sum,line) => sum + line.amount,0)};
  }

  function summary(x) {
    return quote(x).specs.join('\n');
  }

  function inquiry(list, visit = '') {
    const lines = ['素序窗帘 · 询价单', '您好，想请您核对以下搭配和报价。'];
    let sum = 0;
    list.forEach((x, i) => {
      const q = quote(x);
      sum += q.total;
      lines.push('', (i+1) + '. ' + x.room + '｜' + q.fabric.name, ...q.specs);
      for (const row of q.lines) lines.push(row.name + ' ' + row.formula + ' = ¥' + row.amount);
      lines.push('小计 ¥' + q.total);
    });
    lines.push('', '共 ' + list.length + ' 扇窗，参考合计 ¥' + sum);
    if (visit) lines.push('希望上门量尺的时间：' + visit);
    lines.push('请确认成品高度、安装和配送费用。以上为试算，以复尺后报价为准。');
    return lines.join('\n');
  }

  return {fabrics,linen,hardware,tracks,rooms,folds,craft,initial,min,max,withFabric,restoreItem,valid,meters,quote,summary,inquiry};
})();
if (typeof module !== 'undefined') module.exports = Suxu;
