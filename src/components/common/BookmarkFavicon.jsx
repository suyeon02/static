import { useState } from 'react';
import { Globe } from 'lucide-react';

export default function BookmarkFavicon({
  url,
  iconSize = 17,
  iconClassName = 'text-gray-500',
}) {
  const [hasError, setHasError] = useState(false);
  let faviconUrl = '';

  try {
    const parsedUrl = new URL(url);
    faviconUrl = `https://www.google.com/s2/favicons?domain_url=${encodeURIComponent(parsedUrl.origin)}&sz=64`;
  } catch {
    faviconUrl = '';
  }

  if (hasError || !faviconUrl) {
    return <Globe size={iconSize} className={iconClassName} />;
  }

  return (
    <img
      src={faviconUrl}
      alt=""
      className="size-5 object-contain"
      onError={() => setHasError(true)}
    />
  );
}
