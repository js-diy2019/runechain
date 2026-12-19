// @vitest-environment jsdom
import {beforeEach,expect,it,vi} from 'vitest';
import {clearDiagnostics,DIAGNOSTICS_KEY,readDiagnostics,recordDiagnostics} from './diagnostics';

beforeEach(()=>{localStorage.clear();vi.restoreAllMocks();});
it('records only bounded aggregates and not event payloads',()=>{
 expect(recordDiagnostics(localStorage,[{type:'RUN_STARTED',seed:'private-seed'},{type:'COMMAND_REJECTED',command:'private-command',reason:'private-reason'}])).toBe(true);
 expect(readDiagnostics(localStorage)).toEqual({status:'ok',data:{version:1,commands:1,rejected:1,runsStarted:1,runsWon:0,playerDeaths:0}});
 const raw=localStorage.getItem(DIAGNOSTICS_KEY)!;expect(raw).not.toContain('private');
 recordDiagnostics(localStorage,[{type:'RUN_WON'},{type:'PLAYER_DIED'},{type:'PLAYER_DIED'}]);
 expect(readDiagnostics(localStorage)).toEqual({status:'ok',data:{version:1,commands:2,rejected:1,runsStarted:1,runsWon:1,playerDeaths:1}});
});
it('preserves corrupt, unknown, or future records until explicitly cleared',()=>{
 for(const raw of ['{','null',JSON.stringify({version:2,commands:1}),JSON.stringify({version:1,commands:1,rejected:0,runsStarted:0,runsWon:0,playerDeaths:0,seed:'sensitive'}),JSON.stringify({version:1,commands:-1,rejected:0,runsStarted:0,runsWon:0,playerDeaths:0})]){
  localStorage.setItem(DIAGNOSTICS_KEY,raw);expect(readDiagnostics(localStorage).status).toBe('corrupt');expect(recordDiagnostics(localStorage,[])).toBe(false);expect(localStorage.getItem(DIAGNOSTICS_KEY)).toBe(raw);
 }
 expect(clearDiagnostics(localStorage)).toBe(true);expect(readDiagnostics(localStorage)).toEqual({status:'ok',data:{version:1,commands:0,rejected:0,runsStarted:0,runsWon:0,playerDeaths:0}});
});
it('saturates counters instead of overflowing',()=>{
 localStorage.setItem(DIAGNOSTICS_KEY,JSON.stringify({version:1,commands:Number.MAX_SAFE_INTEGER,rejected:Number.MAX_SAFE_INTEGER,runsStarted:0,runsWon:0,playerDeaths:0}));
 expect(recordDiagnostics(localStorage,[{type:'COMMAND_REJECTED',command:'x',reason:'x'}])).toBe(true);expect(readDiagnostics(localStorage)).toMatchObject({status:'ok',data:{commands:Number.MAX_SAFE_INTEGER,rejected:Number.MAX_SAFE_INTEGER}});
});
it('handles storage failures without throwing or overwriting',()=>{
 const storage={getItem:()=>{throw new DOMException('blocked','SecurityError');},setItem:vi.fn(),removeItem:()=>{throw new Error('blocked');}} as unknown as Storage;
 expect(readDiagnostics(storage).status).toBe('unavailable');expect(recordDiagnostics(storage,[])).toBe(false);expect(storage.setItem).not.toHaveBeenCalled();expect(clearDiagnostics(storage)).toBe(false);
});
