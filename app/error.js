'use client';

export default function Error({ reset }) {
  return (
    <div className="banner banner-error" role="alert">
      <strong>Couldn&apos;t load data from the database.</strong> Check the connection and try again.{' '}
      <button type="button" className="btn" onClick={() => reset()}>Try again</button>
    </div>
  );
}
