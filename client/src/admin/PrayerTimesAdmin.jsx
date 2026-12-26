import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Card } from '../ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '../ui/dialog';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

const DAY_OPTIONS = [
  { value: 'everyday', label: 'כל יום' },
  { value: 'weekdays', label: 'ראשון עד חמישי' },
  { value: 'sunday', label: 'ראשון' },
  { value: 'monday', label: 'שני' },
  { value: 'tuesday', label: 'שלישי' },
  { value: 'wednesday', label: 'רביעי' },
  { value: 'thursday', label: 'חמישי' },
  { value: 'friday', label: 'שישי' },
  { value: 'saturday', label: 'שבת' },
];

function getDaysLabel(days) {
  if (!days || days.length === 0) return 'כל יום';
  if (days.includes('everyday')) return 'כל יום';
  if (days.includes('weekdays') && days.length === 1) return 'ראשון עד חמישי';
  return days
    .map((d) => DAY_OPTIONS.find((o) => o.value === d)?.label || d)
    .join(', ');
}

const emptyPrayer = { name: '', time: '', notes: '', days: ['everyday'] };

export default function PrayerTimesAdmin({ api }) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingPrayer, setEditingPrayer] = useState(null);
  const [form, setForm] = useState(emptyPrayer);
  const queryClient = useQueryClient();

  const {
    data: prayers = [],
    error,
    isLoading,
  } = useQuery({
    queryKey: ['prayerTimes'],
    queryFn: api.list,
  });

  const sorted = [...prayers].sort((a, b) => a.time.localeCompare(b.time));

  const createMutation = useMutation({
    mutationFn: (data) => api.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['prayerTimes'] });
      closeDialog();
      toast.success('תפילה נוספה בהצלחה');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => api.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['prayerTimes'] });
      closeDialog();
      toast.success('תפילה עודכנה בהצלחה');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['prayerTimes'] });
      toast.success('תפילה נמחקה');
    },
  });

  const openCreate = () => {
    setEditingPrayer(null);
    setForm(emptyPrayer);
    setDialogOpen(true);
  };

  const openEdit = (prayer) => {
    setEditingPrayer(prayer);
    setForm({
      name: prayer.name || '',
      time: prayer.time || '',
      notes: prayer.notes || '',
      days:
        prayer.days ||
        (prayer.day_of_week ? [prayer.day_of_week] : ['everyday']),
    });
    setDialogOpen(true);
  };

  const toggleDay = (dayValue) => {
    const current = form.days || [];
    if (dayValue === 'everyday') {
      setForm({ ...form, days: ['everyday'] });
      return;
    }
    // Remove 'everyday' when selecting specific days
    let next = current.filter((d) => d !== 'everyday');
    if (next.includes(dayValue)) {
      next = next.filter((d) => d !== dayValue);
    } else {
      next = [...next, dayValue];
    }
    if (next.length === 0) next = ['everyday'];
    setForm({ ...form, days: next });
  };

  const closeDialog = () => {
    setDialogOpen(false);
    setEditingPrayer(null);
    setForm(emptyPrayer);
  };

  const handleSave = () => {
    if (!form.name.trim() || !form.time) {
      toast.error('נא למלא שם ושעה');
      return;
    }
    if (editingPrayer) {
      updateMutation.mutate({ id: editingPrayer.id, data: form });
    } else {
      createMutation.mutate(form);
    }
  };

  return (
    <div className="space-y-4" dir="rtl">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-heebo font-bold text-foreground">
          זמני תפילות
        </h2>
        <div className="flex gap-2">
          <Button size="sm" onClick={openCreate}>
            <Plus className="w-4 h-4 ml-1" /> הוסף תפילה
          </Button>
        </div>
      </div>

      {error ? (
        <p role="alert">טעינת הרשימה נכשלה. בדקו את החיבור לשרת.</p>
      ) : isLoading ? (
        <div className="flex justify-center py-10">
          <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <div className="space-y-2">
          {sorted.map((prayer) => (
            <Card key={prayer.id} className="p-3">
              <div className="flex items-center gap-3" dir="ltr">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="מחיקה"
                  disabled={deleteMutation.isPending}
                  onClick={() =>
                    window.confirm('למחוק את הרשומה?') &&
                    deleteMutation.mutate(prayer.id)
                  }
                >
                  <Trash2 className="w-4 h-4 text-destructive" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="עריכה"
                  onClick={() => openEdit(prayer)}
                >
                  <Pencil className="w-4 h-4" />
                </Button>
                <span className="font-heebo font-bold text-primary tabular-nums w-14 text-center">
                  {prayer.time}
                </span>
                <div className="flex-1 min-w-0 text-right">
                  <div className="flex flex-wrap items-center justify-end gap-2 break-all">
                    <span className="text-sm text-muted-foreground font-heebo">
                      {getDaysLabel(
                        prayer.days ||
                          (prayer.day_of_week ? [prayer.day_of_week] : []),
                      )}
                    </span>
                    <span className="font-heebo font-bold text-foreground">
                      {prayer.name}
                    </span>
                  </div>
                  {prayer.notes && (
                    <p className="text-xs text-muted-foreground font-heebo truncate text-right">
                      {prayer.notes}
                    </p>
                  )}
                </div>
              </div>
            </Card>
          ))}
          {sorted.length === 0 && (
            <p className="text-center text-muted-foreground py-10 font-heebo">
              אין זמני תפילות. לחץ על "הוסף תפילה" להוספה.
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
              {editingPrayer ? 'ערוך תפילה' : 'הוסף תפילה'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="font-heebo">שם התפילה</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="למשל: שחרית, מנחה, ערבית"
                className="font-heebo"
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
              <Label className="font-heebo mb-2 block">ימים</Label>
              <div className="grid grid-cols-3 gap-2">
                {DAY_OPTIONS.map((opt) => {
                  const selected = (form.days || []).includes(opt.value);
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => toggleDay(opt.value)}
                      className={`rounded-lg border px-3 py-2 text-sm font-heebo transition-colors text-center ${
                        selected
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-background border-border text-foreground hover:bg-muted'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <Label className="font-heebo">אולם</Label>
              <Input
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="שם האולם"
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
              {editingPrayer ? 'עדכן' : 'הוסף'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
