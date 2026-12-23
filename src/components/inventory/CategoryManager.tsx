import { useQueryClient } from "@tanstack/react-query";
import { machineService } from "@/services/machine.service";
import { queryKeys } from "@/lib/query-keys";
import { useMachines } from "@/hooks/useMachines";
import { useMachineMutations } from "@/hooks/useMachineMutations";
import { MachineFormDialog } from "@/components/machines/MachineFormDialog";
import type { MachineModel } from "@/lib/types";
import type { MachineFormValues } from "@/lib/schemas";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useManagedCatalog } from "@/hooks/useManagedCatalog";
import { useAuth } from "@/lib/auth-context";
import { getCurrentOrgId } from "@/lib/supabase";
import { categoryService } from "@/services/category.service";
import { productService } from "@/services/product.service";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { ImageUpload } from "@/components/ImageUpload";
import { showError, showSuccess } from "@/utils/toast";
import { Plus, Pencil, Archive, ArrowRightLeft, FolderTree, Package, Briefcase, Folder, FolderOpen, Tag, Layers, Settings2, Image as ImageIcon, type LucideIcon } from "lucide-react";

const colorPresets = [
    {
      label: "Verde",
      color:
        "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
      active: "bg-emerald-600 text-white",
    },
    {
      label: "Azul",
      color:
        "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
      active: "bg-blue-600 text-white",
    },
    {
      label: "Naranja",
      color:
        "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400",
      active: "bg-orange-600 text-white",
    },
    {
      label: "Morado",
      color:
        "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
      active: "bg-purple-600 text-white",
    },
    {
      label: "Rojo",
      color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
      active: "bg-red-600 text-white",
    },
    {
      label: "Cian",
      color: "bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-400",
      active: "bg-cyan-600 text-white",
    },
    {
      label: "Rosa",
      color: "bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-400",
      active: "bg-pink-600 text-white",
    },
    {
      label: "Ámbar",
      color:
        "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
      active: "bg-amber-600 text-white",
    },
  ];
const catalogIcons: Record<string, LucideIcon> = { Package, Briefcase, Folder, FolderOpen, Tag, Layers, Settings2, FolderTree };
function CatalogIcon({name, className}: {name:string;className?:string}) { const Icon=catalogIcons[name] ?? Package; return <Icon className={className}/>; }

type Edit = { kind: "family" | "category"; id?: string; parent: string };
type Action = { kind: "delete" | "archive" | "reassign" | "link"; id: string; name: string; node: "family" | "category"; family: string; count: number; active?: boolean };
const selectClass = "w-full rounded-lg border bg-background p-2 text-sm";
export function CategoryManager() {
  const { all, catalog, isLoading, error, refresh } = useManagedCatalog();
  const queryClient = useQueryClient();
  const [linkFamily, setLinkFamily] = useState<string | null>(null);
  const [linkModel, setLinkModel] = useState("");
  const [linkBusy, setLinkBusy] = useState(false);
  const linkExisting = async () => {
    if (!linkFamily || !linkModel || linkBusy) return;
    setLinkBusy(true);
    try {
      await machineService.update(linkModel, { family_id: linkFamily, category_id: null });
      await queryClient.invalidateQueries({ queryKey: queryKeys.machines.all });
      setLinkFamily(null);
      setLinkModel("");
      showSuccess("Modelo vinculado");
    } catch (e) { showError((e as Error).message); }
    finally { setLinkBusy(false); }
  };
  const { machineModels, isLoading: machinesLoading, error: machinesError } = useMachines();
  const { saveMachineAsync, isSaving: machineSaving } = useMachineMutations();
  const [modelFamily, setModelFamily] = useState<string | null>(null);
  const [editingModel, setEditingModel] = useState<MachineModel | null>(null);
  const saveModel = async (data: MachineFormValues) => {
    try {
      await saveMachineAsync(data, editingModel);
      setModelFamily(null);
      setEditingModel(null);
    } catch { return; }
  };
  const { user } = useAuth();
  const canManage = !!user && ["owner","admin","inventory"].includes(user.role);
  const { data: assignments = [], error: assignmentsError, isLoading: assignmentsLoading } = useQuery({ queryKey: ["catalog-assignments",getCurrentOrgId()], queryFn: () => categoryService.productAssignments(), enabled: canManage });
  const [selectedFamily,setSelectedFamily] = useState<string | null>(null);
  const [search,setSearch] = useState("");
  const [showArchived,setShowArchived] = useState(false);
  const [edit,setEdit] = useState<Edit | null>(null);
  const [name,setName] = useState("");
  const [color,setColor] = useState(colorPresets[0].color);
  const [icon,setIcon] = useState("Package");
  const [image,setImage] = useState<string | null>(null);
  const [busy,setBusy] = useState(false);
  const [action,setAction] = useState<Action | null>(null);
  const [target,setTarget] = useState("");
  const count = (id: string) => assignments.filter(p => p.category_id === id).length;
  const classificationLabel = (product: { category_id: string | null; category_group: string; category: string }) => {
    const category = all.categories.find(c => c.id === product.category_id);
    const group = all.groups.find(g => category ? g.id === category.groupId : g.key === product.category_group);
    const family = all.families.find(f => f.id === group?.familyId);
    return [family?.label || "Familia por asignar", category?.name || product.category || "Categoría por asignar"].join(" → ");
  };
  const pending = assignments.filter(p => !p.category_id || p.category === "Por clasificar");
  const openEdit = (value: Edit, label = "", url: string | null = null) => { const node = all.families.find(f=>f.id===value.id); setColor(node?.color || colorPresets[0].color); setIcon(node?.icon || "Package"); setEdit(value); setName(label); setImage(url); };
  const deleteButton = (node: Action["node"], id: string, name: string, count: number) => canManage && <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" disabled={assignmentsLoading || !!assignmentsError} onClick={()=>openAction({kind:"delete",node,id,name,count,family:""})}>Eliminar</Button>;
  const openAction = (value: Action) => { setAction(value); setTarget(""); };
  const save = async () => {
    if (!edit || !name.trim() || busy) return;
    if (edit.kind === "family" && ["producto","productos","servicio","servicios"].includes(name.trim().toLowerCase())) { showError("Producto y Servicio son tipos. Usa una familia como Carburador."); return; }
    setBusy(true);
    try {
      if (edit.kind === "family") {
        const activeColor = colorPresets.find(p=>p.color===color)?.active ?? "bg-orange-600 text-white";
        if(edit.id) await categoryService.updateFamily(edit.id,{label:name.trim(),color,icon,activeColor});
        else await categoryService.createFamily({key:`f_${crypto.randomUUID().replaceAll("-","")}`,label:name.trim(),color,icon,activeColor});
      } else {
        if (edit.id) await categoryService.updateCategory(edit.id,{name:name.trim(),imageUrl:image});
        else {
          const group = await categoryService.ensureCategoryGroup(edit.parent, catalog.groups);
          await categoryService.createCategory({groupId:group.id,name:name.trim(),imageUrl:image ?? undefined});
        }
      }
      await refresh();setEdit(null);showSuccess("Catálogo actualizado");
    } catch(e) { showError((e as Error).message); } finally {setBusy(false);}
  };
  const apply = async () => {
    if (!action || busy) return;
    setBusy(true);
    try {
      if (action.kind === "delete") { await categoryService.deleteNode(action.node,action.id); setSelectedFamily(null); }
      else if (action.kind === "archive") await categoryService.setActive(action.node,action.id,!action.active);
      else if (action.kind === "reassign") { if (!target) return; await categoryService.reassign(action.id,target); }
      else { if (!target) return; await productService.update(action.id,{category_id:target}); }
      await refresh();setAction(null);showSuccess("Cambio aplicado");
    } catch(e) {showError((e as Error).message);} finally {setBusy(false);}
  };
  if (isLoading) return <p role="status">Cargando catálogo administrado…</p>;
  if (error) return <div role="alert">No se pudo cargar el catálogo. <Button variant="outline" onClick={() => void refresh()}>Reintentar</Button></div>;
  return <div className="space-y-6">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div><h2 className="text-2xl font-bold flex items-center gap-2"><FolderTree className="h-6 w-6 text-orange-600 dark:text-orange-400"/>Gestión de Categorías</h2><p className="text-sm text-muted-foreground mt-1">Organiza las categorías directamente por familia para inventario, POS y tienda.</p></div>
      {canManage && <Button className="rounded-xl bg-orange-600 hover:bg-orange-700 text-white" onClick={() => openEdit({kind:"family",parent:"root"})}><Plus className="mr-2 h-4 w-4"/>Crear familia</Button>}
    </div>
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">{[
      {label:"Familias",value:catalog.families.length,icon:Layers,color:"border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-900/20 dark:text-emerald-300"},
      {label:"Categorías",value:catalog.categories.length,icon:Tag,color:"border-purple-200 bg-purple-50 text-purple-700 dark:border-purple-800 dark:bg-purple-900/20 dark:text-purple-300"},
      {label:"Con imagen",value:catalog.categories.filter(c=>c.imageUrl).length,icon:ImageIcon,color:"border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-800 dark:bg-orange-900/20 dark:text-orange-300"}
    ].map(stat=><div key={stat.label} className={`rounded-2xl border shadow-sm p-4 flex items-center gap-3 ${stat.color}`}><stat.icon className="h-6 w-6"/><div><p className="text-xs font-medium">{stat.label}</p><p className="text-2xl font-bold">{stat.value}</p></div></div>)}</div>
    <div className="rounded-xl bg-muted/40 p-4 text-sm">El tipo Producto o Servicio se elige en cada artículo, independientemente de su familia. Ejemplo de clasificación: Carburador → STIHL.</div>
    {assignmentsError && <p role="alert" className="text-destructive">No se pudo consultar el uso de categorías. Recarga antes de gestionar asignaciones.</p>}
    {pending.length>0 && <details className="rounded-xl border border-amber-200 bg-amber-50/50 dark:border-amber-900 dark:bg-amber-950/20 p-4 space-y-3"><summary className="font-semibold cursor-pointer">{pending.length} artículos pendientes de clasificación</summary>{pending.map(p=><div key={p.id} className="flex flex-wrap justify-between gap-2 text-sm"><span>{p.sku} · {p.name}<span className="block text-xs text-muted-foreground mt-1">{classificationLabel(p)}</span></span><Button size="sm" variant="outline" onClick={()=>openAction({kind:"link",id:p.id,name:p.name,node:"category",family:p.product_family,count:1})}>Asignar categoría</Button></div>)}</details>}
    <div className="flex flex-wrap gap-4 items-center"><Input className="max-w-md" aria-label="Buscar familia o categoría" placeholder="Buscar familia o categoría…" value={search} onChange={e=>setSearch(e.target.value)}/><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showArchived} onChange={e=>setShowArchived(e.target.checked)}/>Mostrar archivados</label></div>
    <div className="flex flex-wrap gap-3">{all.families.filter(f=>showArchived||f.isActive!==false).map(f=><button key={f.id} onClick={()=>setSelectedFamily(selectedFamily===f.id?null:f.id)} aria-pressed={selectedFamily===f.id} className={`rounded-2xl border px-5 py-3 text-left shadow-sm transition-all hover:shadow-md focus-visible:ring-2 focus-visible:ring-orange-500 ${selectedFamily===f.id?"border-orange-500 ring-1 ring-orange-500":"border-transparent"} ${f.color || colorPresets[0].color}`}><CatalogIcon name={f.icon} className="h-6 w-6 mb-2"/><span className="font-semibold">{f.label}</span><span className="block text-xs text-muted-foreground">{all.categories.filter(c=>all.groups.some(g=>g.id===c.groupId&&g.familyId===f.id)).length} categorías{f.isActive===false?" · Archivada":""}</span></button>)}</div>
    {all.families.filter(f=>(showArchived||f.isActive!==false)&&(!selectedFamily||f.id===selectedFamily)).map(f=><section key={f.id} className="space-y-3"><div className="flex flex-wrap justify-between gap-2"><h3 className="font-semibold text-lg flex items-center gap-3"><span className={`p-2 rounded-xl ${f.color || colorPresets[0].color}`}><CatalogIcon name={f.icon} className="h-5 w-5"/></span>{f.label}</h3>{canManage&&<div className="flex gap-2"><Button size="sm" variant="outline" disabled={f.isActive===false} onClick={()=>openEdit({kind:"category",parent:f.id})}><Plus className="h-4 w-4 mr-1"/>Categoría</Button><Button size="sm" variant="ghost" onClick={()=>openEdit({kind:"family",id:f.id,parent:"root"},f.label)}>Editar familia</Button><Button size="sm" variant="ghost" onClick={()=>openAction({kind:"archive",node:"family",id:f.id,name:f.label,family:f.key,count:assignments.filter(p=>all.categories.some(c=>c.id===p.category_id&&all.groups.some(g=>g.id===c.groupId&&g.familyId===f.id))).length,active:f.isActive!==false})}>{f.isActive===false?"Restaurar":"Archivar"}</Button>{deleteButton("family",f.id,f.label,assignments.filter(p=>all.categories.some(c=>c.id===p.category_id&&all.groups.some(g=>g.id===c.groupId&&g.familyId===f.id))).length)}</div>}</div>
      <div className="rounded-2xl border bg-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div><h4 className="font-semibold">Modelos de la familia · {machineModels.filter(m => m.family_id === f.id).length}</h4><p className="text-xs text-muted-foreground">Disponibles para productos de cualquier categoría de esta familia.</p></div>
          {canManage && <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" disabled={machinesLoading || !!machinesError || f.isActive===false} onClick={() => { setLinkModel(""); setLinkFamily(f.id); }}>Vincular existente</Button>
            <Button size="sm" disabled={machinesLoading || !!machinesError || f.isActive===false} onClick={() => { setEditingModel(null); setModelFamily(f.id); }}><Plus className="mr-1 h-4 w-4"/>Agregar modelo</Button>
          </div>}
        </div>
        {machinesError ? <p role="alert" className="text-sm text-destructive">No se pudieron cargar los modelos.</p> : machinesLoading ? <p className="text-sm text-muted-foreground">Cargando modelos…</p> :
          machineModels.some(m => m.family_id === f.id) ? <div className="flex flex-wrap gap-2">{machineModels.filter(m => m.family_id === f.id).map(m => canManage ?
            <button key={m.id} type="button" className="inline-flex items-center gap-2 rounded-lg border bg-background px-3 py-2 text-sm hover:border-orange-500 focus-visible:ring-2 focus-visible:ring-orange-500" aria-label={'Editar modelo ' + m.name} onClick={() => { setEditingModel(m); setModelFamily(f.id); }}>{m.name}<Pencil className="h-3 w-3"/></button> :
            <span key={m.id} className="rounded-lg border bg-background px-3 py-2 text-sm">{m.name}</span>)}</div> : <p className="text-sm text-muted-foreground">Esta familia aún no tiene modelos.</p>}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {all.categories.filter(c => all.groups.some(g => g.id===c.groupId && g.familyId===f.id && (showArchived || g.isActive!==false)) && (showArchived || c.isActive!==false) && (!search || f.label.toLocaleLowerCase().includes(search.toLocaleLowerCase()) || c.name.toLocaleLowerCase().includes(search.toLocaleLowerCase()))).map(c => <div key={c.id} className="rounded-2xl border bg-card p-4 shadow-sm flex flex-col gap-3">
          {c.imageUrl ? <img src={c.imageUrl} alt="" className="h-36 w-full object-contain rounded-xl bg-muted/30"/> : <div className="h-24 rounded-xl bg-muted/40 flex items-center justify-center"><Tag className="h-7 w-7 text-muted-foreground" aria-hidden="true"/></div>}
          <div><h4 className="font-semibold">{c.name} {c.isActive===false && <span className="text-xs text-muted-foreground">· Archivada</span>}</h4><p className="text-sm text-muted-foreground">{count(c.id)} artículos vinculados</p></div>
          {canManage && <div className="flex flex-wrap gap-2 mt-auto">
            <Button size="sm" variant="ghost" aria-label={`Editar categoría ${c.name}`} onClick={()=>openEdit({kind:"category",id:c.id,parent:f.id},c.name,c.imageUrl)}><Pencil className="h-4 w-4 mr-1"/>Editar</Button>
            <Button size="sm" variant="outline" disabled={!!assignmentsError} onClick={()=>openAction({kind:"reassign",node:"category",id:c.id,name:c.name,family:f.key,count:count(c.id)})}><ArrowRightLeft className="h-4 w-4 mr-1"/>Reasignar</Button>
            <Button size="sm" variant="ghost" onClick={()=>openAction({kind:"archive",node:"category",id:c.id,name:c.name,family:f.key,count:count(c.id),active:c.isActive!==false})}><Archive className="h-4 w-4 mr-1"/>{c.isActive===false?"Restaurar":"Archivar"}</Button>
            {deleteButton("category",c.id,c.name,count(c.id))}
          </div>}
        </div>)}
      </div>
      {!all.categories.some(c=>all.groups.some(g=>g.id===c.groupId&&g.familyId===f.id)) && <p className="rounded-xl border border-dashed p-5 text-sm text-muted-foreground">Esta familia aún no tiene categorías.</p>}
    </section>)}
    <Dialog open={!!linkFamily} onOpenChange={open => { if (!open && !linkBusy) setLinkFamily(null); }}>
      <DialogContent>
        <DialogHeader><DialogTitle>Vincular modelo existente</DialogTitle><DialogDescription>Selecciona un modelo sin familia para asociarlo a {all.families.find(f => f.id === linkFamily)?.label}.</DialogDescription></DialogHeader>
        <Label htmlFor="existing-model">Modelo</Label>
        <select id="existing-model" className={selectClass} value={linkModel} onChange={e => setLinkModel(e.target.value)}>
          <option value="">Selecciona un modelo</option>
          {machineModels.filter(m => !m.family_id).map(m => <option key={m.id} value={m.id}>{m.name} · {m.brand} · {m.model}</option>)}
        </select>
        {!machineModels.some(m => !m.family_id) && <p className="text-sm text-muted-foreground">No hay modelos pendientes de clasificar.</p>}
        <div className="flex justify-end gap-2"><Button variant="ghost" disabled={linkBusy} onClick={() => setLinkFamily(null)}>Cancelar</Button><Button disabled={!linkModel || linkBusy} onClick={() => void linkExisting()}>{linkBusy ? "Vinculando…" : "Vincular"}</Button></div>
      </DialogContent>
    </Dialog>
    <MachineFormDialog open={!!modelFamily} onOpenChange={open => { if (!open && !machineSaving) { setModelFamily(null); setEditingModel(null); } }} onSave={saveModel} editingMachine={editingModel} initialFamilyId={modelFamily || undefined}/>
    <Dialog open={!!edit} onOpenChange={open=>{if(!open&&!busy)setEdit(null);}}><DialogContent><DialogHeader><DialogTitle>{edit?.id?"Editar":"Crear"} {edit?.kind==="family"?"familia":"categoría"}</DialogTitle><DialogDescription>Los artículos conservan su vínculo cuando cambias el nombre.</DialogDescription></DialogHeader>
      <form className="space-y-4" onSubmit={e=>{e.preventDefault();void save();}}>
        <Label htmlFor="catalog-name">Nombre</Label><Input id="catalog-name" autoFocus value={name} maxLength={100} onChange={e=>setName(e.target.value)}/>
        {edit?.kind==="category"?<ImageUpload value={image} onChange={setImage}/>:<div className="space-y-3"><Label>Color</Label><div className="flex flex-wrap gap-2">{colorPresets.map(p=><button key={p.label} type="button" aria-pressed={color===p.color} onClick={()=>setColor(p.color)} className={`px-3 py-2 rounded-xl border text-sm ${p.color} ${color===p.color?"ring-2 ring-orange-500 ring-offset-2":"border-transparent"}`}>{p.label}</button>)}</div><Label>Icono</Label><div className="flex flex-wrap gap-2">{Object.keys(catalogIcons).map(key=><button key={key} type="button" aria-label={key} aria-pressed={icon===key} onClick={()=>setIcon(key)} className={`p-3 rounded-xl border ${icon===key?color:"bg-muted/30"}`}><CatalogIcon name={key} className="h-5 w-5"/></button>)}</div></div>}
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" disabled={busy} onClick={()=>setEdit(null)}>Cancelar</Button><Button type="submit" disabled={busy||!name.trim()||!edit?.parent}>{busy?"Guardando…":"Guardar"}</Button></div>
      </form>
    </DialogContent></Dialog>
    <Dialog open={!!action} onOpenChange={open=>{if(!open&&!busy)setAction(null);}}><DialogContent><DialogHeader><DialogTitle>{action?.kind==="delete"?"Eliminar definitivamente":action?.kind==="archive"?(action.active?"Archivar":"Restaurar"):"Reasignar clasificación"}</DialogTitle><DialogDescription>{action?.name} · {action?.count} artículos vinculados.</DialogDescription></DialogHeader>
      {action?.kind==="delete"?<p className="text-sm">Se eliminará esta clasificación{action.node!=="category"?" y las categorías que contiene":""}. Los {action.count} artículos vinculados quedarán por asignar. No se eliminarán productos ni se modificarán precios, existencias o comprobantes. Si eliminas una familia, sus modelos quedarán sin familia y conservarán sus vínculos con productos. Esta acción no se puede deshacer desde la pantalla.</p>:action?.kind==="archive"?<p className="text-sm">{action.active?"Los artículos conservan su clasificación. Esta opción dejará de ofrecerse en nuevas asignaciones.":"Volverá a estar disponible para nuevas asignaciones."}</p>:<div className="space-y-3"><p className="text-sm">{action?.kind==="reassign"?"Se trasladarán todos los artículos, incluidos inactivos, al destino y se archivará la categoría de origen. No cambia precios, stock ni comprobantes históricos.":"Selecciona el destino de este artículo."}</p><Label htmlFor="catalog-target">Categoría destino</Label><select id="catalog-target" className={selectClass} value={target} onChange={e=>setTarget(e.target.value)}><option value="">Selecciona un destino</option>{catalog.categories.filter(c=>c.id!==action?.id).map(c=><option key={c.id} value={c.id}>{catalog.families.find(f=>f.id===catalog.groups.find(g=>g.id===c.groupId)?.familyId)?.label} / {c.name}</option>)}</select></div>}
      <div className="flex justify-end gap-2"><Button variant="ghost" disabled={busy} onClick={()=>setAction(null)}>Cancelar</Button><Button variant={action?.kind==="delete"?"destructive":"default"} disabled={busy||(!["archive","delete"].includes(action?.kind ?? "")&&!target)} onClick={()=>void apply()}>{busy?"Aplicando…":action?.kind==="delete"?"Eliminar y dejar por asignar":"Confirmar cambio"}</Button></div>
    </DialogContent></Dialog>
  </div>;
}
