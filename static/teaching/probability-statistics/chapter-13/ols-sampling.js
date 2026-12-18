/* Separate sampling experiments; never alter the worked-example data. */
(() => {
 'use strict';
 const keys=['bridge','model','fit','inference','fit-quality','multiple','tests','assumptions'];
 const plants=[[2,2],[3,7],[4,4],[5,6],[5,5],[6,8],[7,7],[8,9]];
 const study=[[2.1,6],[1.5,5],[6.4,10],[4.5,8],[3,8],[4.4,9]];
 const grocery=[[2,95.75],[2,110.19],[3,118.33],[4,150.92],[1,85.86],[5,180.62]];
 const plane=[[2,1,12],[3,1,11],[2,2,6],[3,2,11],[2.5,1.5,12.5]];
 const sum=a=>a.reduce((s,v)=>s+v,0), mean=a=>sum(a)/a.length;
 const dot=(a,b)=>sum(a.map((v,i)=>v*b[i]));
 const rss=(a,b)=>sum(a.map((v,i)=>(v-b[i])**2));
 function fit(rows) {
  const n=rows.length, k=rows[0].length-1, p=k+1, df=n-p;
  if(df<1 || rows.some(r=>r.length!==p||r.some(v=>!Number.isFinite(v)))) return null;
  const y=rows.map(r=>r[k]), ys=mean(y), tss=sum(y.map(v=>(v-ys)**2));
  const cols=Array.from({length:k},(_,j)=>rows.map(r=>r[j])), mu=cols.map(mean);
  const norms=cols.map((c,j)=>Math.sqrt(sum(c.map(v=>(v-mu[j])**2))));
  if(norms.some(s=>s<=1e-14)) return null;
  const q=[], R=Array.from({length:p},()=>Array(p).fill(0));
  const mat=[Array(n).fill(1/Math.sqrt(n)),...cols.map((c,j)=>c.map(v=>(v-mu[j])/norms[j]))];
  for(let j=0;j<p;j++){
   let v=mat[j].slice();
   for(let pass=0;pass<2;pass++) for(let i=0;i<j;i++){
    const u=dot(q[i],v); R[i][j]+=u; v=v.map((x,r)=>x-u*q[i][r]);
   }
   const d=Math.sqrt(dot(v,v)); if(d<1e-9) return null;
   R[j][j]=d; q.push(v.map(x=>x/d));
  }
  function back(z){
   const b=z.slice();
   for(let i=p-1;i>=0;i--) b[i]=(b[i]-sum(b.slice(i+1).map((v,j)=>v*R[i][i+1+j])))/R[i][i];
   return b;
  }
  const raw=back(q.map(c=>dot(c,y.map(v=>v-ys))));
  const slopes=raw.slice(1).map((v,i)=>v/norms[i]);
  const coef=[ys+raw[0]/Math.sqrt(n)-dot(slopes,mu),...slopes];
  const fitted=rows.map(r=>coef[0]+dot(slopes,r.slice(0,k)));
  const loss=rss(y,fitted), s=Math.sqrt(loss/df), r2=tss>0?1-loss/tss:NaN;
  const inv=Array.from({length:p},(_,j)=>back(Array.from({length:p},(_,i)=>+(i===j))));
  const se=slopes.map((_,j)=>s*Math.hypot(...inv.map(c=>c[j+1]))/norms[j]);
  return {n,k,df,coef,fitted,y,loss,s,r2,adj:1-(1-r2)*(n-1)/df,
   f:(tss-loss)/(k*s*s), t:slopes.map((b,j)=>b/se[j]), se, ys};
 }
 // Normalize the Student density with t = tan(theta) and Simpson integration;
 // df >= 1, so cos(theta)^(df-1) is smooth on [0,pi/2].
 function simpson(f,end,n=360){
  let z=f(0)+f(end); for(let i=1;i<n;i++) z+=(i%2?4:2)*f(end*i/n);
  return z*end/(3*n);
 }
 function t95(df){
  const f=q=>Math.cos(q)**(df-1), target=.9*simpson(f,Math.PI/2);
  let l=0,u=Math.PI/2;
  for(let i=0;i<44;i++){const m=(l+u)/2;if(simpson(f,m)<target)l=m;else u=m;}
  return Math.sqrt(df)*Math.tan((l+u)/2);
 }
 function rng(seed){
  const u=()=>((seed=(1664525*seed+1013904223)>>>0)+.5)/4294967296;
  return {u,g:()=>Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u())};
 }
 const cases={
  plant:{title:'Greenhouse',seed:286,base:plants,spec:'x uniform on [2,8]; mean growth 1.5+0.9x cm; error SD 1.2 cm',draw:r=>{const x=2+6*r.u();return [x,1.5+.9*x+1.2*r.g()];}},
  line:{title:'Repeated-sample model',seed:351,n:50,spec:'x uniform on [−2,2]; mean response 3+2x; error SD √2',draw:r=>{const x=-2+4*r.u();return [x,3+2*x+Math.sqrt(2)*r.g()];}},
  study:{title:'Study time and exam score',seed:741,base:study,spec:'x uniform on [1.5,6.4] hours; mean score 4.1+0.97x; error SD 0.7 points (unbounded teaching model)',draw:r=>{const x=1.5+4.9*r.u();return [x,4.1+.97*x+.7*r.g()];}},
  grocery:{title:'Grocery spending',seed:572,base:grocery,spec:'x uniform over household sizes 1–5; mean spending 56+24x dollars; error SD 8 dollars',draw:r=>{const x=1+Math.floor(5*r.u());return [x,56+24*x+8*r.g()];}},
  plane:{title:'Five synthetic plane rows',seed:712,base:plane,spec:'x₁ uniform on [2,3], x₂ uniform on [1,2], independently; mean response 10+2x₁−3x₂; error SD 1.5',draw:r=>{const a=2+r.u(),b=1+r.u();return [a,b,10+2*a-3*b+1.5*r.g()];}},
  ads:{title:'Advertising (synthetic)',seed:482,n:200,spec:'x uniform on [0.8,6] thousand dollars; mean sales 7.03+2.05x thousand; error SD 3.26 thousand',draw:r=>{const x=.8+5.2*r.u();return [x,7.03+2.05*x+3.26*r.g()];}},
  baseball:{title:'Baseball teams (synthetic)',seed:973,n:30,spec:'Six independent predictor counts (singles, doubles, triples, home runs, stolen bases, caught stealing), drawn uniformly over 600–1050, 150–320, 10–50, 80–300, 25–150 and 10–60. Mean runs use intercept −177 and slopes .196, 1.318, 1.120, 1.732, .419 and −.706; error SD 30 runs.',draw:r=>{
   const v=[[600,1050],[150,320],[10,50],[80,300],[25,150],[10,60]].map(([a,b])=>a+Math.floor(r.u()*(b-a+1)));
   return [...v,-177+dot(v,[.196,1.318,1.120,1.732,.419,-.706])+30*r.g()];
  }}
 };
 function sample(c, extra){
  const g=rng(c.seed), base=c.base||Array.from({length:c.n},()=>c.draw(g));
  return [...base,...Array.from({length:extra},()=>c.draw(g))];
 }
 function choose(section,step){
  if(section==='bridge')return 'plant';
  if(section==='model')return 'line';
  if(section==='fit')return 'study';
  if(section==='inference')return 'study';
  if(section==='fit-quality')return step===1?'ads':step===3?'grocery':'study';
  if(section==='multiple')return 'plane';
  if(section==='tests')return 'baseball';
  return null;
 }
 function graphic(f, baseN, model){
  const simple=f.k===1, xp=simple?model.map(r=>r[0]):f.fitted, yp=f.y;
  const lo=Math.min(...xp),hi=Math.max(...xp),a=Math.min(...yp,...(simple?f.fitted:xp)),b=Math.max(...yp,...(simple?f.fitted:xp));
  const X=x=>48+424*(.04+.92*(x-lo)/Math.max(1e-12,hi-lo)),Y=y=>174-143*(.04+.92*(y-a)/Math.max(1e-12,b-a));
  const line=simple?[lo,f.coef[0]+f.coef[1]*lo,hi,f.coef[0]+f.coef[1]*hi]:[lo,lo,hi,hi];
  return '<svg viewBox="0 0 500 205" role="img" aria-label="'+(simple?'Fitted line, baseline and added observations':'Observed versus fitted values, baseline and added observations')+'">'+
   '<path d="M48 23V174H472" fill="none" stroke="#628498"/>'+
   '<line x1="'+X(line[0])+'" y1="'+Y(line[1])+'" x2="'+X(line[2])+'" y2="'+Y(line[3])+'" stroke="#55D68B" stroke-width="2"/>'+
   yp.map((y,i)=>'<circle cx="'+X(xp[i])+'" cy="'+Y(y)+'" r="'+(i<baseN?2.6:3.5)+'" fill="'+(i<baseN?'#F07AA5':'#F4C95D')+'" opacity="'+(i<baseN?.65:.95)+'"/>').join('')+
   '<text x="50" y="19" fill="#AFC1CF" font-size="13">'+(simple?'Observed response':'Observed response (y)')+'</text><text x="470" y="195" text-anchor="end" fill="#AFC1CF" font-size="13">'+(simple?'Predictor (x)':'Fitted response')+'</text></svg>';
 }
 const fmt=x=>Number.isFinite(x)?String(+x.toFixed(4)).replace(/-/g,'−'):'not defined';
 const countBy={};
 function mount({section,step=0,stage,m}) {
  if(typeof section==='number')section=keys[section];
  const key=choose(section,step); if(!key||!stage) return;
  const c=cases[key], baseN=c.base?.length||c.n, slug=section+'-'+step;
  const el=document.createElement('details'); el.className='panel wide ols-sampling';
  el.open=false;
  const mi=typeof m==='function'?m:s=>'<span>'+s+'</span>';
  el.innerHTML='<summary>Sampling lab · '+c.title+'</summary><p>'+
   (c.base?(key==='plane'?'Start with the five synthetic rows in the lesson.':'Start with the observations printed in the lesson.'):(key==='line'?'This separate sandbox starts with 50 simulated observations.':'The individual rows underlying the worked example are not provided. This sandbox starts with '+baseN+' separate simulated '+(key==='baseball'?'teams':'stores')+'; it does not reconstruct the lecture data.'))+
   ' The printed worked solution stays fixed.</p><p><strong>Generating model:</strong> '+c.spec+'. Errors are independent normal draws. Added rows are simulated, not new evidence about the original data.</p>'+
   '<div class="controls"><button type="button" data-add="5">Add 5 simulated '+(key==='baseball'?'teams':'rows')+'</button><button type="button" data-add="20">Add 20 simulated '+(key==='baseball'?'teams':'rows')+'</button><button type="button" data-reset>Reset sample</button></div>'+
   '<p data-n aria-live="polite"></p><div data-plot style="max-width:38rem"></div><div class="scroll" data-fit></div><p class="muted">Pink: baseline rows. Gold: added rows. Green: '+(key==='plane'||key==='baseball'?'equal observed and fitted responses.':'the newly fitted line.')+
   ' As '+mi('n')+' increases, '+mi('RSS')+' may increase because it sums over more rows; '+mi('R²')+' need not move monotonically when the data change.</p>';
  stage.appendChild(el);
  const baseline=fit(sample(c,0));
  function update(){
   const added=countBy[slug]||0, data=sample(c,added), f=fit(data);
   el.querySelector('[data-n]').innerHTML='<strong>'+data.length+' total</strong> · '+baseN+' baseline and '+added+' added';
   for(const button of el.querySelectorAll('[data-add]')) button.disabled=added+Number(button.dataset.add)>300;
   el.querySelector('[data-reset]').disabled=!added;
   if(!f||!baseline){el.querySelector('[data-fit]').textContent='A unique, well-conditioned OLS fit is not available for these rows.';return;}
   el.querySelector('[data-plot]').innerHTML=graphic(f,baseN,data);
   const pairs=[
    ['Intercept '+mi('β̂₀'),baseline.coef[0],f.coef[0]],
    ...f.coef.slice(1).map((v,j)=>[(key==='baseball'?['Singles','Doubles','Triples','Home runs','Stolen bases','Caught stealing'][j]+' ': 'Slope ')+mi('β̂_{'+(j+1)+'}'),baseline.coef[j+1],v]),
    [mi('RSS'),baseline.loss,f.loss],[mi('RSE'),baseline.s,f.s],[mi('R²'),baseline.r2,f.r2]
   ];
   if(key==='study'){
    pairs.push([mi('SE(β̂₁)'),baseline.se[0],f.se[0]],[mi('t')+' for '+mi('H₀:β₁=0'),baseline.t[0],f.t[0]],['Residual degrees of freedom',baseline.df,f.df]);
    const interval=z=>{const w=t95(z.df)*z.se[0];return '('+fmt(z.coef[1]-w)+', '+fmt(z.coef[1]+w)+')';};
    pairs.push(['90% model-based interval for '+mi('β₁'),interval(baseline),interval(f)]);
   }
   if(key==='ads')pairs.push([mi('RSE/ȳ'),baseline.s/baseline.ys,f.s/f.ys]);
   if(key==='baseball')pairs.push([mi('F')+' for all six slopes',baseline.f,f.f],
    ['Reference degrees of freedom',baseline.k+', '+baseline.df,f.k+', '+f.df],
    [mi('t')+' for home-run slope '+mi('β₄'),baseline.t[3],f.t[3]],
    ['Adjusted '+mi('R²'),baseline.adj,f.adj]);
   el.querySelector('[data-fit]').innerHTML='<table aria-label="Baseline and current least-squares fit"><thead><tr><th scope="col">Quantity</th><th scope="col">Baseline</th><th scope="col">Current</th></tr></thead><tbody>'+
    pairs.map(([name,a,b])=>'<tr><th scope="row">'+name+'</th><td>'+(typeof a==='number'?fmt(a):a)+'</td><td>'+(typeof b==='number'?fmt(b):b)+'</td></tr>').join('')+'</tbody></table>'+
    (key==='study'?'<p class="muted">The interval illustrates the classical independent, normal, constant-variance model at fixed predictors. It is not new statistical evidence about students.</p>':'');
  }
  el.addEventListener('click',e=>{
   const b=e.target.closest('button');
   if(!b)return;
   if(b.hasAttribute('data-reset'))countBy[slug]=0;
   else if(b.hasAttribute('data-add'))countBy[slug]=Math.min(300,(countBy[slug]||0)+Number(b.dataset.add));
   else return;
   update();
  });
  update();
 }
 if(typeof window!=='undefined')window.mountOLSSampling=mount;
 if(typeof module!=='undefined') module.exports={fit, t95, choose, cases, sample};
})();
