import { describeError } from '../errors';

export function Loading({ label }: { label: string }) {
  return (
    <p role="status" className="loading">
      {label}
    </p>
  );
}

export function ErrorPanel({
  error,
  onRetry,
  ticker,
}: {
  error: unknown;
  onRetry: () => void;
  ticker?: string;
}) {
  const friendly = describeError(error, { ticker });
  return (
    <div role="alert" className="error-panel">
      <p className="error-title">{friendly.title}</p>
      <p>{friendly.message}</p>
      {friendly.details.length > 0 && (
        <ul className="error-details">
          {friendly.details.map((detail) => (
            <li key={detail}>{detail}</li>
          ))}
        </ul>
      )}
      <button type="button" onClick={onRetry}>
        Retry
      </button>
    </div>
  );
}
