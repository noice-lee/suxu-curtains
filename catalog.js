// 站点与 Node 测试共用这份价目表。面料、杆轨按米，绑带按对；金额单位为元。
const Suxu = (() => {
  const fabrics = [
    {id:'precision', name:'高精密素色遮光帘', label:'高精密素色', price:98, shade:'90% 遮光', feel:'高温定型', touch:'细腻垂感', scene:'现代极简', room:'客厅', detail:'细密的织纹让帘面更平整。暖灰色适合搭配浅木色家具，拉上后能减弱室外强光。'},
    {id:'linen', name:'亚麻肌理透光纱帘', label:'亚麻肌理', price:68, shade:'半遮光', feel:'亚麻织纹', touch:'自然柔光', scene:'法式自然', room:'餐厅', detail:'保留亚麻的粗细纱结，让阳光柔和地进入房间。适合白天采光，也可作为双层帘的内纱。'},
    {id:'velvet', name:'加厚奶油雪尼尔', label:'奶油雪尼尔', price:138, shade:'全遮光', feel:'加厚织造', touch:'绒感亲肤', scene:'侘寂奶油', room:'主卧', detail:'细软的绒面有柔和的光泽，厚实的布身落地后褶形饱满。适合偏爱深遮光和安静氛围的卧室。'}
  ];
  const hardware = [
    {id:'silent', name:'静音滑轨', title:'超薄静音铝合金滑轨', price:45, unit:'米', detail:'适合有窗帘盒的空间。轨道隐藏在盒内，帘布从顶面自然垂落。'},
    {id:'roman', name:'实木罗马杆', title:'胡桃木罗马挂杆', price:65, unit:'米', detail:'明装木杆搭配金属挂环，适合无窗帘盒的窗墙。预留两侧杆头及支架位置。'},
    {id:'tie', name:'磁吸绑带', title:'磁吸绑带与金属挂环', price:28, unit:'对', detail:'编织绳配磁吸扣，不用在墙上打孔。每扇窗选配一对，方便左右收帘。'}
  ];
  const tracks = hardware.slice(0,2);
  const rooms = ['客厅','主卧','次卧','餐厅','书房','儿童房','阳台','其他'];
  const folds = [1.8,2];
  const craft = 15;
  const initial = {fabric:'precision',width:320,fold:2,track:'silent',sheer:false,tie:false,room:'客厅'};
  const min = 80, max = 1200;
  const meters = cm => String(cm / 100);
  const valid = x => !!x && fabrics.some(f => f.id === x.fabric) && tracks.some(t => t.id === x.track)
    && Number.isInteger(x.width) && x.width >= min && x.width <= max && folds.includes(x.fold)
    && typeof x.sheer === 'boolean' && typeof x.tie === 'boolean' && rooms.includes(x.room)
    && !(x.fabric === 'linen' && x.sheer);

  function quote(x) {
    if (!valid(x)) throw new RangeError('请检查窗宽、房间与搭配选项');
    const fabric = fabrics.find(f => f.id === x.fabric);
    const track = tracks.find(t => t.id === x.track);
    const linen = fabrics.find(f => f.id === 'linen');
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
    byMeter(track.name + (x.sheer ? '（双层）' : ''), x.width * layers, track.price);
    byMeter('加工与辅料', length * layers, craft);
    if (x.tie) lines.push({name:tie.name, formula:'1 对 × ¥' + tie.price, amount:tie.price});
    return {fabric, track, length, layers, lines, total:lines.reduce((sum,line) => sum + line.amount,0)};
  }

  function summary(x) {
    return [meters(x.width) + ' 米', x.fold.toFixed(1) + ' 倍褶', quote(x).track.name,
      x.sheer && '加纱', x.tie && '绑带'].filter(Boolean).join(' · ');
  }

  function inquiry(list, visit = '') {
    const lines = ['素序窗帘 · 询价单', '您好，想请您核对以下搭配和报价。'];
    let sum = 0;
    list.forEach((x, i) => {
      const q = quote(x);
      sum += q.total;
      lines.push('', (i+1) + '. ' + x.room + '｜' + q.fabric.name, summary(x));
      for (const row of q.lines) lines.push(row.name + ' ' + row.formula + ' = ¥' + row.amount);
      lines.push('小计 ¥' + q.total);
    });
    lines.push('', '共 ' + list.length + ' 扇窗，参考合计 ¥' + sum);
    if (visit) lines.push('希望上门量尺的时间：' + visit);
    lines.push('请确认成品高度、安装和配送费用。以上为试算，以复尺后报价为准。');
    return lines.join('\n');
  }

  return {fabrics,hardware,tracks,rooms,folds,craft,initial,min,max,valid,meters,quote,summary,inquiry};
})();
if (typeof module !== 'undefined') module.exports = Suxu;
