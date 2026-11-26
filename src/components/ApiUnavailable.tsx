/** Where a page's data would be while the Orvyn API can't be reached. The rest of the page still works. */
export function ApiUnavailable({ what = "this" }: { what?: string }) {
  return (
    <div className="card" role="status">
      <strong>Can&apos;t load {what} right now</strong>
      <p className="muted" style={{ margin: "4px 0 0" }}>
        Orvyn&apos;s servers aren&apos;t responding. Reload in a moment.
      </p>
    </div>
  );
}
