import { useEffect, useState } from "react";
import { FileText, Plus, Pencil, Trash2, AlertTriangle } from "lucide-react";
import { Header } from "@/components/layout/Header";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  fetchAdrs,
  createAdr,
  updateAdr,
  deleteAdr,
  setStatusFilter,
  openModal,
  closeModal,
} from "@/store/slices/adrsSlice";
import { TEAM_ID } from "@/lib/team";
import { AdrStatus } from "@/types";
import { cn } from "@/lib/utils";

const statusConfig: Record<
  AdrStatus,
  { label: string; className: string }
> = {
  proposed: {
    label: "Proposta",
    className:
      "bg-yellow-500/20 text-yellow-400 border border-yellow-500/30",
  },
  accepted: {
    label: "Aceita",
    className:
      "bg-green-500/20 text-green-400 border border-green-500/30",
  },
  deprecated: {
    label: "Depreciada",
    className:
      "bg-gray-500/20 text-gray-400 border border-gray-500/30",
  },
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

const tabItems: { value: AdrStatus | "all"; label: string }[] = [
  { value: "all", label: "Todas" },
  { value: "proposed", label: "Propostas" },
  { value: "accepted", label: "Aceitas" },
  { value: "deprecated", label: "Depreciadas" },
];

export function AdrsPage() {
  const dispatch = useAppDispatch();
  const {
    items: adrs,
    statusFilter,
    isModalOpen,
    editingAdrId,
    saving,
    writeError,
  } = useAppSelector((s) => s.adrs);

  const [formTitle, setFormTitle] = useState("");
  const [formContext, setFormContext] = useState("");
  const [formDecision, setFormDecision] = useState("");
  const [formStatus, setFormStatus] = useState<AdrStatus>("proposed");
  const [deletingAdrId, setDeletingAdrId] = useState<string | null>(null);

  useEffect(() => {
    dispatch(fetchAdrs(TEAM_ID));
  }, [dispatch]);

  const editingAdr = editingAdrId
    ? adrs.find((a) => a.id === editingAdrId)
    : null;

  const deletingAdr = deletingAdrId
    ? adrs.find((a) => a.id === deletingAdrId)
    : null;

  const canSave =
    !!formTitle.trim() && !!formContext.trim() && !!formDecision.trim();

  function handleOpenNew() {
    setFormTitle("");
    setFormContext("");
    setFormDecision("");
    setFormStatus("proposed");
    dispatch(openModal(null));
  }

  function handleOpenEdit(id: string) {
    const adr = adrs.find((a) => a.id === id);
    if (adr) {
      setFormTitle(adr.title);
      setFormContext(adr.context);
      setFormDecision(adr.decision);
      setFormStatus(adr.status);
      dispatch(openModal(id));
    }
  }

  function handleSave() {
    if (!canSave || saving) return;

    const draft = {
      title: formTitle.trim(),
      context: formContext.trim(),
      decision: formDecision.trim(),
      status: formStatus,
    };

    if (editingAdrId) {
      dispatch(updateAdr({ id: editingAdrId, draft }));
    } else {
      dispatch(createAdr({ teamId: TEAM_ID, draft }));
    }
  }

  function handleConfirmDelete() {
    if (!deletingAdrId) return;
    dispatch(deleteAdr(deletingAdrId)).finally(() => setDeletingAdrId(null));
  }

  const filtered =
    statusFilter === "all"
      ? adrs
      : adrs.filter((a) => a.status === statusFilter);

  const countByStatus = (status: AdrStatus) =>
    adrs.filter((a) => a.status === status).length;

  return (
    <div className="flex flex-col overflow-y-auto">
      <Header
        title="ADRs — Decisões de Arquitetura"
        action={
          <Button
            size="sm"
            className="gap-2 bg-indigo-600 hover:bg-indigo-500"
            onClick={handleOpenNew}
          >
            <Plus className="h-4 w-4" />
            Nova ADR
          </Button>
        }
      />

      <div className="flex-1 space-y-5 p-6">
        {/* Tabs filter */}
        <Tabs
          value={statusFilter}
          onValueChange={(v) => dispatch(setStatusFilter(v as AdrStatus | "all"))}
        >
          <TabsList className="bg-gray-900 border border-gray-800">
            {tabItems.map(({ value, label }) => (
              <TabsTrigger
                key={value}
                value={value}
                className="data-[state=active]:bg-gray-800 data-[state=active]:text-white text-gray-400"
              >
                {label}
                {value !== "all" && (
                  <span className="ml-1.5 text-xs text-gray-600">
                    ({countByStatus(value as AdrStatus)})
                  </span>
                )}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        {/* Cards grid */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((adr) => {
            const { label, className: statusClass } = statusConfig[adr.status];
            return (
              <div
                key={adr.id}
                className="flex flex-col rounded-lg border border-gray-800 bg-gray-900 p-5 transition-colors hover:border-gray-700"
              >
                {/* Header */}
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-sm font-semibold leading-snug text-white">
                    {adr.title}
                  </h3>
                  <span
                    className={cn(
                      "flex-shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium",
                      statusClass
                    )}
                  >
                    {label}
                  </span>
                </div>

                {/* Date */}
                <p className="mt-1 text-xs text-gray-600">
                  {formatDate(adr.created_at)}
                </p>

                {/* Context */}
                <div className="mt-3 flex-1">
                  <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                    Contexto
                  </p>
                  <p className="mt-1 text-sm text-gray-400 line-clamp-2">
                    {adr.context}
                  </p>
                </div>

                {/* Decision */}
                <div className="mt-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
                    Decisão
                  </p>
                  <p className="mt-1 text-sm italic text-gray-400 line-clamp-2">
                    {adr.decision}
                  </p>
                </div>

                {/* Footer */}
                <div className="mt-4 flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-gray-600">
                    <FileText className="h-3 w-3" />
                    <span className="text-xs">
                      ADR-{adr.id.slice(0, 3).toUpperCase()}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Editar ADR: ${adr.title}`}
                      className="h-8 w-8 text-gray-500 hover:text-white"
                      onClick={() => handleOpenEdit(adr.id)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Excluir ADR: ${adr.title}`}
                      className="h-8 w-8 text-gray-500 hover:text-red-400"
                      onClick={() => setDeletingAdrId(adr.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}

          {filtered.length === 0 && (
            <div className="col-span-full py-16 text-center text-sm text-gray-500">
              Nenhuma ADR encontrada para este filtro.
            </div>
          )}
        </div>
      </div>

      {/* Modal */}
      <Dialog open={isModalOpen} onOpenChange={() => dispatch(closeModal())}>
        <DialogContent className="border-gray-800 bg-gray-900 text-white sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingAdr ? "Editar ADR" : "Nova ADR"}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="adr-title" className="text-gray-300">
                Título
              </Label>
              <Input
                id="adr-title"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="Ex: Adoção de Redux Toolkit para gerenciamento de estado"
                className="border-gray-700 bg-gray-800 text-white placeholder:text-gray-600"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="adr-context" className="text-gray-300">
                Contexto
              </Label>
              <Textarea
                id="adr-context"
                value={formContext}
                onChange={(e) => setFormContext(e.target.value)}
                placeholder="Qual problema levou a essa decisão? Quais alternativas foram avaliadas?"
                className="border-gray-700 bg-gray-800 text-white placeholder:text-gray-600"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="adr-decision" className="text-gray-300">
                Decisão
              </Label>
              <Textarea
                id="adr-decision"
                value={formDecision}
                onChange={(e) => setFormDecision(e.target.value)}
                placeholder="O que foi decidido e por quê?"
                className="border-gray-700 bg-gray-800 text-white placeholder:text-gray-600"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-gray-300">Status</Label>
              <Select
                value={formStatus}
                onValueChange={(v) => setFormStatus(v as AdrStatus)}
              >
                <SelectTrigger className="border-gray-700 bg-gray-800 text-white sm:w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="border-gray-700 bg-gray-900">
                  <SelectItem value="proposed">Proposta</SelectItem>
                  <SelectItem value="accepted">Aceita</SelectItem>
                  <SelectItem value="deprecated">Depreciada</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {writeError && (
              <p className="flex items-start gap-2 rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden />
                {writeError}
              </p>
            )}
          </div>

          <DialogFooter>
            <Button
              variant="ghost"
              className="text-gray-400 hover:text-white"
              onClick={() => dispatch(closeModal())}
            >
              Cancelar
            </Button>
            <Button
              className="bg-indigo-600 hover:bg-indigo-500"
              disabled={saving || !canSave}
              onClick={handleSave}
            >
              {saving ? "Salvando..." : "Salvar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmação de exclusão */}
      <Dialog
        open={deletingAdrId !== null}
        onOpenChange={() => setDeletingAdrId(null)}
      >
        <DialogContent className="border-gray-800 bg-gray-900 text-white sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Excluir ADR</DialogTitle>
          </DialogHeader>

          <p className="py-2 text-sm text-gray-400">
            A ADR <span className="text-white">“{deletingAdr?.title}”</span> será
            removida permanentemente. Esta ação não pode ser desfeita.
          </p>

          {writeError && (
            <p className="flex items-start gap-2 rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden />
              {writeError}
            </p>
          )}

          <DialogFooter>
            <Button
              variant="ghost"
              className="text-gray-400 hover:text-white"
              onClick={() => setDeletingAdrId(null)}
            >
              Cancelar
            </Button>
            <Button
              className="bg-red-600 hover:bg-red-500"
              disabled={saving}
              onClick={handleConfirmDelete}
            >
              {saving ? "Excluindo..." : "Excluir"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
