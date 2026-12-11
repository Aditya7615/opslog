import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import api, { getErrorMessage } from '../api/client.js';

export const useServices = () => {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const refetch = useCallback(() => setReloadKey((key) => key + 1), []);

  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);
    setError('');

    api
      .get('/services', { signal: controller.signal })
      .then((response) => setServices(response.data.data))
      .catch((err) => {
        if (axios.isCancel(err)) return;
        setError(getErrorMessage(err, 'Could not load services.'));
        setServices([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [reloadKey]);

  return { services, loading, error, refetch };
};

export default useServices;
