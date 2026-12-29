import React,{useState} from 'react';
import {useQuery,useMutation,useQueryClient} from '@tanstack/react-query';
import {Check,X,Inbox} from 'lucide-react';
import {toast} from 'sonner';
import {Card} from '../ui/card';
import {Button} from '../ui/button';
import {Label} from '../ui/label';
import {Textarea} from '../ui/textarea';
import {Badge} from '../ui/badge';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogFooter} from '../ui/dialog';
import {requestJson} from '../sprint3Api';

const path='/api/admin/community/requests';
const labels={pending:'ממתינה לאישור',approved:'אושרה',rejected:'נדחתה'};
export default function CommunityQueue({server}){
  const queryClient=useQueryClient();
  const [filter,setFilter]=useState('pending');
  const [rejecting,setRejecting]=useState(null);
  const [reason,setReason]=useState('');
  const query=useQuery({queryKey:['community'],queryFn:()=>requestJson(server,path),refetchInterval:5000});
  const mutation=useMutation({
    mutationFn:({id,decision,reason=''})=>requestJson(server,path+'/'+id,'PUT',{decision,reason}),
    onSuccess:(_,values)=>{
      queryClient.invalidateQueries({queryKey:['community']});
      setRejecting(null);setReason('');
      toast.success(values.decision==='approved'?'הבקשה אושרה ופורסמה בלוח':'הבקשה נדחתה');
    },
    onError:e=>{queryClient.invalidateQueries({queryKey:['community']});toast.error(e.message);}
  });
  const rows=query.data||[];
  const visible=rows.filter(r=>filter==='all'||r.status===filter);
  return <section className="space-y-4" dir="rtl">
    <div className="flex flex-wrap gap-2 items-center justify-between">
      <h2 className="text-xl font-heebo font-bold">בקשות מתפללים</h2>
      <a className="text-primary text-sm" href="/request" target="_blank" rel="noreferrer">פתיחת הטופס הציבורי</a>
    </div>
    <div className="flex flex-wrap gap-2">
      {['pending','approved','rejected','all'].map(key=><Button key={key} variant={filter===key?'default':'outline'}
        size="sm" aria-pressed={filter===key} onClick={()=>setFilter(key)}>
        {key==='all'?'הכול':labels[key]}{key==='pending'?' ('+rows.filter(r=>r.status==='pending').length+')':''}
      </Button>)}
    </div>
    {query.isLoading?<p>טוען בקשות…</p>:query.isError?<p role="alert">טעינת תור הבקשות נכשלה</p>:
      visible.length===0?<div className="text-center text-muted-foreground py-10"><Inbox className="mx-auto mb-2"/>אין בקשות להצגה</div>:
      <div className="space-y-2">{visible.map(row=><Card key={row.id} className="p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0 break-words"><h3 className="font-bold">{row.name}</h3>
            <p className="text-sm text-muted-foreground">מאת: {row.requester_name||'לא צוין'}</p></div>
          <Badge variant="secondary">{labels[row.status]}</Badge>
        </div>
        <p dir="ltr" className="text-right font-medium text-primary">{row.event_date.split('-').reverse().join('/')} · {row.starts_at.slice(0,5)}</p>
        {row.description && <p className="break-words">{row.description}</p>}
        {row.rejection_reason && <p className="text-red-700 break-words">סיבת הדחייה: {row.rejection_reason}</p>}
        {row.status==='pending' && <div className="flex gap-2 flex-wrap">
          <Button disabled={mutation.isPending} onClick={()=>window.confirm('לאשר ולפרסם את האירוע בלוח?')&&mutation.mutate({id:row.id,decision:'approved'})}><Check size={16} className="ml-1"/>אישור ופרסום</Button>
          <Button variant="outline" disabled={mutation.isPending} onClick={()=>{setRejecting(row);setReason('')}}><X size={16} className="ml-1"/>דחייה</Button>
        </div>}
      </Card>)}</div>}
    <Dialog open={!!rejecting} onOpenChange={open=>{if(!open&&!mutation.isPending)setRejecting(null)}}>
      <DialogContent dir="rtl" aria-describedby={undefined} className="font-heebo w-[95vw]">
        <DialogHeader><DialogTitle>דחיית בקשה</DialogTitle></DialogHeader>
        <Label htmlFor="reject-reason">סיבת הדחייה (חובה)</Label>
        <Textarea id="reject-reason" maxLength={500} value={reason} onChange={e=>setReason(e.target.value)}/>
        <p className="text-sm text-muted-foreground">הסיבה תוצג למתפלל בקישור המעקב הפרטי.</p>
        <DialogFooter><Button variant="outline" onClick={()=>setRejecting(null)} disabled={mutation.isPending}>ביטול</Button>
          <Button disabled={!reason.trim()||mutation.isPending} onClick={()=>mutation.mutate({id:rejecting.id,decision:'rejected',reason})}>אישור דחייה</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </section>;
}
