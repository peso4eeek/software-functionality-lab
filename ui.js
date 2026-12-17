"use strict";
const tabs=["Параметры","Формулы","Возмущения","Графики","Диаграммы","Результаты","Система уравнений"];
const buttons=(el,titles,action)=>{
  el.innerHTML=titles.map(t=>`<button>${t}</button>`).join("");
  return i=>{
    [...el.children].forEach((b,j)=>{
      b.classList.toggle("active",i===j);
      b.setAttribute("aria-pressed",i===j);
      b.onclick=()=>activate(j);
    });
    function activate(j){action(j)}
  };
};
let cfg,res,page=0,slice=0,dirty=false;
const sections=[...document.querySelectorAll("section")];
const nav=buttons(document.querySelector("nav"),tabs,i=>{page=i;show()});
const choose=buttons($("slices"),["Начало","T/4","T/2","3T/4","Конец","Все пять"],i=>{slice=i;show()});
const field=(id,name)=>`<input id="${id}" inputmode="decimal" aria-label="${name}">`;
const tr=(a,tag="td")=>"<tr>"+a.map(x=>`<${tag}>${x}</${tag}>`).join("")+"</tr>";
const title=r=>`<b>${U(r.id)}</b> ${r.name}`;
const group=(i,n)=>i===0||i===6?`<tr class="group"><th colspan="${n}">${i?"Дефекты · не выше цели":"Характеристики качества · не ниже цели"}</th></tr>`:"";
const names=["start","scale","goals"];
$("params").innerHTML=rows.map((r,i)=>group(i,4)+tr([title(r),...names.map((key,j)=>
  (j===2?(r.quality?"≥":"≤"):"")+field(key+i,U(r.id)+" "+["начало","масштаб","цель"][j]))])).join("");
const ABCD=["a","b","c","d"];
const fields=(prefix,name)=>ABCD.map(v=>field(prefix+v,name+" "+v));
$("factor").innerHTML=tr(["Фактор и функция времени","a · t³","b · t²","c · t","d"],"th")+factors.map((name,i)=>tr([`<i style="background:${colors[i]}"></i> Fak<sub>${i+1}</sub> · ${name}<div class="expanded" id="factorEq${i}"></div>`,...fields("f"+i,name)])).join("");
const fn=l=>`f${l.n+1}(${U(l.from)})`;
function term(links,ids){
  return links.map(l=>`f<sub>${l.n+1}</sub>(${U(l.from)}(t))`).join(" · ")+" · ("+ids.map(i=>`Fak<sub>${i}</sub>(t)`).join(" + ")+")";
}
$("equations").innerHTML=rows.map(r=>`<article><h3>${label(r)}</h3>
<div class="formula">d${U(r.id)}(t)/dt = [${term(r.gain,r.plus)} − ${term(r.loss,r.minus)}] / ${U(r.id)}<sup>*</sup></div>
<div class="scroll"><table>${tr(["Внутренняя функция и аргумент","a · x³","b · x²","c · x","d"],"th")}${[...r.gain,...r.loss].map(l=>tr([(l.sign>0?"+ ":"− ")+fn(l)+" · "+(rows[l.index]?.name||"Внешняя константа")+`<div class="expanded" id="linkEq${l.n}"></div><small id="example${l.n}"></small>`,...fields("c"+l.n,fn(l))])).join("")}</table></div></article>`).join("");
$("search").oninput=()=>{
  const q=$("search").value.trim().toLowerCase();
  [...$("equations").children].forEach((el,i)=>{
    const r=rows[i];
    el.hidden=!(r.name.toLowerCase().includes(q)||[...r.gain,...r.loss].some(l=>["u"+r.id,"u"+l.from,"f"+(l.n+1),String(l.n+1)].includes(q)));
  });
};
$("keys").innerHTML=rows.map((r,i)=>`<label><input type="checkbox" checked><i style="background:${colors[i]}"></i> ${label(r)}</label>`).join("");
$("axes").innerHTML=rows.map(r=>`<div>${title(r)}</div>`).join("");
$("factorKeys").innerHTML=factors.map((name,i)=>`<span><i style="background:${colors[i]}"></i> Fak${U(i+1).slice(1)} · ${name}</span>`).join("");
for(const [legend,chart] of [["keys","lines"],["factorKeys","forcing"]]){
  [...$(legend).children].forEach((item,i)=>{
    item.onmouseenter=()=>{
      const line=$(chart).querySelector('polyline[data-series="'+i+'"]');
      if(line)line.classList.add("emphasis");
    };
    item.onmouseleave=()=>$(chart).querySelector(".emphasis")?.classList.remove("emphasis");
  });
}
const checks=[...$("keys").querySelectorAll("input")];
[...$("filters").querySelectorAll("button")].forEach((b,k)=>b.onclick=()=>{
  if(k===0)$("layout").value="single";
  checks.forEach((v,i)=>v.checked=k===0||k===1&&i<6||k===2&&i>=6);show();
});
$("layout").onchange=$("keys").onchange=$("zoom").onchange=$("single").onchange=()=>show();
$("single").innerHTML=links.map(l=>`<option>${fn(l)} → ${U(l.to)} · ${rows[l.index]?.name||"Внешняя константа"}</option>`).join("");
$("plan").innerHTML=plans.map((p,i)=>`<option>0${i+1} · ${p}</option>`).join("");
function bind(data,read,group="all"){
  function io(id,obj,key){
    const input=$(id);
    if(!read){input.value=obj[key];return}
    const s=input.value.trim().replace(",",".");
    if(!s||!Number.isFinite(+s))throw Error("Введите число в поле «"+(input.ariaLabel||id)+"».");
    obj[key]=+s;
  }
  if(group==="all")for(const key of ["T","h"])io(key,data,key);
  if(group==="all"||group==="params"){
    io("external",data,"external");
    for(const key of names)data[key].forEach((_,i)=>io(key+i,data[key],i));
  }
  for(const key of ["c","fac"]){
    if(group==="all"||group===key)data[key].forEach((a,i)=>ABCD.forEach((v,j)=>io(key[0]+i+v,a,j)));
  }
}
function change(){
  dirty=true;$("csv").disabled=true;
  $("summary").textContent="Параметры изменены. Нажмите «Рассчитать модель».";
  $("alert").textContent="";
  show();
}
document.querySelectorAll("input:not([type])").forEach(x=>{if(x.id!=="seed")x.oninput=change});
function run(){
  try{
    const next=preset($("plan").selectedIndex);
    bind(next,true);
    res=solve(next);cfg=next;dirty=false;
    $("summary").innerHTML=`<b class="${res.pass===25?"good":"bad"}">${res.pass===25?"✓ План выполним":"План невыполним"} · ${res.pass}/25</b>Метод Рунге — Кутты · ${res.n} шагов · Δt = ${num(res.dt,8)}`;
    $("alert").textContent=res.out?"Есть выход за пределы [0, 1]. Значения показаны без обрезки.":"";
    $("csv").disabled=false;
    show();
  }catch(e){change();$("alert").textContent=e.message}
}
function load(){
  const k=$("plan").selectedIndex,data=preset(k);
  $("note").textContent=["Исходные условия.","Выше опыт команды и персонала.","Повышены трудоёмкость и начальные уровни дефектов.","Колебания заданы кубическими многочленами.","Высокие начальные оценки и низкий уровень дефектов."][k]+" Пороги общие для пяти планов. Смена плана заменит ручные настройки.";
  $("paramsSeed").value=$("facSeed").value=0;
  $("seed").value=data.seed;bind(data,false);run();
}
for(const group of ["params","fac"]){
  const tools=$(group+"Tools");
  tools.innerHTML='<label>Набор № <input type="text" inputmode="numeric" id="'+group+'Seed"></label><button>Сгенерировать</button><button>Случайный набор</button><button>Вернуть исходные</button>';
  const seed=$(group+"Seed");
  const [generate,random,reset]=tools.querySelectorAll("button");
  function apply(value){
    if(!/^\d+$/.test(value)||+value>4294967295){
      $("alert").textContent="Введите целый номер набора от 0 до 4294967295.";
      seed.focus();return;
    }
    seed.value=+value;
    bind(variation($("plan").selectedIndex,group,+value),false,group);
    change();
  }
  generate.onclick=()=>apply(seed.value.trim());
  random.onclick=()=>apply(1+Math.floor(Math.random()*99999));
  reset.onclick=()=>apply(0);
}
$("plan").onchange=load;$("run").onclick=run;
$("generate").onclick=()=>{
  const s=$("seed").value.trim();
  if(!/^\d+$/.test(s)||+s>4294967295){$("alert").textContent="Введите целый номер набора от 0 до 4294967295.";return}
  coefficients(+s).forEach((a,i)=>ABCD.forEach((v,j)=>$("c"+i+v).value=a[j]));
  change();
};
$("random").onclick=()=>{$("seed").value=Math.floor(Math.random()*100000);$("generate").click()};
$("reset").onclick=()=>{$("seed").value=preset($("plan").selectedIndex).seed;$("generate").click()};
const decimal=x=>String(x).replace(".",",");
function polynomial(a,x){
  let out="";
  a.forEach((v,i)=>{
    if(!v)return;
    const power=[x+"³",x+"²",x,""][i];
    out+=v<0?" − ":out?" + ":"";
    if(!power||Math.abs(v)!==1)out+=decimal(Math.abs(v))+(power?" · ":"");
    out+=power;
  });
  return out.trim()||"0";
}
function previewFunctions(){
  const read=id=>{
    const v=$(id).value.trim().replace(",",".");
    return v?Number(v):NaN;
  };
  if(page===1)for(const l of links){
    const c=ABCD.map(v=>read("c"+l.n+v));
    const x=read(l.from===54?"external":"start"+l.index);
    const f="f"+U(l.n+1).slice(1),arg=U(l.from);
    $("linkEq"+l.n).textContent=c.every(Number.isFinite)?`${f}(${arg}) = ${polynomial(c,arg)}`:"Проверьте коэффициенты";
    $("example"+l.n).textContent=Number.isFinite(poly(c,x))?`${arg}${l.from===54?"":"(0)"} = ${decimal(x)}   →   ${f}(${decimal(x)}) ≈ ${num(poly(c,x),6)}`:"";
  }
  if(page===2)factors.forEach((_,i)=>{
    const a=ABCD.map(v=>read("f"+i+v));
    $("factorEq"+i).textContent=a.every(Number.isFinite)?`Fak${U(i+1).slice(1)}(t) = ${polynomial(a,"t")}`:"Проверьте коэффициенты";
  });
}
function renderSystem(){
  const d=preset($("plan").selectedIndex);
  try{
    bind(d,true);
    if(d.T<=0||d.scale.some(x=>x<=0))throw Error("Время T и масштабы u* должны быть положительными.");
  }catch(e){
    $("interval").textContent=e.message;
    $("systemBody").hidden=true;
    return;
  }
  $("systemBody").hidden=false;
  $("interval").textContent=`t ∈ [0; ${decimal(d.T)}], uᵢ = uᵢ(t). Внешняя константа u₅₄ = ${decimal(d.external)}. Масштабы u* подставлены в знаменатели.`;
  $("initialValues").innerHTML=rows.map((r,j)=>`<span>${U(r.id)}(0) = ${decimal(d.start[j])}</span>`).join("");
  const expressions=d.fac.map(c=>polynomial(c,"t"));
  const symbol=j=>`Fak<sub>${j}</sub>(t)`;
  $("factorValues").innerHTML=factors.map((name,j)=>`<div><b>${name}</b><span>${symbol(j+1)} = ${expressions[j]}</span></div>`).join("");
  function product(group,ids){
    const parts=group.map(l=>"("+polynomial(d.c[l.n],U(l.from))+")");
    const sum=ids.map(j=>$("expand").checked?"("+expressions[j-1]+")":symbol(j)).join(" + ");
    parts.push(ids.length>1?"("+sum+")":sum);
    return parts.join(" · ");
  }
  $("systemRows").innerHTML=rows.map((r,j)=>`<article><b>${label(r)}</b>
    <div><strong>d${U(r.id)}/dt = </strong>[ ${product(r.gain,r.plus)}<br>
    − ${product(r.loss,r.minus)}&nbsp;]&nbsp;/&nbsp;${decimal(d.scale[j])}</div></article>`).join("");
}
$("expand").onchange=renderSystem;
function show(){
  document.body.classList.toggle("pending",dirty);
  nav(page);choose(slice);
  sections.forEach((s,i)=>s.hidden=i!==page);
  for(const i of [3,4,5]){
    sections[i].hidden=i!==page||dirty;
  }
  $("factorKeys").hidden=$("forcing").hidden=dirty;
  if(page===1||page===2)previewFunctions();
  if(page===6)renderSystem();
  if(dirty)return;
  const {ts,ys,fs,n,first,pass}=res;
  if(page===2)plot("forcing",ts,fs,[0,1,2,3,4,5],"t");
  if(page===3){

    const picked=checks.flatMap((x,i)=>x.checked?[i]:[]);
    const mode=$("layout").value,auto=$("zoom").checked;
    const grid=picked.length>0&&mode==="grid";
    $("scaleNote").hidden=!grid||!auto;
    $("lines").classList.toggle("panels",grid);
    if(grid){
      $("lines").innerHTML=picked.map(i=>`<article><header><b style="color:${colors[i]}">${U(rows[i].id)}</b>${rows[i].name}</header><div id="panel${i}"></div></article>`).join("");
      const bounds=auto?null:limits(ys,picked,false);
      for(const i of picked)plot("panel"+i,ts,ys,[i],"t",auto,bounds);
    }else plot("lines",ts,ys,picked,"t",auto);
    const j=$("single").selectedIndex,a=cfg.c[j],x=Array.from({length:101},(_,i)=>i/100);
    $("expression").textContent=fn(links[j])+" = "+polynomial(a,U(links[j].from))+"   ·   x = "+U(links[j].from);
    plot("curve",x,x.map(v=>[poly(a,v)]),[0],"x");
  }
  if(page===4)drawSlices(res,cfg.goals,slice);
  if(page===5){
    $("verdict").textContent=`Порог соблюдён на всех ${n+1} узлах для ${pass} из 25 показателей. В таблице приведены пять срезов. Для проверки использованы значения до округления.`;
    $("results").innerHTML=tr(["Показатель","0%","25%","50%","75%","100%","Цель","Проверка"],"th")+rows.map((r,i)=>{
      const g=cfg.goals[i];
      return group(i,8)+`<tr><td>${title(r)}</td>`+[0,1,2,3,4].map(k=>{
        const v=ys[k*n/4][i];return `<td class="${passes(v,i,g)?"good":"bad"}">${num(v,5)}</td>`;
      }).join("")+`<td>${r.quality?"≥":"≤"} ${num(g,8)}</td>${first[i]<0?'<td class="good">Соблюдён</td>':`<td class="bad">Сбой при t = ${num(ts[first[i]],8)}</td>`}</tr>`;
    }).join("");
  }
}
$("csv").onclick=()=>{
  const text=[["t",...rows.map(label),...factors].join(";"),...res.ts.map((t,i)=>[t,...res.ys[i],...res.fs[i]].join(";").replaceAll(".",","))].join("\r\n");
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob(["\uFEFF",text],{type:"text/csv;charset=utf-8"}));
  a.download="plan-0"+($("plan").selectedIndex+1)+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
};
window.onresize=show;load();
