import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Textarea } from '../ui/textarea';
import { Card } from '../ui/card';
import { Badge } from '../ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '../ui/dialog';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';

const emptyEvent = {
  name: '',
  date: '',
  time: '',
  description: '',
  image_url: '',
};

export default function EventsAdmin({ api }) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyEvent);
  const queryClient = useQueryClient();

  const {
    data: events = [],
    error,
    isLoading,
  } = useQuery({
    queryKey: ['events'],
    queryFn: api.list,
  });

  const sorted = [...events].sort(
    (a, b) => new Date(a.date) - new Date(b.date),
  );

  const createMutation = useMutation({
    mutationFn: (data) => api.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events'] });
      closeDialog();
      toast.success('אירוע נוסף בהצלחה');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => api.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events'] });
      closeDialog();
      toast.success('אירוע עודכן');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events'] });
      toast.success('אירוע נמחק');
    },
  });

  const openCreate = () => {
    setEditing(null);
    setForm(emptyEvent);
    setDialogOpen(true);
  };

  const openEdit = (event) => {
    setEditing(event);
    setForm({
      name: event.name || '',
      date: event.date || '',
      time: event.time || '',
      description: event.description || '',
      image_url: event.image_url || '',
    });
    setDialogOpen(true);
  };

  const closeDialog = () => {
    setDialogOpen(false);
    setEditing(null);
  };

  const handleSave = () => {
    if (!form.name.trim() || !form.date || !form.time) {
      toast.error('נא למלא שם, תאריך ושעה');
      return;
    }
    if (editing) {
      updateMutation.mutate({ id: editing.id, data: form });
    } else {
      createMutation.mutate(form);
    }
  };

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const isPast = (date) => new Date(date + 'T00:00:00') < today;

  return (
    <div className="space-y-4" dir="rtl">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-heebo font-bold text-foreground">
          אירועים
        </h2>
        <Button onClick={openCreate} size="sm" className="font-heebo">
          <Plus className="w-4 h-4 ml-1" />
          הוסף אירוע
        </Button>
      </div>

      {error ? (
        <p role="alert">טעינת הרשימה נכשלה. בדקו את החיבור לשרת.</p>
      ) : isLoading ? (
        <div className="flex justify-center py-10">
          <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <div className="space-y-2">
          {sorted.map((event) => (
            <Card
              key={event.id}
              className={`p-3 ${isPast(event.date) ? 'opacity-50' : ''}`}
            >
              <div className="flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-heebo font-bold text-foreground">
                      {event.name}
                    </span>
                    {isPast(event.date) && (
                      <Badge variant="secondary" className="text-xs font-heebo">
                        עבר
                      </Badge>
                    )}
                  </div>
                  {event.description && (
                    <p className="text-xs text-muted-foreground font-heebo truncate">
                      {event.description}
                    </p>
                  )}
                </div>
                <div className="text-left shrink-0">
                  {event.time && (
                    <span
                      className="font-heebo font-bold text-primary tabular-nums"
                      dir="ltr"
                    >
                      {event.time}
                    </span>
                  )}
                  <p className="text-xs text-muted-foreground" dir="ltr">
                    {format(new Date(event.date + 'T00:00:00'), 'dd/MM/yyyy')}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="עריכה"
                  onClick={() => openEdit(event)}
                >
                  <Pencil className="w-4 h-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="מחיקה"
                  disabled={deleteMutation.isPending}
                  onClick={() =>
                    window.confirm('למחוק את הרשומה?') &&
                    deleteMutation.mutate(event.id)
                  }
                >
                  <Trash2 className="w-4 h-4 text-destructive" />
                </Button>
              </div>
            </Card>
          ))}
          {sorted.length === 0 && (
            <p className="text-center text-muted-foreground py-10 font-heebo">
              אין אירועים. לחץ על "הוסף אירוע" להוספה.
            </p>
          )}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent
          aria-describedby={undefined}
          dir="rtl"
          className="font-heebo max-h-[92dvh] overflow-auto w-[95vw]"
        >
          <DialogHeader>
            <DialogTitle className="font-heebo">
              {editing ? 'ערוך אירוע' : 'הוסף אירוע'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="font-heebo">שם האירוע</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="font-heebo"
              />
            </div>
            <div>
              <Label className="font-heebo">תאריך</Label>
              <Input
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                dir="ltr"
              />
            </div>
            <div>
              <Label className="font-heebo">שעה</Label>
              <Input
                type="time"
                value={form.time}
                onChange={(e) => setForm({ ...form, time: e.target.value })}
                dir="ltr"
              />
            </div>
            <div>
              <Label className="font-heebo">תיאור</Label>
              <Textarea
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                className="font-heebo"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={closeDialog}
              className="font-heebo"
            >
              ביטול
            </Button>
            <Button
              disabled={createMutation.isPending || updateMutation.isPending}
              onClick={handleSave}
              className="font-heebo"
            >
              {editing ? 'עדכן' : 'הוסף'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
