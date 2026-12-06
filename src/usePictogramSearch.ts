import { useEffect, useState } from 'react';
import { normalizePictogramName, searchPictograms, type SearchResult } from './arasaac';
import { localCatalog } from './catalogStorage';
import type { Language } from './languages';

const emptyResults: SearchResult[] = [];
type SearchState = { key: string; results: SearchResult[]; status: 'loading' | 'ready' | 'error' };

export function usePictogramSearch(query: string, language: Language) {
  const term = normalizePictogramName(query, language);
  const key = `${language}/${term}`;
  const [state, setState] = useState<SearchState>({ key: '', results: emptyResults, status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!term) return;
    let active = true;

    async function search() {
      let results = emptyResults;
      let localAvailable = false;
      try {
        const installed = await localCatalog(language);
        if (!active) return;
        if (installed) {
          results = await searchPictograms(term, language);
          if (!active) return;
          localAvailable = true;
          setState({ key, results, status: 'ready' });
          if (installed.scope === 'complete') return;
        }
        const online = await searchPictograms(term, language, true);
        if (!active) return;
        const localIds = new Set(results.map(({ id }) => id));
        setState({ key, status: 'ready', results: [...results, ...online.filter(({ id }) => !localIds.has(id))] });
      } catch {
        if (active && !localAvailable) setState({ key, results, status: 'error' });
      }
    }

    const timer = setTimeout(() => void search(), 180);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [attempt, key, language, term]);

  return {
    term,
    results: term && state.key === key ? state.results : emptyResults,
    status: !term ? 'idle' : state.key === key ? state.status : 'loading',
    retry: () => {
      setState({ key, results: emptyResults, status: 'loading' });
      setAttempt((value) => value + 1);
    },
  };
}
