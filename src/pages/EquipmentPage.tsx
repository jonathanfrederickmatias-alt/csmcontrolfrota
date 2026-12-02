import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { DBEquipment } from "@/lib/supabase-types";
import { Plus, Trash2, Truck, Loader2, Pencil, Printer, Power } from "lucide-react";
import { toggledEquipmentStatus } from "@/lib/equipment-activity";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import NewAssetWizard from "@/components/NewAssetWizard";

type EqType = 'machine' | 'truck' | 'combo';
type OwnershipType = 'own' | 'third_party';

const emptyForm = { name: '', type: 'machine' as EqType, plate: '', model: '', brand: '', costCenter: '', fuelCapacity: '', currentFuel: '', hourMeter: '', year: '', chassis: '', obraId: '' };

export default function EquipmentPage() {
  const [equipments, setEquipments] = useState<DBEquipment[]>([]);
  const [obras, setObras] = useState<{ id: string; name: string }[]>([]);
  const [insuranceRecords, setInsuranceRecords] = useState<{ id: string; equipment_ids: string[]; insurance_company: string; end_date: string }[]>([]);
  const [blockedIds, setBlockedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [obraFilter, setObraFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [changingActivity, setChangingActivity] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [selectedEq, setSelectedEq] = useState<DBEquipment | null>(null);
  const [wizardEq, setWizardEq] = useState<DBEquipment | null>(null);
  const [activeTab, setActiveTab] = useState<OwnershipType>('own');

  const fetchData = async () => {
    const [{ data: eqs }, { data: obs }, { data: urgent }, { data: ins }] = await Promise.all([
      supabase.from('equipments').select('*').order('created_at'),
      supabase.from('obras').select('id, name').order('name'),
      supabase.from('work_orders')
        .select('equipment_id')
        .in('status', ['open', 'in_progress'])
        .ilike('priority', 'urgent'),
      supabase.from('insurance_records')
        .select('id, equipment_ids, insurance_company, end_date')
        .order('end_date', { ascending: false }),
    ]);
    setEquipments((eqs || []) as DBEquipment[]);
    setObras((obs || []) as { id: string; name: string }[]);
    setBlockedIds(new Set((urgent || []).map((w: any) => w.equipment_id).filter(Boolean)));
    setInsuranceRecords(((ins || []) as any[]).map(r => ({
      ...r,
      equipment_ids: Array.isArray(r.equipment_ids) ? (r.equipment_ids as string[]) : [],
    })));
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, []);

  const obraNameById = (id?: string) => (id ? obras.find(o => o.id === id)?.name : undefined);

  const fmtDate = (d?: string | null) => (d ? d.split('-').reverse().join('/') : '');
  const insuranceFor = (id: string) => insuranceRecords.find(r => r.equipment_ids.includes(id));

  const filteredEquipments = equipments
    .filter(eq => (eq.ownership || 'own') === activeTab)
    .filter(eq => obraFilter === 'all' || (obraFilter === 'none' ? !eq.obra_id : eq.obra_id === obraFilter))
    .filter(eq => typeFilter === 'all' || eq.type === typeFilter)
    .filter(eq => !search || eq.name.toLowerCase().includes(search.toLowerCase()) || eq.plate?.toLowerCase().includes(search.toLowerCase()));

  const openNew = () => {
    setEditingId(null);
    setForm(emptyForm);
    setOpen(true);
  };

  const openEdit = (eq: DBEquipment) => {
    setEditingId(eq.id);
    setForm({
      name: eq.name,
      type: eq.type,
      plate: eq.plate || '',
      model: eq.model || '',
      brand: eq.brand || '',
      costCenter: eq.cost_center || '',
      fuelCapacity: eq.fuel_capacity?.toString() || '',
      currentFuel: eq.current_fuel?.toString() || '',
      hourMeter: eq.current_hour_meter?.toString() || '0',
      year: eq.year?.toString() || '',
      chassis: eq.chassis || '',
      obraId: eq.obra_id || '',
    });
    setOpen(true);
    setSelectedEq(null);
  };

  const handleSave = async () => {
    setSaving(true);
    if (editingId) {
      const { error } = await supabase.from('equipments').update({
        name: form.name,
        type: form.type,
        plate: form.plate || null,
        model: form.model || null,
        brand: form.brand || null,
        cost_center: form.costCenter || null,
        current_hour_meter: form.hourMeter ? Number(form.hourMeter) : 0,
        fuel_capacity: form.fuelCapacity ? Number(form.fuelCapacity) : null,
        current_fuel: form.currentFuel ? Number(form.currentFuel) : 0,
        year: form.year ? Number(form.year) : null,
        chassis: form.chassis || null,
        obra_id: form.obraId || null,
      }).eq('id', editingId);
      if (error) toast.error("Erro ao atualizar");
      else toast.success("Equipamento atualizado!");
    } else {
      const { getMyTenantId } = await import('@/lib/tenant');
      const tenant_id = await getMyTenantId();
      const { data: created, error } = await supabase.from('equipments').insert([{
        tenant_id,
        name: form.name,
        type: form.type,
        plate: form.plate || null,
        model: form.model || null,
        brand: form.brand || null,
        cost_center: form.costCenter || null,
        current_hour_meter: 0,
        fuel_capacity: form.fuelCapacity ? Number(form.fuelCapacity) : null,
        current_fuel: form.currentFuel ? Number(form.currentFuel) : 0,
        year: form.year ? Number(form.year) : null,
        chassis: form.chassis || null,
        obra_id: form.obraId || null,
        status: 'active',
        ownership: activeTab,
      }]).select().single();
      if (error) toast.error("Erro ao criar");
      else {
        toast.success("Equipamento criado!");
        if (created) setWizardEq(created as DBEquipment);
      }
    }
    setSaving(false);
    setOpen(false);
    setForm(emptyForm);
    setEditingId(null);
    fetchData();
  };

  const handleToggleActivity = async (eq: DBEquipment) => {
    setChangingActivity(true);
    try {
      const { data: urgentOrders, error: urgentError } = await supabase.from('work_orders')
        .select('id').eq('equipment_id', eq.id).in('status', ['open', 'in_progress']).ilike('priority', 'urgent').limit(1);
      if (urgentError) throw urgentError;
      const status = toggledEquipmentStatus(eq.status, Boolean(urgentOrders?.length));
      const { data, error } = await supabase.from('equipments').update({ status }).eq('id', eq.id).select().single();
      if (error) throw error;
      setSelectedEq(data as DBEquipment);
      setEquipments(current => current.map(item => item.id === eq.id ? data as DBEquipment : item));
      toast.success(status === 'inactive' ? 'Ativo desativado. Histórico preservado.' : 'Ativo reativado.');
    } catch {
      toast.error('Não foi possível alterar a situação do ativo. Tente novamente.');
    } finally {
      setChangingActivity(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Excluir este equipamento? Histórico de manutenção e OS serão mantidos sem vínculo.")) return;
    const { error } = await supabase.from('equipments').delete().eq('id', id);
    if (error) {
      toast.error(`Erro ao excluir: ${error.message}`);
      return;
    }
    setSelectedEq(null);
    toast.success("Equipamento excluído");
    fetchData();
  };

  const handlePrint = () => {
    const title = activeTab === 'own' ? 'Equipamentos Próprios' : 'Equipamentos Terceiros';
    const rows = filteredEquipments.map(eq => {
      const blocked = blockedIds.has(eq.id);
      const ins = insuranceFor(eq.id);
      const releaseBadge = eq.status === 'inactive'
        ? '<span>DESATIVADO</span>'
        : blocked
        ? '<span style="color:#b91c1c;font-weight:700">NÃO LIBERADO</span>'
        : '<span style="color:#15803d;font-weight:700">LIBERADO</span>';
      const insuranceCell = ins
        ? `${ins.insurance_company}${ins.end_date ? ` (até ${fmtDate(ins.end_date)})` : ''}`
        : '<span style="color:#b45309">Sem seguro</span>';
      return `
      <tr>
        <td>${eq.name}</td>
        <td>${typeLabels[eq.type] || eq.type}</td>
        <td>${eq.plate || '-'}</td>
        <td>${eq.brand || '-'}</td>
        <td>${eq.model || '-'}</td>
        <td>${eq.year || '-'}</td>
        <td>${eq.chassis || '-'}</td>
        <td>${eq.cost_center || '-'}</td>
        <td>${obraNameById(eq.obra_id) || '-'}</td>
        <td>${insuranceCell}</td>
        <td style="text-align:right">${eq.current_hour_meter}h</td>
        <td>${releaseBadge}</td>
      </tr>`;
    }).join('');
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title>
      <style>
        body{font-family:Arial,sans-serif;padding:20px;color:#111}
        h1{font-size:18px;margin:0 0 4px}
        .sub{font-size:11px;color:#555;margin-bottom:16px}
        table{width:100%;border-collapse:collapse;font-size:11px}
        th,td{border:1px solid #ccc;padding:6px 8px;text-align:left}
        th{background:#f1f5f9}
        tr:nth-child(even) td{background:#fafafa}
        @page{size:A4 landscape;margin:12mm}
      </style></head><body>
      <h1>CSMCONTROLFROTA — ${title}</h1>
      <div class="sub">Gerado em ${new Date().toLocaleString('pt-BR')} · Total: ${filteredEquipments.length}</div>
      <table>
        <thead><tr>
          <th>Nome</th><th>Tipo</th><th>Placa/Série</th><th>Marca</th><th>Modelo</th>
          <th>Ano</th><th>Chassi</th><th>C. Custo</th><th>Obra</th><th>Seguro (Seguradora)</th><th>Horímetro</th><th>Liberação</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <script>window.onload=()=>{window.print();}<\/script>
      </body></html>`;
    const w = window.open('', '_blank');
    if (!w) { toast.error('Permita pop-ups para imprimir'); return; }
    w.document.write(html);
    w.document.close();
  };


  const typeLabels: Record<string, string> = { machine: 'Máquina', truck: 'Caminhão', combo: 'Comboio' };
  const statusLabels: Record<string, string> = { active: 'Ativo', maintenance: 'Não Liberado (OS Urgente)', inactive: 'Desativado' };
  const statusColors: Record<string, string> = { active: 'bg-green-500/10 text-green-500', maintenance: 'bg-red-500/10 text-red-600', inactive: 'bg-red-500/10 text-red-500' };

  const tabLabel = activeTab === 'own' ? 'Equipamento' : 'Equipamento Terceiro';

  const renderEquipmentGrid = (eqs: DBEquipment[]) => (
    eqs.length === 0 ? (
      <div className="glass-card rounded-xl p-12 text-center">
        <Truck className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
        <p className="text-muted-foreground">Nenhum equipamento cadastrado.</p>
      </div>
    ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {eqs.map(eq => (
          <div
            key={eq.id}
            onClick={() => setSelectedEq(eq)}
            className="glass-card rounded-xl p-5 hover:border-primary/30 transition-all group cursor-pointer"
          >
            <div className="flex items-start justify-between mb-3">
              <div>
                <h3 className="font-bold text-foreground">{eq.name}</h3>
                <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary font-medium">{typeLabels[eq.type]}</span>
              </div>
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColors[eq.status] || ''}`}>
                {statusLabels[eq.status] || eq.status}
              </span>
            </div>
            <div className="mt-2">
              {eq.status === 'inactive' ? (
                <span className="text-xs font-medium text-muted-foreground">Desativado</span>
              ) : blockedIds.has(eq.id) ? (
                <span className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded-full bg-red-500/15 text-red-600 font-bold border border-red-500/30">
                  ✕ Não Liberado
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded-full bg-green-500/15 text-green-600 font-bold border border-green-500/30">
                  ✓ Liberado
                </span>
              )}
            </div>
            {eq.plate && <p className="text-xs text-muted-foreground">Placa/Série: {eq.plate}</p>}
            {eq.model && <p className="text-xs text-muted-foreground">Modelo: {eq.model}</p>}
            {eq.brand && <p className="text-xs text-muted-foreground">Marca: {eq.brand}</p>}
            {eq.chassis && <p className="text-xs text-muted-foreground">Chassi: {eq.chassis}</p>}
            {eq.year && <p className="text-xs text-muted-foreground">Ano: {eq.year}</p>}
            {obraNameById(eq.obra_id) && <p className="text-xs text-muted-foreground">Obra: {obraNameById(eq.obra_id)}</p>}
            {(() => {
              const ins = insuranceFor(eq.id);
              return ins ? (
                <p className="text-xs text-muted-foreground">Seguro: {ins.insurance_company} (até {fmtDate(ins.end_date)})</p>
              ) : (
                <p className="text-xs font-medium text-amber-600">Sem seguro cadastrado</p>
              );
            })()}
            <div className="mt-3 pt-3 border-t border-border flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">Horímetro</p>
                <p className="text-lg font-mono font-bold text-primary">{eq.current_hour_meter}h</p>
              </div>
              {eq.type === 'combo' && eq.fuel_capacity && (
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">Combustível</p>
                  <p className="text-lg font-mono font-bold text-accent">{eq.current_fuel || 0}L / {eq.fuel_capacity}L</p>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    )
  );

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-black text-gradient">Equipamentos</h1>
          <p className="text-muted-foreground mt-1">Cadastro e gestão da frota</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="gap-2" onClick={() => handlePrint()}>
            <Printer className="w-4 h-4" /> Imprimir
          </Button>
          <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setEditingId(null); setForm(emptyForm); } }}>
          <DialogTrigger asChild>
            <Button className="gap-2" onClick={openNew}><Plus className="w-4 h-4" /> Novo</Button>
          </DialogTrigger>
          <DialogContent className="bg-card border-border">
            <DialogHeader><DialogTitle>{editingId ? `Editar ${tabLabel}` : `Novo ${tabLabel}`}</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div><Label>Nome *</Label><Input value={form.name} onChange={e => setForm({...form, name: e.target.value})} placeholder="Ex: Fresadora CAT" /></div>
              <div><Label>Tipo *</Label>
                <Select value={form.type} onValueChange={v => setForm({...form, type: v as EqType})}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="machine">Máquina</SelectItem>
                    <SelectItem value="truck">Caminhão</SelectItem>
                    <SelectItem value="combo">Comboio</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div><Label>Placa/Série</Label><Input value={form.plate} onChange={e => setForm({...form, plate: e.target.value})} /></div>
              <div><Label>Modelo</Label><Input value={form.model} onChange={e => setForm({...form, model: e.target.value})} /></div>
              <div><Label>Marca</Label><Input value={form.brand} onChange={e => setForm({...form, brand: e.target.value})} /></div>
              <div><Label>Centro de Custo</Label><Input value={form.costCenter} onChange={e => setForm({...form, costCenter: e.target.value})} /></div>
              <div><Label>Ano</Label><Input type="number" value={form.year} onChange={e => setForm({...form, year: e.target.value})} placeholder="Ex: 2024" /></div>
              <div><Label>Chassi</Label><Input value={form.chassis} onChange={e => setForm({...form, chassis: e.target.value})} placeholder="Ex: 9BW..." /></div>
              <div><Label>Obra</Label>
                <Select value={form.obraId || 'none'} onValueChange={v => setForm({...form, obraId: v === 'none' ? '' : v})}>
                  <SelectTrigger><SelectValue placeholder="Selecione a obra" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Sem obra</SelectItem>
                    {obras.map(o => <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              {editingId && (
                <div><Label>Horímetro</Label><Input type="number" value={form.hourMeter} onChange={e => setForm({...form, hourMeter: e.target.value})} /></div>
              )}
              {form.type === 'combo' && (
                <>
                  <div><Label>Capacidade (litros)</Label><Input type="number" value={form.fuelCapacity} onChange={e => setForm({...form, fuelCapacity: e.target.value})} /></div>
                  <div><Label>Combustível Atual (litros)</Label><Input type="number" value={form.currentFuel} onChange={e => setForm({...form, currentFuel: e.target.value})} /></div>
                </>
              )}
              <Button onClick={handleSave} disabled={!form.name || saving} className="w-full">
                {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                {editingId ? 'Atualizar' : 'Salvar'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
        </div>
      </div>

      {/* Detail Panel */}
      <Dialog open={!!selectedEq} onOpenChange={(v) => { if (!v) setSelectedEq(null); }}>
        <DialogContent className="bg-card border-border max-w-md">
          {selectedEq && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  {selectedEq.name}
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColors[selectedEq.status] || ''}`}>
                    {statusLabels[selectedEq.status] || selectedEq.status}
                  </span>
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-secondary/50 rounded-lg p-3">
                    <p className="text-xs text-muted-foreground">Tipo</p>
                    <p className="font-semibold text-foreground">{typeLabels[selectedEq.type]}</p>
                  </div>
                  <div className="bg-secondary/50 rounded-lg p-3">
                    <p className="text-xs text-muted-foreground">Horímetro</p>
                    <p className="font-mono font-bold text-primary text-lg">{selectedEq.current_hour_meter}h</p>
                  </div>
                  <div className="bg-secondary/50 rounded-lg p-3">
                    <p className="text-xs text-muted-foreground">Liberação</p>
                    {selectedEq.status === 'inactive' ? (
                      <p className="font-semibold text-muted-foreground">Desativado</p>
                    ) : blockedIds.has(selectedEq.id) ? (
                      <p className="font-bold text-red-600">✕ Não Liberado</p>
                    ) : (
                      <p className="font-bold text-green-600">✓ Liberado</p>
                    )}
                  </div>
                  <div className="bg-secondary/50 rounded-lg p-3">
                    <p className="text-xs text-muted-foreground">Seguro</p>
                    {(() => {
                      const ins = insuranceFor(selectedEq.id);
                      return ins ? (
                        <>
                          <p className="font-semibold text-foreground">{ins.insurance_company}</p>
                          <p className="text-xs text-muted-foreground">Válido até {fmtDate(ins.end_date)}</p>
                        </>
                      ) : (
                        <p className="font-semibold text-amber-600">Sem seguro</p>
                      );
                    })()}
                  </div>
                  {obraNameById(selectedEq.obra_id) && (
                    <div className="col-span-2 bg-secondary/50 rounded-lg p-3">
                      <p className="text-xs text-muted-foreground">Obra</p>
                      <p className="font-semibold text-foreground">{obraNameById(selectedEq.obra_id)}</p>
                    </div>
                  )}
                  {selectedEq.plate && (
                    <div className="bg-secondary/50 rounded-lg p-3">
                      <p className="text-xs text-muted-foreground">Placa/Série</p>
                      <p className="font-mono font-semibold text-foreground">{selectedEq.plate}</p>
                    </div>
                  )}
                  {selectedEq.model && (
                    <div className="bg-secondary/50 rounded-lg p-3">
                      <p className="text-xs text-muted-foreground">Modelo</p>
                      <p className="font-semibold text-foreground">{selectedEq.model}</p>
                    </div>
                  )}
                  {selectedEq.brand && (
                    <div className="bg-secondary/50 rounded-lg p-3">
                      <p className="text-xs text-muted-foreground">Marca</p>
                      <p className="font-semibold text-foreground">{selectedEq.brand}</p>
                    </div>
                  )}
                  {selectedEq.cost_center && (
                    <div className="bg-secondary/50 rounded-lg p-3">
                      <p className="text-xs text-muted-foreground">Centro de Custo</p>
                      <p className="font-semibold text-foreground">{selectedEq.cost_center}</p>
                    </div>
                  )}
                  {selectedEq.year && (
                    <div className="bg-secondary/50 rounded-lg p-3">
                      <p className="text-xs text-muted-foreground">Ano</p>
                      <p className="font-semibold text-foreground">{selectedEq.year}</p>
                    </div>
                  )}
                  {selectedEq.chassis && (
                    <div className="bg-secondary/50 rounded-lg p-3">
                      <p className="text-xs text-muted-foreground">Chassi</p>
                      <p className="font-mono font-semibold text-foreground">{selectedEq.chassis}</p>
                    </div>
                  )}
                  {selectedEq.type === 'combo' && selectedEq.fuel_capacity && (
                    <div className="col-span-2 bg-secondary/50 rounded-lg p-3">
                      <p className="text-xs text-muted-foreground">Combustível</p>
                      <p className="font-mono font-bold text-accent text-lg">{selectedEq.current_fuel || 0}L / {selectedEq.fuel_capacity}L</p>
                    </div>
                  )}
                </div>
                <Button variant="outline" className="w-full gap-2" disabled={changingActivity} onClick={() => handleToggleActivity(selectedEq)}>
                  {changingActivity ? <Loader2 className="w-4 h-4 animate-spin" /> : <Power className="w-4 h-4" />}
                  {selectedEq.status === 'inactive' ? 'Reativar ativo' : 'Desativar ativo'}
                </Button>
                <div className="flex gap-2 pt-2">
                  <Button onClick={() => openEdit(selectedEq)} className="flex-1 gap-2">
                    <Pencil className="w-4 h-4" /> Editar
                  </Button>
                  <Button variant="destructive" onClick={() => handleDelete(selectedEq.id)} className="gap-2">
                    <Trash2 className="w-4 h-4" /> Excluir
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
      ) : (
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as OwnershipType)}>
          <div className="flex items-center gap-4 mb-6 flex-wrap">
            <TabsList>
              <TabsTrigger value="own">Próprios</TabsTrigger>
              <TabsTrigger value="third_party">Terceiros</TabsTrigger>
            </TabsList>
            <Input
              placeholder="Buscar por nome ou placa..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="max-w-xs"
            />
            <select value={obraFilter} onChange={e => setObraFilter(e.target.value)} className="h-10 rounded-md border border-input bg-background px-3 text-sm">
              <option value="all">Todas as obras</option>
              <option value="none">Sem obra</option>
              {obras.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
            <select value={typeFilter} onChange={e => setTypeFilter(e.target.value)} className="h-10 rounded-md border border-input bg-background px-3 text-sm">
              <option value="all">Todos os tipos</option>
              <option value="machine">Máquina</option>
              <option value="truck">Caminhão</option>
              <option value="combo">Comboio</option>
            </select>

          </div>
          <TabsContent value="own">
            {renderEquipmentGrid(filteredEquipments)}
          </TabsContent>
          <TabsContent value="third_party">
            {renderEquipmentGrid(filteredEquipments)}
          </TabsContent>
        </Tabs>
      )}

      {wizardEq && (
        <NewAssetWizard
          open={!!wizardEq}
          equipmentId={wizardEq.id}
          equipmentName={wizardEq.name}
          equipmentType={wizardEq.type}
          currentHourMeter={wizardEq.current_hour_meter || 0}
          onClose={() => { setWizardEq(null); fetchData(); }}
        />
      )}
    </div>
  );
}
