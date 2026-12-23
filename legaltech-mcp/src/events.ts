import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {root} from './store.ts';
import {parseEvents,searchEventsIn,getEventIn,type EventsDataset} from './events-core.ts';
export {eventFilterSchema,type EventRecord} from './events-core.ts';

let cached:EventsDataset|undefined;
export function loadEvents(){
  if(cached)return cached;
  const data=parseEvents(JSON.parse(readFileSync(resolve(root,'data/events.json'),'utf8')));
  for(const input of data.inputs){
    const hash=createHash('sha256').update(readFileSync(resolve(root,'data/event-source-reports',input.file))).digest('hex');
    if(hash!==input.sha256)throw new Error('Event input hash mismatch');
  }
  cached=data;return data;
}
export function searchEvents(input:unknown={}){return searchEventsIn(loadEvents(),input);}
export function getEvent(id:string){return getEventIn(loadEvents(),id);}
