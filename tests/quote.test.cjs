const test = require('node:test');
const assert = require('node:assert/strict');
const {initial, quote, valid, inquiry, fabrics, tracks, folds, withFabric, restoreItem, linen, summary} = require('../catalog.js');
const calc = patch => quote({...withFabric(initial,patch.fabric ?? initial.fabric),...patch});

test('默认方案和原试算一致', () => {
  const q = calc({});
  assert.equal(q.length,640);
  assert.deepEqual(q.lines.map(r => r.amount),[627,144,96]);
  assert.equal(q.total,867);
});
test('双层帘追加纱料、第二根杆轨及加工；绑带只加一次', () => {
  const q = calc({sheer:true,tie:true});
  assert.deepEqual(q.lines.map(r=>r.amount),[627,435,288,192,28]);
  assert.equal(q.total,1570);
  assert.equal(calc({fabric:'linen'}).total,675);
  assert.throws(()=>calc({fabric:'linen',sheer:true}), RangeError);
});
test('三种面料、三种杆轨方案、两档褶皱覆盖原有的所有一位小数窗宽', () => {
  for(const f of fabrics) for(const t of tracks) for(const fold of folds) for(let w=80;w<=1200;w+=10) {
    const q = calc({fabric:f.id,track:t.id,fold,width:w});
    const length = +(w/100*fold).toFixed(2);
    // 各项先按十进制保留两位，再按照分项四舍五入规则核对整元。
    const yuan = amount => Math.round(Number(amount.toFixed(2)));
    assert.equal(q.total, yuan(length*f.price)+yuan(w/100*t.price)+yuan(length*15));
  }
});
test('厘米精度、上下限以及非法选项', () => {
  for(const f of fabrics) assert(valid({...withFabric(initial,f.id),room:f.room}));
  assert.equal(calc({width:323,fold:1.8}).length,581);
  assert.equal(calc({width:230}).lines[1].amount,104);
  for(const width of [80,1200]) assert(valid({...initial,width}));
  for(const width of [null,'300',0,79,1201,300.5,NaN,Infinity]) assert.throws(()=>calc({width}),RangeError);
  for(const bad of [{fold:3},{fabric:'x'},{room:'<div>'},{track:'tie'},{tie:'1'}]) assert.throws(()=>calc(bad),RangeError);
});
test('询价单包含每扇窗和总价，量尺意向可选', () => {
  const msg = inquiry([initial,{...initial,room:'主卧',tie:true}],'周六下午');
  for(const part of ['客厅','主卧','周六下午','¥1762','¥895']) assert(msg.includes(part));
  assert(!inquiry([initial]).includes('希望上门'));
});

test('每种面料可选多种织法和颜色，价格与加工费不变，错误组合不能报价', () => {
  for (const f of fabrics) {
    const x = withFabric(initial,f.id);
    assert(f.weaves.length >= 2 && f.colors.length >= 2);
    for (const w of f.weaves) for (const c of f.colors) {
      assert.match(c.hex,/^#[0-9a-f]{6}$/i);
      const choice = {...x,weave:w.id,color:c.id};
      assert.deepEqual(quote(choice).lines,quote(x).lines);
      assert(summary(choice).includes(w.name+' · '+c.name));
    }
    const other = fabrics.find(o=>o!==f);
    for (const bad of [{weave:other.weaves[0].id},{color:other.colors[0].id},{color:null},{weave:''}]) {
      assert.throws(()=>quote({...x,...bad}), RangeError);
    }
  }
  assert.throws(()=>calc({sheer:true,sheerColor:initial.color}), RangeError);
  assert.throws(()=>calc({sheer:true,sheerWeave:initial.weave}), RangeError);
});

test('切换面料重置不适用的组合，重选本款不丢选择，选纱帘自动取消加纱', () => {
  const x = {...initial,weave:'dense-twill',color:'pine',width:405,sheer:true,tie:true,track:'none'};
  assert.deepEqual(withFabric(x,x.fabric),x);
  const next = withFabric(x,'velvet');
  assert.deepEqual(next,{...x,fabric:'velvet',weave:'chenille',color:'cream'});
  const single = withFabric(next,'linen');
  assert.equal(single.sheer,false);
  assert.equal(single.weave,linen.weaves[0].id);
  assert.equal(single.color,linen.colors[0].id);
  assert(valid(single));
  assert.equal(x.fabric,'precision');
});

test('不用杆轨时只收所选面料和加工费，双层和绑带可独立选配', () => {
  for (const sheer of [true,false]) for (const tie of [true,false]) {
    const q = calc({track:'none',sheer,tie});
    const amounts = sheer ? [627,435,192] : [627,96];
    if(tie) amounts.push(28);
    assert.deepEqual(q.lines.map(row=>row.amount),amounts);
    assert.equal(q.total,(sheer ? 1254 : 723)+(tie ? 28 : 0));
    assert.equal(calc({track:'roman',sheer,tie}).total,q.total+208*q.layers);
  }
});

test('旧清单按面料补默认值，保留旧报价，拒绝损坏记录', () => {
  const old = {width:320,room:'书房',fold:2,track:'silent',sheer:false,tie:true};
  for (const f of fabrics) {
    const x = {...old,fabric:f.id,sheer:f!==linen};
    const restored = restoreItem(x);
    assert.deepEqual(restored,{...withFabric(initial,f.id),...x});
    assert.equal(quote(restored).total,{precision:1570,linen:703,velvet:1826}[f.id]);
    assert.deepEqual(restoreItem(JSON.parse(JSON.stringify(restored))),restored);
  }
  for (const x of [null,0,{},old,{...old,fabric:'linen',sheer:true},{...initial,color:'unknown'},{...old,fabric:'velvet',weave:'slub'}]) {
    assert.equal(restoreItem(x),null);
  }
});

test('逐窗保留主帘和内纱规格，询价文本和报价共用明细', () => {
  const x = {...initial,weave:'dense-twill',color:'mist',track:'none',tie:true,
    sheer:true,sheerWeave:'leno',sheerColor:'flax'};
  const y = {...withFabric(initial,'velvet'),room:'书房',color:'rose',track:'roman'};
  const msg = inquiry([x,y]);
  for (const part of ['高密斜纹 · 雾蓝','加配亚麻纱 · 纱罗织造 · 原麻','无需杆轨 · 磁吸绑带',
    '素绒织造 · 豆沙粉','实木罗马杆','参考合计 ¥2469']) assert(msg.includes(part),part);
  assert(!msg.includes('静音滑轨'));
  assert(!summary(y).includes('加配亚麻纱'));
});
