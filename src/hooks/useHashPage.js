import { useCallback, useEffect, useState } from 'react';

function readHashPage(pageIds, fallback) {
  const id = window.location.hash.slice(1);
  return pageIds.includes(id) ? id : fallback;
}

export default function useHashPage(pageIds, fallback) {
  const [page, setPage] = useState(() => readHashPage(pageIds, fallback));

  useEffect(() => {
    const handleHashChange = () => setPage(readHashPage(pageIds, fallback));
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [pageIds, fallback]);

  const navigate = useCallback(
    (id) => {
      if (!pageIds.includes(id)) return;
      setPage(id);
      if (window.location.hash !== `#${id}`) window.location.hash = id;
    },
    [pageIds],
  );

  return [page, navigate];
}
