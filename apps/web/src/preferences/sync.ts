import type { Preferences, PreferencesChange } from './rules';

export interface SyncState {
  /** Escolhas da conta, já com as mudanças que ainda estão sendo guardadas. */
  preferences: Preferences | null;
  /** A última tentativa de ler ou guardar falhou. */
  failed: boolean;
}

interface Options {
  load: () => Promise<Preferences | null>;
  save: (change: PreferencesChange) => Promise<Preferences>;
  /** Escolhas deste navegador, que passam para uma conta nova. */
  local: () => PreferencesChange;
  /** Usa neste navegador o que estava guardado na conta. */
  apply: (preferences: Preferences) => void;
}

const nothing: SyncState = { preferences: null, failed: false };

/** Mantém as preferências do navegador iguais às da conta aberta. */
export function createSync({ load, save, local, apply }: Options) {
  const listeners = new Set<() => void>();
  /** `undefined` enquanto não se sabe se há uma conta aberta. */
  let user: string | null | undefined;
  let saved: Preferences | null = null;
  let pending: PreferencesChange = {};
  let running = false;
  let state = nothing;

  function show(failed: boolean) {
    state = { preferences: saved && { ...saved, ...pending }, failed };
    for (const listener of listeners) listener();
  }

  /** Um pedido por vez, para uma resposta atrasada não desfazer uma escolha mais nova. */
  async function run() {
    if (running || !user) return;
    running = true;
    const owner = user;
    let sent: PreferencesChange = {};
    try {
      if (!saved) {
        const found = (await load()) ?? (user === owner ? await save(local()) : null);
        if (user !== owner) return;
        saved = found;
        if (saved) apply({ ...saved, ...pending });
      }
      while (Object.keys(pending).length > 0) {
        sent = pending;
        pending = {};
        const answer = await save(sent);
        if (user !== owner) return;
        saved = answer;
        sent = {};
      }
      show(false);
    } catch {
      if (user !== owner) return;
      // A mudança espera a próxima tentativa.
      pending = { ...sent, ...pending };
      show(true);
    } finally {
      running = false;
      if (user !== owner) void run();
    }
  }

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    /** Informa a conta aberta, ou `null` para visitantes. */
    setUser(next: string | null) {
      if (next === user) return;
      // Uma mudança feita antes de saber quem é a pessoa ainda vale para ela.
      if (user !== undefined || next === null) pending = {};
      user = next;
      saved = null;
      show(false);
      void run();
    },
    /** Guarda uma escolha na conta. Para visitantes, não faz nada. */
    change(change: PreferencesChange) {
      if (user === null) return;
      pending = { ...pending, ...change };
      show(state.failed);
      void run();
    },
  };
}
