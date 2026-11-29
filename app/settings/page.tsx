"use client";
import { useEffect, useRef, useState } from "react";
import AppNav from "@/components/AppNav";
import { PITCH_CLASSES, setSettings, useSettings } from "@/lib/settings";
import { downloadBackup, getSyncCode, httpCloud, importAll, exportAll, setSyncCode } from "@/lib/storage";
import { getSkill, levelProfile } from "@/lib/levels";
import { sargamName } from "@/lib/fingering";

export default function SettingsPage() {
  const cfg = useSettings();
  const file = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [cloud, setCloud] = useState<{ enabled: boolean; message?: string } | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [codeInput, setCodeInput] = useState("");
  const [skill, setSkill] = useState<string | null>(null);
  const [stored, setStored] = useState(0);
  useEffect(() => {
    httpCloud.status().then(setCloud);
    setCode(getSyncCode());
    setStored(Object.keys(exportAll().data).length);
    const s = getSkill();
    setSkill(s ? levelProfile(s).label : null);
  }, []);

  async function onImport(f: File) {
    try {
      const n = importAll(JSON.parse(await f.text()), "merge");
      setMsg(`Imported ${n} items. Your progress was merged.`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <main className="home">
      <AppNav />
      <h1 style={{ margin: "4px 0 14px" }}>Settings</h1>
      <div className="settings-grid">
        <div className="card">
          <span className="label">Note names</span>
          <div className="pills" role="radiogroup" aria-label="Note names">
            <button role="radio" aria-checked={!cfg.sargam} className={`pill ${!cfg.sargam ? "on" : ""}`} onClick={() => setSettings({ sargam: false })}>
              C D E (western)
            </button>
            <button role="radio" aria-checked={cfg.sargam} className={`pill ${cfg.sargam ? "on" : ""}`} onClick={() => setSettings({ sargam: true })}>
              Sa Re Ga (sargam)
            </button>
          </div>
          <label className="field" style={{ maxWidth: 320 }}>
            Sa (tonic)
            <select value={cfg.tonic ?? ""} onChange={(e) => setSettings({ tonic: e.target.value === "" ? null : Number(e.target.value) })}>
              <option value="">Each song&apos;s own key (recommended)</option>
              {PITCH_CLASSES.map((p, i) => (
                <option key={p} value={i}>
                  Sa = {p}
                </option>
              ))}
            </select>
          </label>
          <p className="muted">
            Example with Sa = {PITCH_CLASSES[cfg.tonic ?? 2]}: {[0, 2, 4, 5, 7, 9, 11, 12].map((i) => sargamName((cfg.tonic ?? 2) + i, cfg.tonic ?? 2)).join(" ")}. Komal notes show ♭ (Re♭), tivra Ma shows ♯.
          </p>
        </div>

        <div className="card">
          <span className="label">Backup &amp; move to another device</span>
          <p className="muted">Your progress, library, lessons and settings are stored on this device. Save a backup file and open it on another phone or computer.</p>
          <div className="row" style={{ flexWrap: "wrap" }}>
            <button className="btn btn-lime" onClick={downloadBackup}>
              ⬇ Export backup
            </button>
            <button className="btn" onClick={() => file.current?.click()}>
              ⬆ Import backup
            </button>
            <input ref={file} type="file" hidden accept="application/json,.json" onChange={(e) => e.target.files?.[0] && onImport(e.target.files[0])} />
          </div>
          <p className="muted">{stored} items stored · level: {skill ?? "not set"}</p>
        </div>

        <div className="card">
          <span className="label">Cloud save</span>
          {!cloud ? (
            <p className="muted">Checking…</p>
          ) : !cloud.enabled ? (
            <p className="muted">☁️ {cloud.message ?? "Cloud save isn't switched on yet."}</p>
          ) : (
            <>
              <p className="muted">Sync with a private code: no account needed. Anyone with the code can read your backup, so keep it secret.</p>
              {code ? (
                <p>
                  Your sync code: <b className="code">{code}</b>
                </p>
              ) : (
                <button className="btn" onClick={() => setCode(getSyncCode(true))}>
                  Create my sync code
                </button>
              )}
              {code && (
                <div className="row" style={{ flexWrap: "wrap" }}>
                  <button
                    className="btn btn-lime"
                    onClick={async () => {
                      try {
                        await httpCloud.push(code, exportAll());
                        setMsg("Saved to the cloud ✓");
                      } catch (e) {
                        setMsg(String(e instanceof Error ? e.message : e));
                      }
                    }}
                  >
                    ☁️⬆ Save now
                  </button>
                  <button
                    className="btn"
                    onClick={async () => {
                      try {
                        const b = await httpCloud.pull(code);
                        if (!b) return setMsg("Nothing saved for this code yet.");
                        setMsg(`Loaded ${importAll(b, "merge")} items from the cloud ✓`);
                      } catch (e) {
                        setMsg(String(e instanceof Error ? e.message : e));
                      }
                    }}
                  >
                    ☁️⬇ Load
                  </button>
                </div>
              )}
              <div className="row" style={{ marginTop: 10 }}>
                <input className="input" placeholder="Use a code from another device" value={codeInput} onChange={(e) => setCodeInput(e.target.value)} aria-label="Sync code" />
                <button
                  className="pill"
                  onClick={() => {
                    if (codeInput.trim().length >= 16) {
                      setSyncCode(codeInput);
                      setCode(getSyncCode());
                      setMsg("Code set. Press Load to fetch that device's data.");
                    }
                  }}
                >
                  Use code
                </button>
              </div>
            </>
          )}
        </div>
      </div>
      {msg && (
        <div className="card toast" role="status">
          {msg}
        </div>
      )}
    </main>
  );
}
