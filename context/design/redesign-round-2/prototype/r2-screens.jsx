function Tapering({ init }) {
  const [drug, setDrug] = React.useState(init.drug || '');
  const [dose, setDose] = React.useState(init.dose || '');
  const [shown, setShown] = React.useState(!!init.shown);
  const [loading, setLoading] = React.useState(!!init.loading);
  const [tried, setTried] = React.useState(!!init.err);
  const dErr = '', sErr = '';
  const submit = e => { e.preventDefault(); setTried(true); if (!drug || !dose) { setShown(false); return; } setLoading(true); tick(500, () => { setLoading(false); setShown(true); }); };
  const rows = shown && drug && dose ? (() => { const lower = DOSES[drug].filter(d => d <= +dose).reverse(); return { lower, end: lower.length * 4 + 1 }; })() : null;
  const showTable = loading || rows;
  return <>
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
              <option value="">Wybierz swoją dawkę…</option>{DOSES[drug].slice().reverse().map(d => <option key={d} value={d}>{mg(d)}</option>)}
            </select>
          </Field>}
          <Button type="submit" className="dz-btn" disabled={loading}>Pokaż harmonogram</Button>
        </form>
      </Card>
      <div aria-live="polite">
        {showTable && <table className="sched num" aria-busy={loading}>
          <thead><tr><th scope="col">Kiedy</th><th scope="col">Dawka</th></tr></thead>
          <tbody>{loading ? [0, 1, 2].map(i => <tr key={i}><th scope="row"><Sk w="80%" /></th><td><Sk w="70%" /></td></tr>)
            : <>{rows.lower.map((d, i) => <tr key={d}><th scope="row">Tygodnie {i * 4 + 1}–{i * 4 + 4}</th><td>{mg(d)}, raz w tygodniu</td></tr>)}<tr className="end"><th scope="row">Od tygodnia {rows.end}</th><td>Zakończ</td></tr></>}</tbody>
        </table>}
      </div>
      <a className="back" href="Dozelia Dashboard.html"><Ic n="back" s={20} />Wróć do panelu</a>
    </main>
  </>;
}

function Profile({ init, onNav }) {
  const [w, setW] = React.useState(init.w ?? '72'), [tw, setTw] = React.useState(init.tw ?? '65');
  const [diets, setDiets] = React.useState(init.diets || { 'Nietolerancja laktozy': false, 'Dieta wegetariańska': true, 'Dieta wegańska': false, 'Dieta bezglutenowa': false });
  const [doc, setDoc] = React.useState(!!init.doc);
  const [saving, setSaving] = React.useState(!!init.saving), [saved, setSaved] = React.useState(!!init.saved), [tried, setTried] = React.useState(!!init.err);
  const [dv, setDv] = React.useState(init.del === 'confirm' || init.del === 'failed' || init.del === 'deleting' ? 'DELETE' : ''), [pend, setPend] = React.useState(init.del === 'deleting'), [delErr, setDelErr] = React.useState(init.del === 'error' ? 'Wpisz DELETE, aby potwierdzić.' : init.del === 'failed' ? 'Nie udało się usunąć konta. Spróbuj ponownie.' : '');
  const chkW = (v, req) => { const s = String(v).trim().replace(',', '.'); if (!s) return req ? 'Podaj swoją wagę.' : ''; if (!/^\d{1,3}(\.\d)?$/.test(s)) return 'Podaj liczbę z co najwyżej jedną cyfrą po przecinku.'; return (+s < 30 || +s > 300) ? 'Podaj wartość od 30 do 300 kg.' : ''; };
  const wErr = tried ? chkW(w, true) : '', tErr = tried ? chkW(tw, false) : '';
  const save = e => { e.preventDefault(); setTried(true); setSaved(false); if (chkW(w, true) || chkW(tw, false)) return; setSaving(true); tick(800, () => { setSaving(false); setSaved(true); }); };
  const busy = saving || pend;
  return <>
    <main className="page">
      <h1>Profil</h1>
      <Card className="card-pad" aria-busy={saving}>
        <form onSubmit={save} noValidate style={{ display: 'grid', gap: 16 }}>
          <Field id="p-w" label="Waga (kg)" err={wErr}><input className="dz-in" inputMode="decimal" placeholder="np. 82,5" {...fieldProps('p-w', wErr)} value={w} disabled={busy} onChange={e => { setW(e.target.value); setSaved(false); }} /></Field>
          <Field id="p-tw" label="Waga docelowa (kg)" err={tErr}><input className="dz-in" inputMode="decimal" placeholder="np. 75" {...fieldProps('p-tw', tErr)} value={tw} disabled={busy} onChange={e => { setTw(e.target.value); setSaved(false); }} /></Field>
          <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'grid', gap: 8, minWidth: 0 }} disabled={busy}>
            <legend className="lbl" style={{ padding: 0, marginBottom: 8 }}>Wykluczenia dietetyczne</legend>
            {Object.keys(diets).map(k => <label key={k} className="chk"><input type="checkbox" checked={diets[k]} onChange={e => { setDiets({ ...diets, [k]: e.target.checked }); setSaved(false); }} />{k}</label>)}
          </fieldset>
          <label className="chk"><input type="checkbox" checked={doc} disabled={busy} onChange={e => { setDoc(e.target.checked); setSaved(false); }} /><span>Mój lekarz zalecił inne spożycie białka (na przykład z powodu choroby nerek)<small>Przechowujemy tę odpowiedź wyłącznie po to, aby ukryć cel białkowy. Możesz ją zmienić w dowolnym momencie.</small></span></label>
          <Button type="submit" className="dz-btn" disabled={busy}>{saving ? 'Zapisywanie...' : 'Zapisz profil'}</Button>
          <div role="status">{saved && !saving && <p className="nt s" style={{ fontWeight: 600 }}><Ic n="check" s={20} /><span>Profil został zaktualizowany.</span></p>}</div>
        </form>
      </Card>
      <section className="danger-zone" aria-labelledby="dz-h">
        <h2 id="dz-h"><Ic n="alert" s={22} />Strefa niebezpieczna</h2>
        <form noValidate style={{ display: 'grid', gap: 12 }} onSubmit={e => { e.preventDefault(); if (dv !== 'DELETE' || pend) return; setPend(true); tick(1000, () => onNav ? onNav('home', 'deleted') : setPend(false)); }}>
          <p className="sub">Trwale usuwa Twoje konto i wszystkie Twoje dane (profil, dziennik dawek). Tej operacji nie można cofnąć.</p>
          <Field id="p-del" label={<>Wpisz <span style={{ color: 'var(--destructive)', fontFamily: 'ui-monospace,Menlo,Consolas,monospace', fontWeight: 600 }}>DELETE</span>, aby potwierdzić</>} err={delErr}>
            <input className="dz-in" autoComplete="off" value={dv} disabled={saving} {...fieldProps('p-del', delErr)} onChange={e => { setDv(e.target.value); setDelErr(''); }} />
          </Field>
          <Button type="submit" className="dz-btn danger" disabled={dv !== 'DELETE' || pend || saving}><span className="btn-i"><Ic n="trash" s={20} />Usuń moje konto</span></Button>
        </form>
      </section>
    </main>
  </>;
}
function Pw({ id, label, placeholder, value, onChange, err, disabled, shown, setShown, ac, hint }) {
  return <Field id={id} label={label} err={err}>
    <div className="pw"><input className="dz-in" type={shown ? 'text' : 'password'} autoComplete={ac} placeholder={placeholder} value={value} disabled={disabled} onChange={e => onChange(e.target.value)} {...fieldProps(id, err)} />
      <button type="button" disabled={disabled} aria-pressed={shown} aria-controls={id} aria-label={shown ? 'Ukryj hasło' : 'Pokaż hasło'} style={{ display: 'grid', placeItems: 'center', minWidth: 44, minHeight: 44 }} onClick={() => setShown(!shown)}><Ic n={shown ? 'eyeoff' : 'eye'} s={20} /></button></div>{!err && hint && <p id={id + '-hint'} className="sub">{hint}</p>}
  </Field>;
}
function Auth({ mode, init, onNav }) {
  const reg = mode === 'register';
  const [email, setEmail] = React.useState(init.email ?? ''), [pw, setPw] = React.useState(init.pw ?? ''), [pw2, setPw2] = React.useState(init.pw2 ?? '');
  const [shown, setShown] = React.useState(!!init.shown), [loading, setLoading] = React.useState(!!init.loading), [tried, setTried] = React.useState(!!init.err), [server, setServer] = React.useState(!!init.server);
  const vE = v => !v.trim() ? 'Podaj adres e-mail.' : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? 'Podaj prawidłowy adres e-mail.' : '';
  const vP = v => !v ? 'Podaj hasło.' : (reg && v.length < 6 ? 'Hasło musi mieć co najmniej 6 znaków.' : '');
  const vP2 = v => !reg ? '' : !v ? 'Powtórz hasło.' : v !== pw ? 'Hasła nie są takie same.' : '';
  const eErr = tried ? vE(email) : '', pErr = tried ? vP(pw) : '', p2Err = tried ? vP2(pw2) : '';
  const hint = reg && !pErr && pw.length > 0 && pw.length < 6 ? 'Brakuje jeszcze ' + (6 - pw.length) + (6 - pw.length === 1 ? ' znaku' : ' znaków') : '';
  const submit = e => { e.preventDefault(); setTried(true); setServer(false); if (vE(email) || vP(pw) || vP2(pw2)) return; setLoading(true); tick(900, () => { setLoading(false); if (reg) onNav ? onNav('confirm') : setServer(true); else setServer(true); }); };
  return <>
    <main className="page narrow">
      <h1>{reg ? 'Rejestracja' : 'Logowanie'}</h1>
      {server && <Alert className="dz-notice bad" role="alert"><AlertDescription><span className="nt b"><Ic n="alert" /><div>{reg ? 'Coś poszło nie tak. Spróbuj ponownie.' : 'Nieprawidłowy adres e-mail lub hasło.'}</div></span></AlertDescription></Alert>}
      <Crd className="card-pad" aria-busy={loading}>
        <form onSubmit={submit} noValidate style={{ display: 'grid', gap: 16 }}>
          <Field id="a-email" label="E-mail" err={eErr}><input className="dz-in" type="email" autoComplete="email" placeholder="ty@example.com" value={email} disabled={loading} onChange={e => setEmail(e.target.value)} {...fieldProps('a-email', eErr)} /></Field>
          <Pw id="a-pw" label="Hasło" placeholder={reg ? 'Min. 6 znaków' : 'Twoje hasło'} value={pw} onChange={setPw} err={pErr} hint={hint} disabled={loading} shown={shown} setShown={setShown} ac={reg ? 'new-password' : 'current-password'} />
          {reg && <Pw id="a-pw2" label="Powtórz hasło" placeholder="Wpisz hasło ponownie" value={pw2} onChange={setPw2} err={p2Err} disabled={loading} shown={shown} setShown={setShown} ac="new-password" />}
          <Btn type="submit" className="dz-btn" disabled={loading}>{loading ? (reg ? 'Tworzenie konta...' : 'Logowanie...') : (reg ? 'Załóż konto' : 'Zaloguj się')}</Btn>
        </form>
      </Crd>
      <p style={{ textAlign: 'center' }}>{reg ? 'Masz już konto? ' : 'Nie masz konta? '}<a href="#" style={{ fontWeight: 600, display: 'inline-flex', minHeight: 44, alignItems: 'center' }} onClick={e => { e.preventDefault(); onNav && onNav(reg ? 'login' : 'register'); }}>{reg ? 'Zaloguj się' : 'Załóż konto'}</a></p>
    </main>
  </>;
}
Object.assign(window,{Tapering,Profile,Auth});
Object.assign(ICON, { mail: 'M4 6h16v12H4V6Zm0 1 8 6 8-6' });
function Confirm({ init, onNav }) {
  const dev = init && init.v === 'dev';
  const c = dev ? ['Rejestracja zakończona', 'Twoje konto zostało utworzone. Możesz się teraz zalogować.', 'Przejdź do logowania'] : ['Sprawdź swoją skrzynkę e-mail', 'Wysłaliśmy link potwierdzający na Twój adres e-mail. Kliknij go, aby aktywować konto.', 'Wróć do logowania'];
  return <main className="page narrow">
    <span aria-hidden="true" style={{ color: 'var(--primary)', display: 'block' }}><Ic n={dev ? 'check' : 'mail'} s={44} /></span>
    <h1>{c[0]}</h1>
    <Crd className="card-pad"><p>{c[1]}</p><Btn type="button" className="dz-btn" onClick={() => onNav && onNav('login')}>{c[2]}</Btn></Crd>
  </main>;
}
Object.assign(window, { Confirm });
Object.assign(ICON, { eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z', eyeoff: 'M3 3l18 18M10.6 6.2A9.8 9.8 0 0 1 12 6c6 0 10 6 10 6a17 17 0 0 1-3.2 3.8M6.5 7.6C3.9 9.2 2 12 2 12s4 7 10 7c1.6 0 3-.4 4.3-1M9.9 9.9a3 3 0 0 0 4.2 4.2', trend: 'M22 17l-8.5-8.5-5 5L2 7M16 17h6v-6' });
function Home({ init }) {
  const F = [['edit', 'Dziennik dawek', 'Zapisuj przyjmowane dawki leku.'], ['cal', 'Jadłospis na dany dzień cyklu', 'Plan posiłków dopasowany do dnia cyklu dawkowania, z uwzględnieniem celu białkowego.'], ['trend', 'Plan wyjścia z terapii', 'Zobacz harmonogram stopniowego zmniejszania dawki w ramach wyjścia z terapii.']];
  return <main className="page" style={{ maxWidth: 1000 }}>
    {init.deleted && <Alert className="dz-notice info" role="status"><AlertDescription><span className="nt i"><Ic n="info" /><div>Twoje konto zostało usunięte.</div></span></AlertDescription></Alert>}
    {init.nobackend && <Banner kind="warn" title="Aplikacja nie jest skonfigurowana" role="alert">Brak połączenia z serwerem. Logowanie i rejestracja są chwilowo niedostępne.</Banner>}
    <section className="hero"><h1>Dozelia</h1><p className="lead">Towarzysz terapii GLP-1: dziennik dawek, jadłospis dopasowany do dnia cyklu i plan wyjścia z terapii.</p>
      <div className="cta"><Btn type="button" variant="outline" className="dz-btn" disabled={!!init.nobackend}>Zaloguj się</Btn><Btn type="button" className="dz-btn" disabled={!!init.nobackend}>Załóż konto</Btn></div></section>
    <section className="feat" aria-label="Funkcje">{F.map(([i, t, d]) => <Crd key={t} className="card-pad"><span aria-hidden="true" style={{ color: 'var(--primary)' }}><Ic n={i} s={24} /></span><h2>{t}</h2><p className="sub">{d}</p></Crd>)}</section>
  </main>;
}
Object.assign(window, { Home });
