import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import { getSupabase } from "@/lib/supabase";
import { Adr, AdrStatus } from "@/types";

export const fetchAdrs = createAsyncThunk(
  "adrs/fetchAdrs",
  async (teamId: string) => {
    const { data, error } = await getSupabase()
      .from("adrs")
      .select("*")
      .eq("team_id", teamId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data as Adr[];
  }
);

export interface AdrDraft {
  title: string;
  context: string;
  decision: string;
  status: AdrStatus;
}

export const createAdr = createAsyncThunk(
  "adrs/createAdr",
  async ({ teamId, draft }: { teamId: string; draft: AdrDraft }) => {
    const { data, error } = await getSupabase()
      .from("adrs")
      .insert({ team_id: teamId, ...draft })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as Adr;
  }
);

export const updateAdr = createAsyncThunk(
  "adrs/updateAdr",
  async ({ id, draft }: { id: string; draft: AdrDraft }) => {
    const { data, error } = await getSupabase()
      .from("adrs")
      .update(draft)
      .eq("id", id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as Adr;
  }
);

export const deleteAdr = createAsyncThunk("adrs/deleteAdr", async (id: string) => {
  const { error } = await getSupabase().from("adrs").delete().eq("id", id);
  if (error) throw new Error(error.message);
  return id;
});

interface AdrsState {
  items: Adr[];
  fetchError: string | null;
  writeError: string | null;
  loading: boolean;
  saving: boolean;
  statusFilter: AdrStatus | "all";
  isModalOpen: boolean;
  editingAdrId: string | null;
}

const initialState: AdrsState = {
  items: [],
  fetchError: null,
  writeError: null,
  loading: false,
  saving: false,
  statusFilter: "all",
  isModalOpen: false,
  editingAdrId: null,
};

const adrsSlice = createSlice({
  name: "adrs",
  initialState,
  reducers: {
    setStatusFilter(state, action: PayloadAction<AdrStatus | "all">) {
      state.statusFilter = action.payload;
    },
    openModal(state, action: PayloadAction<string | null>) {
      state.isModalOpen = true;
      state.editingAdrId = action.payload;
      state.writeError = null;
    },
    closeModal(state) {
      state.isModalOpen = false;
      state.editingAdrId = null;
      state.writeError = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchAdrs.pending, (state) => {
        state.loading = true;
        state.fetchError = null;
      })
      .addCase(fetchAdrs.fulfilled, (state, action) => {
        state.items = action.payload;
        state.loading = false;
        state.fetchError = null;
      })
      .addCase(fetchAdrs.rejected, (state, action) => {
        state.loading = false;
        state.fetchError =
          action.error.message ?? "Não foi possível carregar as ADRs.";
      })
      .addCase(createAdr.fulfilled, (state, action) => {
        // `fetchAdrs` ordena por created_at desc: a ADR nova entra no topo.
        state.items.unshift(action.payload);
        state.isModalOpen = false;
        state.editingAdrId = null;
      })
      .addCase(updateAdr.fulfilled, (state, action) => {
        const i = state.items.findIndex((a) => a.id === action.payload.id);
        if (i !== -1) state.items[i] = action.payload;
        state.isModalOpen = false;
        state.editingAdrId = null;
      })
      .addCase(deleteAdr.fulfilled, (state, action) => {
        state.items = state.items.filter((a) => a.id !== action.payload);
        state.isModalOpen = false;
        state.editingAdrId = null;
      })
      // Estado de escrita compartilhado entre create/update/delete.
      .addMatcher(
        (a) => /^adrs\/(createAdr|updateAdr|deleteAdr)\/pending$/.test(a.type),
        (state) => {
          state.saving = true;
          state.writeError = null;
        }
      )
      .addMatcher(
        (a) =>
          /^adrs\/(createAdr|updateAdr|deleteAdr)\/(fulfilled|rejected)$/.test(
            a.type
          ),
        (state) => {
          state.saving = false;
        }
      )
      .addMatcher(
        (a) => /^adrs\/(createAdr|updateAdr|deleteAdr)\/rejected$/.test(a.type),
        (state, action: any) => {
          state.writeError =
            action.error?.message ?? "Não foi possível salvar a ADR.";
        }
      );
  },
});

export const { setStatusFilter, openModal, closeModal } = adrsSlice.actions;
export default adrsSlice.reducer;
