"use strict";
const colors=["#115ed1","#bc401c","#008774","#934acf","#b67700","#ba2368",...Array.from({length:19},(_,i)=>`hsl(${i*137.5} 65% 36%)`)];
const num=(x,d=3)=>Number(x.toFixed(d)).toString().replace(".",",");
const U=id=>"u"+String(id).replace(/\d/g,d=>"₀₁₂₃₄₅₆₇₈₉"[d]);
const label=r=>U(r.id)+" · "+r.name;
const $=id=>document.getElementById(id);
function limits(data,picks,auto){
  let lo=auto?Infinity:0,hi=auto?-Infinity:1;
  for(const a of data) for(const j of picks){lo=Math.min(lo,a[j]);hi=Math.max(hi,a[j])}
  const pad=auto?Math.max(.00001,(hi-lo)*.08):0;
  return [lo-pad,hi+pad];
}
function plot(id,t,data,picks,axis,auto=true,bounds=null){
  const box=$(id),panel=id.startsWith("panel");
  if(!picks.length){box.textContent="Выберите хотя бы один показатель.";return}
  const [lo,hi]=bounds||limits(data,picks,auto);
  const w=Math.max(panel?285:350,box.clientWidth),wide=w>=700;
  const h=panel?200:id==="lines"?Math.max(510,Math.min(picks.length>8?860:660,innerHeight*.72)):id==="forcing"?500:380;
  const L=wide?76:60,R=w-(id==="forcing"||id==="lines"?(wide?92:68):32),B=h-42;
  const X=v=>L+(R-L)*v/t.at(-1),Y=v=>B-(B-22)*(v-lo)/(hi-lo);
  let svg=`<svg class="plot" viewBox="0 0 ${w} ${h}" role="img" aria-label="График по оси ${axis}" font-size="${wide?15:13}" fill="#466278">`;
  for(let i=0;i<=4;i+=panel?2:1){
    const v=lo+(hi-lo)*i/4,x=X(i*t.at(-1)/4),y=Y(v);
    svg+=`<path stroke="#dce6eb" d="M${L} ${y}H${R} M${x} 22V${B}"/><text x="${L-9}" y="${y+4}" text-anchor="end">${num(v,hi-lo<.01?6:3)}</text><text x="${x}" y="${B+21}" text-anchor="middle">${num(i*t.at(-1)/4,5)}</text>`;
  }
  for(const j of picks){
    const points=t.map((v,k)=>X(v).toFixed(2)+","+Y(data[k][j]).toFixed(2)).join(" ");
    svg+=`<polyline data-series="${j}" points="${points}" stroke="${colors[j]}" fill="none" stroke-width="2.4"><title>${panel||id==="lines"?label(rows[j]):id==="forcing"?factors[j]:"f(x)"}</title></polyline>`;
  }
  if(id==="forcing"||id==="lines"){
    const positions=picks.map(j=>({j,y:Y(data.at(-1)[j])})).sort((a,b)=>a.y-b.y);
    const gap=Math.min(22,(B-18)/Math.max(1,picks.length-1));
    let next=18;
    positions.forEach(p=>{p.top=Math.max(next,p.y);next=p.top+gap});
    next=B;
    for(const p of positions.reverse()){
      const y=Math.min(p.top,next);next=y-gap;
      const tag=id==="lines"?U(rows[p.j].id):"Fak"+U(p.j+1).slice(1);
      const end=R+(wide?45:24);
      svg+=`<path d="M${R} ${p.y}L${end-5} ${y}H${end}" stroke="${colors[p.j]}" fill="none" stroke-width="1.5"/><text class="seriesLabel" data-index="${p.j}" x="${end+3}" y="${y+5}" fill="${colors[p.j]}" font-weight="700" font-size="${wide?16:14}">${tag}</text>`;
    }
  }
  const yTitle=id==="forcing"?"Возмущения Fakᵢ(t)":id==="curve"?"Значение функции f"+U($("single").selectedIndex+1).slice(1)+"(x)":panel?U(rows[picks[0]].id)+"(t)":"Значения показателей uᵢ(t)";
  const xTitle=id==="curve"?"Аргумент x = "+U(links[$("single").selectedIndex].from):"Время t";
  box.innerHTML=`<div class="axisTitle">${yTitle}</div>`+svg+`<text text-anchor="middle" x="${(L+R)/2}" y="${B+39}">${xTitle}</text></svg>`;
  box.querySelectorAll(".seriesLabel").forEach(tag=>{
    const line=box.querySelector('polyline[data-series="'+tag.dataset.index+'"]');
    tag.onmouseenter=()=>line.classList.add("emphasis");
    tag.onmouseleave=()=>line.classList.remove("emphasis");
  });
}
function drawSlices(result,goals,mode){
  const value=(x,j)=>rows[j].quality?1-x:x;
  let min=0,max=1;
  for(const y of result.ys)y.forEach((v,j)=>{min=Math.min(min,value(v,j));max=Math.max(max,value(v,j))});
  const point=(j,r)=>[300+r*Math.sin(2*Math.PI*j/25),300-r*Math.cos(2*Math.PI*j/25)];
  const coords=a=>a.map((v,j)=>point(j,237*(value(v,j)-min)/(max-min))).join(" ");
  $("radars").innerHTML=[0,1,2,3,4].filter(i=>mode===5||mode===i).map(i=>{
    const k=result.n*i/4,y=result.ys[k];
    let svg=`<figure><figcaption>${i*25}% · t = ${num(result.ts[k],6)} · ${y.filter((v,j)=>passes(v,j,goals[j])).length}/25</figcaption><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 635" font-family="Arial"><rect width="600" height="635" fill="white"/>`;
    for(let n=1;n<=5;n++)svg+=`<circle cx="300" cy="300" r="${237*n/5}" fill="none" stroke="#cfdee7"/>`;
    rows.forEach((r,j)=>{
      const [x,b]=point(j,268);
      svg+=`<path d="M300 300L${point(j,237)}" stroke="#dce5eb"/><text x="${x}" y="${b+6}" font-size="17" text-anchor="middle" fill="${passes(y[j],j,goals[j])?"#19384e":"#c33421"}">${U(r.id)}<title>${r.name} · ${num(y[j],5)}</title></text>`;
    });
    return svg+`<polygon points="${coords(goals)}" fill="#dd474709" stroke="#c53940" stroke-dasharray="7 4" stroke-width="3"/><polygon points="${coords(y)}" fill="#2561d622" stroke="#175bce" stroke-width="3"/><text y="614" x="300" font-size="16" text-anchor="middle">t = ${num(result.ts[k],6)} · <tspan fill="#175bce">Значение</tspan> · <tspan fill="#bd363b">Порог</tspan> · Шкала от ${num(min)} до ${num(max)}</text></svg>
    <button data-save="${i}">Скачать SVG</button><details><summary>Значения по осям</summary>
    <div class="scroll"><table>${tr(["Ось","u(t)","Радиус","Порог"],"th")}${rows.map((r,j)=>tr([U(r.id),num(y[j],5),num(value(y[j],j),5),num(value(goals[j],j))])).join("")}</table></div></details></figure>`;
  }).join("");
}

$("radars").onclick=e=>{
  if(!e.target.hasAttribute("data-save"))return;
  const svg=e.target.closest("figure").querySelector("svg");
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([svg.outerHTML],{type:"image/svg+xml"}));
  a.download="diagram-"+e.target.dataset.save*25+".svg";
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
};
