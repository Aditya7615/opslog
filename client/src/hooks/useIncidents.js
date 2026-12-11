import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import api, { getErrorMessage } from '../api/client.js';

export const useIncidents = ({
  status = '',
  severity = '',
  service = '',
  search = '',
  page = 1,
  limit = 10,
  sort = 'newest',
} = {}) => {
  const [data, setData] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit, total: 0, pages: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const refetch = useCallback(() => setReloadKey((key) => key + 1), []);

  useEffect(() => {
    const controller = new AbortController();

    const params = { page, limit, sort };
    if (status) params.status = status;
    if (severity) params.severity = severity;
    if (service) params.service = service;
    if (search) params.search = search;

    setLoading(true);
    setError('');

    api
      .get('/incidents', { params, signal: controller.signal })
      .then((response) => {
        setData(response.data.data);
        setPagination(response.data.pagination);
      })
      .catch((err) => {
        if (axios.isCancel(err)) return;
        setError(getErrorMessage(err, 'Could not load incidents.'));
        setData([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [status, severity, service, search, page, limit, sort, reloadKey]);

  return { data, pagination, loading, error, refetch };
};

export default useIncidents;
