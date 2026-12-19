import { useState } from 'react';
import { clearDiagnostics, readDiagnostics } from '../diagnostics';
import type { DiagnosticsRead } from '../diagnostics';

function read():DiagnosticsRead {try{return readDiagnostics(localStorage);}catch{return {status:'unavailable'};}}
export function DiagnosticsSettings({enabled,onChange}:{enabled:boolean;onChange:(enabled:boolean)=>void}) {
 const [report,setReport]=useState<DiagnosticsRead>(read);
 const [message,setMessage]=useState('');
 function clear(){
  let success=false;try{success=clearDiagnostics(localStorage);}catch{/* storage getter blocked */}
  if(success){setReport(read());setMessage('Local diagnostics cleared.');}else setMessage('Could not clear local diagnostics.');
 }
 return <section aria-labelledby="diagnostics-heading"><h3 id="diagnostics-heading">Local diagnostics</h3>
  <label><input type="checkbox" checked={enabled} onChange={e=>onChange(e.target.checked)}/> Collect local diagnostic counts for this session</label>
  <p>Off by default and reset to off on reload. Counts are stored only on this device; nothing is sent. No seeds, identifiers, timestamps, command details or error messages are recorded. Turning this off stops collection but does not erase existing counts.</p>
  {report.status==='ok'?<p>Commands: {report.data.commands} · Rejected: {report.data.rejected} · Runs started: {report.data.runsStarted} · Wins: {report.data.runsWon} · Player deaths: {report.data.playerDeaths}</p>:<p>{report.status==='corrupt'?'Existing diagnostics could not be read and will not be overwritten.':'Local diagnostics storage is unavailable.'}</p>}
  <button type="button" onClick={clear}>Clear local diagnostics</button>{message && <p role="status">{message}</p>}
 </section>;
}
