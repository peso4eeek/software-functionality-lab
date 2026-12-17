"use strict";
const plans = ["Базовый план","Усиление команды","Высокая нагрузка","Колебания факторов","Подготовленная система"];
const factors = ["Опыт разработчиков","Опыт эксплуатационного персонала","Трудоёмкость разработки","Курс рубля к доллару","Репутация разработчиков","Репутация организации"];
const links = [];
function register(args,to,sign){
  return args.map(from=>{
    const item={from,to,sign,index:schema.findIndex(r=>r[0]===from),n:links.length};
    links.push(item);
    return item;
  });
}
const rows=schema.map(([id,name,p,m,plus,minus,goal])=>({
  id,name,goal,quality:id<34,gain:register(p,id,1),loss:register(m,id,-1),plus,minus
}));
function numberGenerator(seed){
  return function next(base,span){
    seed=(1664525*seed+1013904223)>>>0;
    return +(base+span*seed/4294967296).toFixed(3);
  };
}
function coefficients(seed){
  const next=numberGenerator(seed);
  return links.map(()=>[next(.65,.35),next(-.25,-.35),next(.25,.25),next(.22,.12)]);
}
function variation(plan,group,seed){
  const data=preset(plan);
  if(seed===0)return data;
  const next=numberGenerator(group==="fac"?seed^0x9e3779b9:seed);
  if(group==="fac"){
    data.fac=data.fac.map(row=>row.map(x=>next(x-.025,.05)));
  }else{
    const shift=x=>Math.max(0,Math.min(1,next(x-.05,.1)));
    data.start=data.start.map(shift);
    data.goals=data.goals.map(shift);
    data.external=shift(data.external);
    data.scale=data.scale.map(x=>next(.9*x,.2*x));
  }
  return data;
}
function preset(k){
  const seed=[72,135,246,381,512][k], fac=baseFactors.map(a=>a.slice());
  if(k===1) fac[0][3]=fac[1][3]=.37;
  if(k===2) fac[2][3]=1;
  if(k===3) fac.splice(0,3,[2.4,-3.6,1.2,.45],[-2.4,3.6,-1.2,.45],[1.8,-2.7,.9,.65]);
  return {seed,fac,c:coefficients(seed),T:1,h:.005,external:.5,start:starts[k].slice(),
    scale:rows.map(()=>[2.5,3.5,3.5,3.5,5][k]),goals:rows.map(r=>r.goal)};
}
const poly=([a,b,c,d],x)=>((a*x+b)*x+c)*x+d;
function solve({T,h,external,c,fac,start,scale,goals}){
  if(!(T>0&&h>0&&T/h<=20000&&T/4>0)) throw Error("Задайте положительные T и h, не более 20 000 шагов.");
  if(scale.some(x=>x<=0)) throw Error("Масштаб каждого показателя должен быть положительным.");
  if(goals.some(x=>x<0||x>1)) throw Error("Допустимые пороги от 0 до 1.");
  const n=4*Math.max(1,Math.ceil(T/h/4)),dt=T/n;
  const forcing=t=>fac.map(a=>poly(a,t));
  function rate(t,y){
    const f=forcing(t);
    const term=(group,ids)=>group.reduce((v,l)=>v*poly(c[l.n],l.from===54?external:y[l.index]),1)
      *ids.reduce((v,j)=>v+f[j-1],0);
    return rows.map((r,j)=>(term(r.gain,r.plus)-term(r.loss,r.minus))/scale[j]);
  }
  const ys=[start.slice()],ts=[0],fs=[forcing(0)];
  for(let i=0;i<n;i++){
    const t=i*dt,y=ys[i],shift=(v,s)=>y.map((x,j)=>x+s*v[j]);
    const a=rate(t,y),b=rate(t+dt/2,shift(a,dt/2)),d=rate(t+dt/2,shift(b,dt/2)),e=rate(t+dt,shift(d,dt));
    const z=y.map((x,j)=>x+dt*(a[j]+2*b[j]+2*d[j]+e[j])/6);
    if(z.some(x=>!Number.isFinite(x)||Math.abs(x)>1e8)) throw Error("Решение расходится. Проверьте шаг, масштабы и коэффициенты.");
    ys.push(z);ts.push((i+1)*dt);fs.push(forcing((i+1)*dt));
  }
  const first=rows.map((r,j)=>ys.findIndex(y=>!passes(y[j],j,goals[j])));
  return {ys,ts,fs,n,dt,first,pass:first.filter(i=>i<0).length,out:ys.some(y=>y.some(x=>x<0||x>1))};
}
function passes(x,i,g){return (rows[i].quality?x-g:g-x)>=-1e-10}
