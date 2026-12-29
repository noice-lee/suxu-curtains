const test = require('node:test');
const assert = require('node:assert/strict');
const {initial, quote, valid, inquiry, fabrics, tracks, folds} = require('../catalog.js');
const calc = patch => quote({...initial,...patch});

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
test('三种面料、两款杆轨、两档褶皱覆盖原有的所有一位小数窗宽', () => {
  for(const f of fabrics) for(const t of tracks) for(const fold of folds) for(let w=80;w<=1200;w+=10) {
    const q = calc({fabric:f.id,track:t.id,fold,width:w});
    const length = +(w/100*fold).toFixed(2);
    // 各项先按十进制保留两位，再按照分项四舍五入规则核对整元。
    const yuan = amount => Math.round(Number(amount.toFixed(2)));
    assert.equal(q.total, yuan(length*f.price)+yuan(w/100*t.price)+yuan(length*15));
  }
});
test('厘米精度、上下限以及非法选项', () => {
  for(const f of fabrics) assert(valid({...initial,fabric:f.id,room:f.room}));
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
