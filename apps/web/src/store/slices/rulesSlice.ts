import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import { getSupabase } from "@/lib/supabase";
import { ReviewRule, RuleCategory, RuleSeverity } from "@/types";

export const fetchRules = createAsyncThunk(
  "rules/fetchRules",
  async (teamId: string) => {
    const { data, error } = await getSupabase()
      .from("review_rules")
      .select("*")
      .eq("team_id", teamId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data as ReviewRule[];
  }
);

export interface RuleDraft {
  rule: string;
  category: RuleCategory;
  severity: RuleSeverity;
  active: boolean;
}

export const createRule = createAsyncThunk(
  "rules/createRule",
  async ({ teamId, draft }: { teamId: string; draft: RuleDraft }) => {
    const { data, error } = await getSupabase()
      .from("review_rules")
      .insert({ team_id: teamId, ...draft })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as ReviewRule;
  }
);

export const updateRule = createAsyncThunk(
  "rules/updateRule",
  async ({ id, draft }: { id: string; draft: RuleDraft }) => {
    const { data, error } = await getSupabase()
      .from("review_rules")
      .update(draft)
      .eq("id", id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as ReviewRule;
  }
);

export const deleteRule = createAsyncThunk(
  "rules/deleteRule",
  async (id: string) => {
    const { error } = await getSupabase()
      .from("review_rules")
      .delete()
      .eq("id", id);
    if (error) throw new Error(error.message);
    return id;
  }
);

interface RulesState {
  items: ReviewRule[];
  fetchError: string | null;
  writeError: string | null;
  loading: boolean;
  saving: boolean;
  categoryFilter: RuleCategory | "all";
  severityFilter: RuleSeverity | "all";
  isModalOpen: boolean;
  editingRuleId: string | null;
}

const initialState: RulesState = {
  items: [],
  fetchError: null,
  writeError: null,
  loading: false,
  saving: false,
  categoryFilter: "all",
  severityFilter: "all",
  isModalOpen: false,
  editingRuleId: null,
};

const rulesSlice = createSlice({
  name: "rules",
  initialState,
  reducers: {
    setCategoryFilter(state, action: PayloadAction<RuleCategory | "all">) {
      state.categoryFilter = action.payload;
    },
    setSeverityFilter(state, action: PayloadAction<RuleSeverity | "all">) {
      state.severityFilter = action.payload;
    },
    openModal(state, action: PayloadAction<string | null>) {
      state.isModalOpen = true;
      state.editingRuleId = action.payload;
      state.writeError = null;
    },
    closeModal(state) {
      state.isModalOpen = false;
      state.editingRuleId = null;
      state.writeError = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchRules.pending, (state) => {
        state.loading = true;
        state.fetchError = null;
      })
      .addCase(fetchRules.fulfilled, (state, action) => {
        state.items = action.payload;
        state.loading = false;
        state.fetchError = null;
      })
      .addCase(fetchRules.rejected, (state, action) => {
        state.loading = false;
        state.fetchError =
          action.error.message ?? "Não foi possível carregar as regras.";
      })
      .addCase(createRule.fulfilled, (state, action) => {
        // `fetchRules` ordena por created_at desc: a regra nova entra no topo.
        state.items.unshift(action.payload);
        state.isModalOpen = false;
        state.editingRuleId = null;
      })
      .addCase(updateRule.fulfilled, (state, action) => {
        const i = state.items.findIndex((r) => r.id === action.payload.id);
        if (i !== -1) state.items[i] = action.payload;
        state.isModalOpen = false;
        state.editingRuleId = null;
      })
      .addCase(deleteRule.fulfilled, (state, action) => {
        state.items = state.items.filter((r) => r.id !== action.payload);
        state.isModalOpen = false;
        state.editingRuleId = null;
      })
      // Estado de escrita compartilhado entre create/update/delete.
      .addMatcher(
        (a) => /^rules\/(createRule|updateRule|deleteRule)\/pending$/.test(a.type),
        (state) => {
          state.saving = true;
          state.writeError = null;
        }
      )
      .addMatcher(
        (a) =>
          /^rules\/(createRule|updateRule|deleteRule)\/(fulfilled|rejected)$/.test(
            a.type
          ),
        (state) => {
          state.saving = false;
        }
      )
      .addMatcher(
        (a) => /^rules\/(createRule|updateRule|deleteRule)\/rejected$/.test(a.type),
        (state, action: any) => {
          state.writeError =
            action.error?.message ?? "Não foi possível salvar a regra.";
        }
      );
  },
});

export const { setCategoryFilter, setSeverityFilter, openModal, closeModal } =
  rulesSlice.actions;
export default rulesSlice.reducer;
