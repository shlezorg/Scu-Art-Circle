import { useState, useEffect } from 'react';
import { subscribeToCollection, subscribeToDocument } from '../firebase/firestore';

export function useFirestoreCollection(name: string, enabled = true, field?: string, value?: string | boolean) {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    setData([]);
    setError(null);
    setLoading(enabled);
    if (!enabled) return;
    const visibility = field && value !== undefined ? { field, value } : undefined;
    return subscribeToCollection(name, list => {
      setData(list);
      setLoading(false);
    }, error => {
      setError(error);
      setLoading(false);
    }, visibility);
  }, [name, enabled, field, value]);

  return [data, loading, error] as const;
}

export function useFirestoreDoc(name: string, id: string, enabled = true) {
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    setData(null);
    setError(null);
    setLoading(enabled);
    if (!enabled) return;
    return subscribeToDocument(name, id, value => {
      setData(value);
      setLoading(false);
    }, error => {
      setError(error);
      setLoading(false);
    });
  }, [name, id, enabled]);

  return [data, loading, error] as const;
}
