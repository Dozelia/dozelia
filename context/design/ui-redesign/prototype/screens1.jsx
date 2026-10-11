const Banner = ({ kind, title, children, role }) => {
  const k = { warn: ['warn', 'alert', ''], bad: ['bad', 'alert', 'b'], info: ['info', 'info', 'i'], ok: ['ok', 'check', 's'] }[kind];
  return <Alert className={'dz-notice ' + k[0]} role={role}><AlertDescription><span className={'nt ' + k[2]}><Ic n={k[1]} /><div><b>{title}</b>{children}</div></span></AlertDescription></Alert>;
};
const Field = ({ id, label, err, children }) => <div className="field"><label className="lbl" htmlFor={id}>{label}</label>{children}{err && <p id={id + '-err'} className="err"><Ic n="alert" s={20} />{err}</p>}</div>;
const fieldProps = (id, err) => ({ id, 'aria-invalid': !!err, 'aria-describedby': err ? id + '-err' : undefined });
const tick = (ms, fn) => setTimeout(fn, ms);
const DOSES = { Ozempic: [0.25, 0.5, 1, 2], Mounjaro: [2.5, 5, 7.5, 10, 12.5, 15], Wegovy: [0.25, 0.5, 1, 1.7, 2.4] };
const mg = n => n.toLocaleString('pl-PL') + ' mg';

function Tapering({ init }) {
  const [drug, setDrug] = React.useState(init.drug || '');
  const [dose, setDose] = React.useState(init.dose || '');
  const [shown, setShown] = React.useState(!!init.shown);
  const [loading, setLoading] = React.useState(!!init.loading);
  const [tried, setTried] = React.useState(!!init.err);
  const dErr = tried && !drug ? 'Wybierz lek.' : '', sErr = tried && drug && !dose ? 'Wybierz dawkę.' : '';
  const submit = e => { e.preventDefault(); setTried(true); if (!drug || !dose) { setShown(false); return; } setLoading(true); tick(500, () => { setLoading(false); setShown(true); }); };
  const rows = shown && drug && dose ? (() => { const lower = DOSES[drug].filter(d => d < +dose).reverse(); return { lower, end: lower.length * 4 + 1 }; })() : null;
  const showTable = loading || rows;
  return <>
    <Header current="Plan zmniejszania dawki" />
    <main className="page">
      <h1>Plan zakończenia terapii</h1>
      <Banner kind="warn" title="Tylko informacyjnie — to nie jest porada medyczna.">To przykładowy harmonogram, który nie został potwierdzony przez lekarza. Każdą zmianę dawki uzgadniaj z lekarzem, który przepisał lek.</Banner>
      <Card className="card-pad" aria-busy={loading}>
        <form onSubmit={submit} noValidate style={{ display: 'grid', gap: 16 }}>
          <Field id="t-drug" label="Lek" err={dErr}>
            <select className="dz-in" {...fieldProps('t-drug', dErr)} value={drug} disabled={loading} onChange={e => { setDrug(e.target.value); setDose(''); setShown(false); setTried(false); }}>
              <option value="">Wybierz swój lek…</option>{Object.keys(DOSES).map(d => <option key={d}>{d}</option>)}
            </select>
          </Field>
          {drug && <Field id="t-dose" label={`Aktualna dawka ${drug} (tygodniowa)`} err={sErr}>
            <select className="dz-in num" {...fieldProps('t-dose', sErr)} value={dose} disabled={loading} onChange={e => { setDose(e.target.value); setShown(false); setTried(false); }}>
              <option value="">Wybierz swoją dawkę…</option>{DOSES[drug].map(d => <option key={d} value={d}>{mg(d)}</option>)}
            </select>
          </Field>}
          <Button type="submit" className="dz-btn" disabled={loading}>Pokaż harmonogram</Button>
        </form>
      </Card>
      <div aria-live="polite">
        {!showTable && <div className="empty"><h3>Brak harmonogramu</h3><p className="sub">{drug ? 'Wybierz dawkę, aby zobaczyć harmonogram.' : 'Wybierz lek i dawkę, aby zobaczyć harmonogram.'}</p></div>}
        {showTable && <table className="sched num" aria-busy={loading}>
          <caption className="sr">Harmonogram zmniejszania dawki</caption>
          <thead><tr><th scope="col">Kiedy</th><th scope="col">Dawka</th></tr></thead>
          <tbody>{loading ? [0, 1, 2].map(i => <tr key={i}><th scope="row"><Sk w="80%" /></th><td><Sk w="70%" /></td></tr>)
            : <>{rows.lower.map((d, i) => <tr key={d}><th scope="row">Tygodnie {i * 4 + 1}–{i * 4 + 4}</th><td>{mg(d)}, raz w tygodniu</td></tr>)}<tr className="end"><th scope="row">Od tygodnia {rows.end}</th><td>Zakończ</td></tr></>}</tbody>
        </table>}
      </div>
      <a className="back" href="Dozelia Dashboard.html"><Ic n="back" s={20} />Wróć do panelu</a>
    </main>
  </>;
}

const num = s => { const n = parseFloat(String(s).replace(',', '.')); return isFinite(n) ? n : NaN; };
function Profile({ init, onNav }) {
  const [w, setW] = React.useState(init.w ?? '72'), [tw, setTw] = React.useState(init.tw ?? '65');
  const [diets, setDiets] = React.useState(init.diets || { 'Dieta bezglutenowa': false, 'Dieta wegańska': false, 'Dieta wegetariańska': true, 'Nietolerancja laktozy': false });
  const [doc, setDoc] = React.useState(!!init.doc);
  const [saving, setSaving] = React.useState(!!init.saving), [saved, setSaved] = React.useState(!!init.saved), [tried, setTried] = React.useState(!!init.err);
  const [del, setDel] = React.useState(init.del || 'idle'); // idle | confirm | deleting | error
  const bad = v => { const n = num(v); return !(n >= 20 && n <= 400); };
  const wErr = tried && bad(w) ? 'Podaj masę ciała w kg, np. 75.' : '', tErr = tried && bad(tw) ? 'Podaj wagę docelową w kg, np. 82,5.' : '';
  const save = e => { e.preventDefault(); setTried(true); setSaved(false); if (bad(w) || bad(tw)) return; setSaving(true); tick(800, () => { setSaving(false); setSaved(true); }); };
  const busy = saving || del === 'deleting';
  const doDelete = () => { setDel('deleting'); tick(1000, () => onNav ? onNav('home', 'deleted') : setDel('error')); };
  return <>
    <Header current="Profil" />
    <main className="page">
      <h1>Profil</h1>
      <Card className="card-pad" aria-busy={saving}>
        <form onSubmit={save} noValidate style={{ display: 'grid', gap: 16 }}>
          <Field id="p-w" label="Waga (kg)" err={wErr}><input className="dz-in" inputMode="decimal" placeholder="np. 75" {...fieldProps('p-w', wErr)} value={w} disabled={busy} onChange={e => { setW(e.target.value); setSaved(false); }} /></Field>
          <Field id="p-tw" label="Waga docelowa (kg)" err={tErr}><input className="dz-in" inputMode="decimal" placeholder="np. 82,5" {...fieldProps('p-tw', tErr)} value={tw} disabled={busy} onChange={e => { setTw(e.target.value); setSaved(false); }} /></Field>
          <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'grid', gap: 8, minWidth: 0 }} disabled={busy}>
            <legend className="lbl" style={{ padding: 0, marginBottom: 8 }}>Wykluczenia dietetyczne</legend>
            {Object.keys(diets).map(k => <label key={k} className="chk"><input type="checkbox" checked={diets[k]} onChange={e => { setDiets({ ...diets, [k]: e.target.checked }); setSaved(false); }} />{k}</label>)}
          </fieldset>
          <label className="chk"><input type="checkbox" checked={doc} disabled={busy} onChange={e => { setDoc(e.target.checked); setSaved(false); }} /><span>Mój lekarz zalecił inną ilość białka<small>Gdy zaznaczysz, nie pokażemy dziennego celu białkowego ani listy posiłków.</small></span></label>
          <Button type="submit" className="dz-btn" disabled={busy}>{saving ? 'Zapisywanie...' : 'Zapisz'}</Button>
          <div role="status">{saved && !saving && <p className="nt s" style={{ fontWeight: 600 }}><Ic n="check" s={20} /><span>Zapisano zmiany.</span></p>}</div>
        </form>
      </Card>
      <section className="danger-zone" aria-labelledby="dz-h">
        <h2 id="dz-h"><Ic n="alert" s={22} />Strefa niebezpieczna</h2>
        <p>Usunięcie konta jest trwałe. Wszystkie Twoje dawki i ustawienia zostaną skasowane.</p>
        {del === 'idle' && <Button type="button" className="dz-btn danger-o" disabled={saving} onClick={() => setDel('confirm')}>Usuń konto</Button>}
        {del !== 'idle' && <div className="confirm" role="group" aria-labelledby="cf-h">
          <p id="cf-h" style={{ fontWeight: 700 }}>Czy na pewno chcesz usunąć konto? Tej operacji nie można cofnąć.</p>
          {del === 'error' && <Banner kind="bad" title="Błąd" role="alert">Nie udało się usunąć konta. Spróbuj ponownie.</Banner>}
          <div className="btns row2">
            <Button type="button" className="dz-btn danger" disabled={del === 'deleting'} onClick={doDelete}>{del === 'deleting' ? 'Usuwanie konta...' : 'Tak, usuń konto'}</Button>
            <Button type="button" variant="outline" className="dz-btn" disabled={del === 'deleting'} onClick={() => setDel('idle')}>Anuluj</Button>
          </div>
        </div>}
      </section>
    </main>
  </>;
}
Object.assign(window, { Tapering, Profile, Banner, Field, fieldProps, tick });
