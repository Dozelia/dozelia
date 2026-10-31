function R2Shared({init}){
  const s=init.s||'valid',[ld,setLd]=React.useState(s==='loading');
  const top=null;
  const msg={gone:['info','Nie znaleziono podsumowania','Ten link jest nieprawidłowy albo przestał być ważny.','info'],'429':['clock','Zbyt wiele zapytań','Odczekaj minutę i otwórz link ponownie.','warn'],'503':['alert','Podsumowanie terapii pacjenta','Usługa jest chwilowo niedostępna. Spróbuj ponownie później.','bad']}[s];
  if(msg)return<main className="sh" id="main" style={{maxWidth:560}}>{top}<h1>{msg[1]}</h1>
    <Alert className={'dz-notice '+msg[3]} role={s==='gone'?undefined:'alert'}><AlertDescription><span className={'nt'+(msg[3]==='bad'?' b':msg[3]==='info'?' i':'')}><Ic n={msg[0]}/><div>{msg[2]}</div></span></AlertDescription></Alert></main>;
  return<main className="sh" id="main">{top}
    <h1>Podsumowanie terapii pacjenta</h1>
    <div className="sh-meta" style={{display:"flex",flexWrap:"wrap",gap:12,alignItems:"center",justifyContent:"space-between"}}><dl className="kvl num"><dt>Link ważny do</dt><dd>{hm(new Date(2026,9,31+7,10,42))}</dd><dt>Wygenerowano</dt><dd>{dLong(NOW)}</dd></dl><Button type="button" variant="outline" className="dz-btn sm noprint" onClick={()=>window.print()}><span className="btn-i"><Ic n="print" s={20}/>Drukuj</span></Button></div>
    <R2Disclaimer/>
    {ld?<Card className="card-pad" aria-busy="true"><h2><Sk w="30%"/></h2><R2Sk rows={5}/></Card>:<R2Sections v="shared"/>}
  </main>;
}
Object.assign(window,{R2Shared});
